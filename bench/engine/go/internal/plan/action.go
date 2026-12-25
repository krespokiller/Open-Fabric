package plan

import (
	"slices"
	"strings"

	"engine/internal/expr"
	"engine/internal/sheet"
	"engine/internal/value"
)

// action resolves the target, the copies, `set` and the clock of an action.
func (b *builder) action(a *Action, d sheet.Action) {
	r := a.Target
	if r.ItemOf != nil && a.Mode != Change {
		fail("bad_pair", r.Name+" is created only with its list")
	}
	b.find(a, d)
	found := map[*Field]bool{}
	for _, s := range a.Find {
		found[s.Field] = true
	}
	sc := before(a)
	for _, name := range sorted(d.Set) {
		f := r.must(name)
		if found[f] && a.Mode != Change {
			fail("not_writable", name+" is written by `find`")
		}
		b.writable(f, a.Mode == Create)
		a.Set = append(a.Set, Setter{Field: f, Value: b.expr(d.Set[name], sc, f.Type)})
	}
	given := map[*Field]bool{} // the lists that an input writes
	for _, in := range a.Input.Fields {
		if in.List != nil && in.List.Value != nil {
			b.storeValues(a, in, d, given)
			continue
		}
		to := r.Field(in.Name)
		if _, isSet := d.Set[in.Name]; isSet || to == nil || found[to] || to.Source != Caller && !(to.Source == ByStock && a.Mode == Create) {
			continue
		}
		b.writable(to, a.Mode == Create)
		plain := Plain{From: in, To: to}
		if in.Type.Kind == value.KList && to.Type.Kind == value.KList {
			b.once(given, to)
			b.listFits(a, in, to)
			if d := b.ruleSource[to]; d.AtLeast != nil {
				plain.AtLeast = b.atLeast(d, to.List.Items, a.Input)
			}
			b.copied[to] = true
		} else {
			mustFit(in.Type, to.Type, nil, in.Name)
		}
		a.Copies = append(a.Copies, plain)
	}
	b.listChecks(a)
	b.makeItems(a, d)
	if d.Clock != nil {
		f := a.Input.must(d.Clock.Input)
		if k := f.Type.Kind; !f.Required || k != value.KTime && k != value.KDay {
			fail("bad_type", d.Clock.Input+" must be a required time or day")
		}
		a.Clock, a.InOrder = f, d.Clock.InOrder
		if a.InOrder && a.Mode == Create {
			fail("bad_pair", "in_order with create")
		}
		if slices.ContainsFunc(b.s.Lifecycles, func(l sheet.Lifecycle) bool {
			return len(l.Timed) > 0 && strings.HasPrefix(l.Field, r.Name+".")
		}) {
			fail("bad_pair", "clock.input on a type with timed moves")
		}
	}
}

// find resolves how the target is found.
func (b *builder) find(a *Action, d sheet.Action) {
	find := d.Target.Find
	if a.Mode == Create {
		if find != nil {
			fail("bad_pair", "create with find")
		}
		return
	}
	if find == nil {
		find = map[string]string{"id": "input.id"}
	}
	a.Find = b.findBy(a.Target, find, &scope{input: a.Input, now: true, actor: true})
	if a.Mode != Change && a.Find[0].Field == a.Target.ID {
		fail("bad_key", string(a.Mode)+" needs a Unique key")
	}
}

// findBy checks a `find`: the id, or all the fields of a Unique key without `while`.
func (b *builder) findBy(r *Record, find map[string]string, sc *scope) []Setter {
	names := sorted(find)
	isKey := slices.Equal(names, []string{"id"}) || slices.ContainsFunc(b.s.Uniques, func(u sheet.Unique) bool {
		return u.Type == r.Name && u.While == "" && slices.Equal(slices.Sorted(slices.Values(u.Fields)), names)
	})
	var out []Setter
	for _, name := range names {
		f := r.must(name)
		if isKey {
			out = append(out, Setter{Field: f, Value: b.expr(find[name], sc, f.Type)})
		}
	}
	if !isKey {
		fail("bad_key", strings.Join(names, ", ")+" is not a Unique key of "+r.Name)
	}
	return out
}

// writable checks that somebody else than the engine can write a field.
func (b *builder) writable(f *Field, creating bool) {
	ok := f.Source == Caller || f.Source == ByStock && creating
	if !creating {
		for _, other := range f.Of.Fields {
			if other.Number != nil && slices.Contains(other.Number.Per, f) {
				ok = false
			}
		}
	}
	if !ok {
		fail("not_writable", f.Of.Name+"."+f.Name)
	}
}

// listFits checks that a list of the input can become a list of the target.
func (b *builder) listFits(a *Action, in, to *Field) {
	if to.List.Parent != nil && a.Mode != Create {
		fail("bad_pair", to.Name+" is fixed when its parent is created")
	}
	for _, f := range in.List.Items.Fields {
		t := to.List.Items.Field(f.Name)
		if t == nil {
			fail("bad_type", to.Name+" has no "+f.Name)
		}
		if t.Source == Caller || t.Source == ByStock {
			mustFit(f.Type, t.Type, nil, f.Name)
		}
	}
	b.mustHaveSources(to.List.Items, nil, func(f *Field) bool {
		from := in.List.Items.Field(f.Name)
		return from != nil && (from.Required || from.Default != nil)
	})
}

// listChecks checks the at_least of the lists in the input.
func (b *builder) listChecks(a *Action) {
	for _, f := range a.Input.Fields {
		if f.List == nil || f.List.Value != nil {
			continue
		}
		l := f.List
		if d := b.ruleSource[f]; d.AtLeast != nil {
			l.AtLeast = b.atLeast(d, l.Items, a.Input)
		}
		wait, any := &List{Items: l.Items, Max: l.Max}, false
		if l.Total != nil && l.Total.Field.Source == ByCopy {
			wait.Total, l.Total, any = l.Total, nil, true
		}
		if l.UniqueBy != nil && l.UniqueBy.Source == ByCopy {
			wait.UniqueBy, l.UniqueBy, any = l.UniqueBy, nil, true
		}
		if l.AtLeast != nil && (late(l.AtLeast.Where) || late(l.AtLeast.When)) {
			wait.AtLeast, l.AtLeast, any = l.AtLeast, nil, true
		}
		if any {
			f.Late = wait
		}
	}
}

// late says whether a list check has to wait until the references are resolved.
func late(n *Node) bool {
	if n == nil {
		return false
	}
	byKey := func(f *Field) bool {
		return f.By != nil || f.List != nil && f.List.Value != nil && f.List.Value.By != nil
	}
	return n.follows || n.Root == Item && n.Path[0].Source == ByCopy || slices.ContainsFunc(n.Path, byKey) ||
		slices.ContainsFunc(n.Args, late)
}

// creations checks that every creation gives all required fields. It comes last
// because Derived fields and Assignments are sources too.
func (b *builder) creations() {
	for _, name := range sorted(b.actions) {
		a := b.actions[name]
		if a.Mode == Change {
			continue
		}
		b.try(ptr("actions", name), func() {
			b.mustHaveSources(a.Target, a, func(f *Field) bool {
				isIt := func(s Setter) bool { return s.Field == f }
				return slices.ContainsFunc(a.Set, isIt) || slices.ContainsFunc(a.Find, isIt) || slices.ContainsFunc(a.Copies, func(c Plain) bool {
					return c.To == f && (a.Mode == Upsert || c.From.Required || c.From.Default != nil || f.List != nil)
				}) || always(a.Make, f)
			})
		})
	}
	for f, d := range b.ruleSource {
		if d.AtLeast != nil && f.Of.Stored && !b.copied[f] { // no action has checked it
			b.try(ptr("records", f.Of.Name, "fields", f.Name, "at_least"), func() { b.atLeast(d, f.List.Items, nil) })
		}
	}
	for _, f := range b.later {
		f()
	}
}

// creation checks the fields that a Series or a Follow-on gives to a new record.
func (b *builder) creation(at string, r *Record, given map[string]string, makers ...*Maker) {
	for _, name := range sorted(given) {
		b.writable(r.must(name), true)
	}
	b.later = append(b.later, func() {
		b.try(at, func() {
			b.mustHaveSources(r, nil, func(f *Field) bool { _, ok := given[f.Name]; return ok || always(makers, f) })
		})
	})
}

// mustHaveSources checks that each required field without a default gets a value
// when a record is created. a is nil if it is not an action that creates it.
func (b *builder) mustHaveSources(r *Record, a *Action, given func(*Field) bool) {
	for _, f := range r.Fields {
		if !f.Required && !(f.List != nil && f.List.Min > 0) || f.Default != nil {
			continue
		}
		ok := true
		switch f.Source {
		case Caller, ByStock:
			ok = given(f) || a != nil && slices.ContainsFunc(r.Assigns, func(x *Assign) bool {
				return x.Into == f && slices.ContainsFunc(x.Actions, func(on AssignOn) bool { return on.Action == a })
			})
		case ByDerived:
			ok = slices.ContainsFunc(r.Derived, func(d *Derived) bool {
				return d.Field == f && slices.ContainsFunc(d.On, func(on DerivedOn) bool {
					born := on.Life != nil && !on.Timed && (on.From == nil || slices.Contains(on.From, None))
					if a == nil || a.Mode == Create {
						born = born && (on.To == nil || slices.Contains(on.To, on.Life.Initial))
					}
					return on.Roles == nil && on.When == nil && (born || a != nil && on.Action == a)
				})
			})
		}
		if !ok {
			fail("missing_field", r.Name+"."+f.Name)
		}
	}
}

func (b *builder) views() {
	for _, name := range sorted(b.s.Views) {
		d := b.s.Views[name]
		b.try(ptr("views", name), func() {
			method, segments := route(d.Route)
			v := &View{Name: name, Roles: b.mustRoles(d.Roles), Refuse: d.Unknown == "refuse", Single: d.Part != nil}
			v.Errors = b.errors(d.Errors, ptr("views", name))
			v.Params = b.input(d.Params, segments, nil, false)
			for _, f := range v.Params.Fields {
				if f.List != nil {
					fail("bad_type", f.Name)
				}
			}
			parts := d.Parts
			if d.Part != nil {
				parts = map[string]sheet.Part{"": *d.Part}
			}
			for _, pn := range sorted(parts) {
				p := b.part(v, parts[pn])
				p.Name = pn
				v.Parts = append(v.Parts, p)
			}
			b.p.Routes = append(b.p.Routes, &Route{Method: method, Segments: segments, View: v})
		})
	}
}

func (b *builder) part(v *View, d sheet.Part) *Part {
	sc := &scope{input: v.Params, now: true, actor: true}
	filter := func(over *Record, src string) []Piece {
		in := *sc
		in.row, in.tally, in.balance, in.account, in.filter = over, true, true, true, true
		return b.pieces(src, &in)
	}
	switch {
	case d.One != nil:
		p := &Part{Over: b.record(d.One.Type)}
		p.Find = b.findBy(p.Over, d.One.Find, sc)
		return p
	case d.Total != nil:
		p := &Part{Over: b.record(d.Total.Over)}
		t := &Tally{Over: p.Over, Fn: d.Total.Fn}
		b.aggregate(t, d.Total.Field)
		if t.Field != nil && t.Field.Source == ByLive {
			b.live(t.Field)
		}
		total := t.Aggregate()
		p.Total, p.Where = &total, filter(p.Over, d.Total.Where)
		return p
	}
	l := d.List
	p := &Part{Over: b.record(l.Over)}
	p.Where = filter(p.Over, l.Where)
	p.Sort = b.sortKeys(p.Over, l.Sort)
	if l.LatestPer != nil {
		for _, name := range l.LatestPer.By {
			f := p.Over.must(name)
			if f.List != nil {
				fail("bad_type", name)
			}
			if f.Source == ByCode {
				fail("bad_name", name+" is a secret code")
			}
			if f.Source == ByLive {
				b.live(f)
			}
			p.LatestBy = append(p.LatestBy, f)
		}
		p.LatestOrder = b.sortKeys(p.Over, l.LatestPer.Order)
	}
	if l.Page != nil {
		p.PageSize, p.PageParam = int(l.Page.Size), orDefault(l.Page.Param, "page")
		v.Page = append(v.Page, p.PageParam)
	}
	return p
}

// pieces cuts a filter at each `and` that is outside all brackets.
func (b *builder) pieces(src string, sc *scope) []Piece {
	if src == "" {
		return nil
	}
	var cut func(n *expr.Node) []Piece
	cut = func(n *expr.Node) []Piece {
		if n.Op == expr.And && !n.Paren {
			return append(cut(n.Args[0]), cut(n.Args[1])...)
		}
		p := Piece{Where: b.check(n, sc)}
		mustFit(p.Where.Type, tBool, nil, src)
		for _, name := range params(n) {
			p.Params = append(p.Params, sc.input.must(name))
		}
		return []Piece{p}
	}
	return cut(b.parse(src, expr.Parse))
}

// params lists the inputs that an expression names.
func params(n *expr.Node) []string {
	var names []string
	if n.Op == expr.Path && n.Names[0] == "input" {
		names = append(names, n.Names[1])
	}
	for _, a := range n.Args {
		names = append(names, params(a)...)
	}
	return names
}
