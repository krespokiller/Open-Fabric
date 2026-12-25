package plan

import (
	"slices"
	"strings"

	"engine/internal/sheet"
	"engine/internal/value"
)

// secondGroup makes the checks for bad_zone, duplicate_name and bad_route. It
// works on the bare sheet: names that do not exist are found later, in the
// third group.
func (b *builder) secondGroup() {
	s := b.s
	zone, ok := value.LoadZone(s.Timezone)
	if !ok {
		b.report("bad_zone", "/timezone", s.Timezone)
	}
	b.p.Zone = zone
	b.fieldNames()
	b.lifecycleNames()
	b.derivedNames()
	b.actorNames()

	seen := unique{b: b}
	for i, v := range s.Visibility {
		seen.once("visibility "+v.Type, ptr("visibility", i))
	}
	for i, k := range s.RepeatKeys {
		for _, a := range k.Actions {
			seen.once("repeat key "+a, ptr("repeat_keys", i, "actions"))
		}
	}
	for i, x := range s.Calcs {
		seen.once("calc "+x.Name, ptr("calcs", i))
	}
	for i, x := range s.Tallies {
		seen.once("tally "+x.Name, ptr("tallies", i))
	}
	for i, x := range s.Balances {
		seen.once("balance "+x.Name, ptr("balances", i))
	}
	for i, x := range s.Receivables {
		seen.once("receivable "+x.Name, ptr("receivables", i))
	}
	for i, x := range s.Waitings { // they share their names with the Receivables
		seen.once("receivable "+x.Name, ptr("waitings", i))
	}
	for i, x := range s.Codes {
		seen.once("code "+x.Field, ptr("codes", i))
	}
	for _, name := range sorted(s.Calendars) {
		for _, key := range sorted(s.Calendars[name].Week) {
			for _, d := range daysOf(key) {
				seen.once("calendar "+name+" "+weekdays[d], ptr("calendars", name, "week", key))
			}
		}
	}
	b.routes(seen)
}

// unique reports a name that comes a second time.
type unique struct {
	b    *builder
	seen map[string]bool
}

func (u *unique) once(name, at string) {
	if u.seen == nil {
		u.seen = map[string]bool{}
	}
	if u.seen[name] {
		u.b.report("duplicate_name", at, name)
	}
	u.seen[name] = true
}

func (b *builder) options(d sheet.Field, at string) {
	seen := unique{b: b}
	for _, o := range d.Options {
		seen.once(o, at+"/options")
	}
	if d.Of != nil {
		b.options(*d.Of, at+"/of")
	}
	for name, item := range d.Items {
		b.options(item, at+"/items/"+name)
	}
}

// wires checks the names in the JSON of an input or of a list item.
func (b *builder) wires(fields map[string]sheet.Field, at string) {
	seen := unique{b: b}
	for _, name := range sorted(fields) {
		f := fields[name]
		b.options(f, at+"/"+name)
		seen.once(orDefault(f.Wire, name), at+"/"+name+"/wire")
		if f.Items != nil {
			b.wires(f.Items, at+"/"+name+"/items")
		}
	}
}

func (b *builder) fieldNames() {
	for _, name := range sorted(b.s.Records) {
		for fn, f := range b.s.Records[name].Fields {
			at := ptr("records", name, "fields", fn)
			if b.system(name, fn) {
				b.report("duplicate_name", at, fn)
			}
			b.options(f, at)
		}
	}
}

// system says whether the engine itself gives this field to the type.
func (b *builder) system(typeName, field string) bool {
	return field == "id" || field == "created" || field == "key" && b.s.Actor != nil && b.s.Actor.Type == typeName
}

func (b *builder) lifecycleNames() {
	seen := unique{b: b}
	for i, l := range b.s.Lifecycles {
		at := ptr("lifecycles", i)
		seen.once(l.Field, at)
		typeName, fn, _ := strings.Cut(l.Field, ".")
		if _, declared := b.s.Records[typeName].Fields[fn]; declared || b.system(typeName, fn) {
			b.report("duplicate_name", at, l.Field)
		}
		if slices.Contains(l.States, None) {
			b.report("duplicate_name", at+"/states", None)
		}
	}
}

func (b *builder) derivedNames() {
	live, stored := map[string]bool{}, map[string]bool{}
	for i, d := range b.s.Derived {
		isLive := isLive(&b.s.Derived[i])
		if live[d.Field] || isLive && stored[d.Field] {
			b.report("duplicate_name", ptr("derived", i), d.Field)
		}
		live[d.Field] = live[d.Field] || isLive
		stored[d.Field] = stored[d.Field] || !isLive
	}
}

func isLive(d *sheet.Derived) bool { return string(d.WorkedOut) == `"live"` }

func (b *builder) actorNames() {
	a := b.s.Actor
	if a == nil {
		return
	}
	roles := []string{a.Role}
	if a.RoleField != "" {
		roles = b.s.Records[a.Type].Fields[a.RoleField].Options
	}
	if slices.Contains(roles, Admin) || slices.Contains(roles, Public) {
		b.report("duplicate_name", "/actor", "the roles admin and public belong to the engine")
	}
}

func (b *builder) routes(seen unique) {
	one := func(text, at string, declared func(string) bool) {
		method, segments := route(text)
		plain := method + " "
		names := map[string]bool{}
		for _, s := range segments {
			if s.Param == "" {
				plain += "/" + s.Literal
				continue
			}
			plain += "/{}"
			if !declared(s.Param) || names[s.Param] {
				b.report("bad_route", at, s.Param)
			}
			names[s.Param] = true
		}
		if seen.seen["route "+plain] || strings.HasSuffix(plain, " /health") {
			b.report("bad_route", at, plain)
		}
		seen.seen["route "+plain] = true
	}
	if seen.seen == nil {
		seen.seen = map[string]bool{}
	}
	for _, name := range sorted(b.s.Actions) {
		a := b.s.Actions[name]
		b.wires(a.Input, ptr("actions", name, "input"))
		one(a.Route, ptr("actions", name, "route"), func(p string) bool {
			_, ok := a.Input[p]
			return ok || p == "id" && a.Target.Mode == "change"
		})
	}
	for _, name := range sorted(b.s.Views) {
		v := b.s.Views[name]
		at := ptr("views", name)
		b.wires(v.Params, at+"/params")
		one(v.Route, at+"/route", func(p string) bool { _, ok := v.Params[p]; return ok })
		parts := v.Parts
		if v.Part != nil {
			parts = map[string]sheet.Part{"": *v.Part}
		}
		for _, p := range parts {
			if p.List == nil || p.List.Page == nil {
				continue
			}
			page := orDefault(p.List.Page.Param, "page")
			for name, d := range v.Params {
				if name == page || d.Wire == page {
					b.report("duplicate_name", at, page)
				}
			}
		}
	}
}
