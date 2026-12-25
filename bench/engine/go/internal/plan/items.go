package plan

import (
	"slices"

	"engine/internal/expr"
	"engine/internal/sheet"
	"engine/internal/value"
)

// This file has what version 1.1 adds to lists: plain values in the input, and
// items that the engine makes.

// valueList makes an input that is an array of plain values (§9.4).
func (b *builder) valueList(f *Field, d *sheet.Field) {
	items := newRecord("")
	items.add(&Field{Name: "position", Type: tInt, Required: true, Source: ByPosition})
	of := b.field("value", d.Of)
	of.Required = true
	items.add(of)
	b.by(of, d.Of.By)
	items.order()
	items.ItemOf = f
	f.List = &List{Items: items, Value: of, Position: items.Field("position"), NoRepeat: d.Repeats == "refuse", Max: 100}
	if d.MinItems != nil {
		f.List.Min = int(*d.MinItems)
	}
	if d.MaxItems != nil {
		f.List.Max = int(*d.MaxItems)
	}
	f.Type.To = items
}

// ofValues checks count(l), count_distinct(l) and has(l, x).
func (b *builder) ofValues(n *Node, args []*expr.Node, sc *scope) {
	if args[0].Op != expr.Path {
		fail("bad_type", n.Fn+" needs a list of values")
	}
	l := &Node{}
	b.anyPath(l, args[0].Names, sc)
	if l.Type.Kind != value.KList || l.Path[len(l.Path)-1].List.Value == nil {
		fail("bad_type", n.Fn+" needs a list of values")
	}
	n.add(l)
	n.Type = tInt
	if n.Fn == "has" {
		n.add(b.check(args[1], sc))
		equality(&Node{Type: l.Path[0].List.Value.Type}, n.Args[1])
		n.Type = tBool
	}
}

// position gives a field of the items of a list to the engine, for their place.
func (b *builder) position(f *Field) {
	switch {
	case f.Type.Kind != value.KInt:
		fail("bad_type", f.Name+" must be an int")
	case f.Number != nil || f.Default != nil || f.Min != nil || f.Max != nil:
		fail("bad_pair", f.Name+" is the place in the list and has no number, default or limits")
	case f.Source != Caller && f.Source != ByPosition:
		fail("not_writable", f.Name)
	}
	f.Source = ByPosition
}

// once checks that no other input writes a list.
func (b *builder) once(given map[*Field]bool, to *Field) {
	if given[to] {
		fail("bad_pair", "two inputs for the list "+to.Name)
	}
	given[to] = true
}

// storeValues resolves `as_items` of a list of plain values. Without it nothing
// is stored, and then the input must not look like one that is.
func (b *builder) storeValues(a *Action, in *Field, d sheet.Action, given map[*Field]bool) {
	as := d.Input[in.Name].AsItems
	if as == nil {
		if f := a.Target.Field(in.Name); f != nil && (f.Source == Caller || f.Source == ByStock && a.Mode == Create) {
			fail("bad_type", in.Name+" is not stored without `as_items`")
		}
		return
	}
	to := a.Target.must(as.List)
	if to.List == nil {
		fail("bad_type", as.List+" is not a list")
	}
	b.once(given, to)
	if to.List.Parent != nil && a.Mode != Create {
		fail("bad_pair", to.Name+" is fixed when its parent is created")
	}
	b.noKeys(to)
	f := to.List.Items.must(as.Field)
	b.writable(f, a.Mode == Create)
	mustFit(in.List.Value.Type, f.Type, nil, as.Field)
	if !in.List.NoRepeat && to.List.UniqueBy == f {
		fail("bad_pair", "a value can repeat in the input, but not in "+to.Name)
	}
	b.mustHaveSources(to.List.Items, nil, func(x *Field) bool { return x == f })
	plain := Plain{From: in, To: to, Into: f, AtLeast: b.ruleFor(to, a.Input)}
	if _, isSet := d.Set[to.Name]; !isSet {
		a.Copies = append(a.Copies, plain)
	}
}

// noKeys checks that the engine does not make records of the actor type as items:
// nothing in the answer could show their keys.
func (b *builder) noKeys(list *Field) {
	if b.p.Actor != nil && list.List.Items == b.p.Actor.Type {
		fail("bad_pair", "the keys of "+list.List.Items.Name+" would be lost")
	}
}

// ruleFor checks `at_least` of a list for a place that writes it. input is what
// the check can read there.
func (b *builder) ruleFor(list *Field, input *Record) *AtLeast {
	b.copied[list] = true
	if d := b.ruleSource[list]; d.AtLeast != nil {
		return b.atLeast(d, list.List.Items, input)
	}
	return nil
}

// makeItems resolves the makers of an action.
func (b *builder) makeItems(a *Action, d sheet.Action) {
	if d.MakeItems == nil {
		return
	}
	if a.Mode != Create {
		fail("bad_pair", "make_items with "+string(a.Mode))
	}
	names := inAction(a)
	names.rec, names.new = nil, nil
	filter := *names
	filter.calc, filter.rate, filter.filter = false, false, true
	a.Make = b.makers(d.MakeItems, a.Target, names, &filter, a.Input, true)
}

// makers resolves some makers of lists of the type r. names is the scope of
// `when`, `times` and `fields`, filter that of `for_each.where` without its row,
// input what a list check can read. creating is false for `add_items`.
func (b *builder) makers(all []sheet.Maker, r *Record, names, filter *scope, input *Record, creating bool) []*Maker {
	var out []*Maker
	for _, d := range all {
		m := &Maker{List: r.must(d.List), Max: int(d.Max)}
		if m.List.List == nil {
			fail("bad_type", d.List+" is not a list")
		}
		b.noKeys(m.List)
		m.When, m.Times = b.opt(d.When, names, tBool), b.opt(d.Times, names, tInt)
		fields := *names
		fields.turn = true
		if e := d.ForEach; e != nil {
			m.Each = b.record(e.Type)
			fields.each = m.Each
			in := *filter
			in.row = m.Each
			m.Where = b.opt(e.Where, &in, tBool)
			m.Order = b.sortKeys(m.Each, e.Order)
		}
		items := m.List.List.Items
		for _, name := range sorted(d.Fields) {
			b.writable(items.must(name), creating)
		}
		m.Fields = b.setters(items, d.Fields, &fields)
		b.later = append(b.later, func() { // when the sources of all fields are known
			b.try(ptr("records", r.Name, "fields", d.List), func() {
				b.mustHaveSources(items, nil, func(f *Field) bool { _, ok := d.Fields[f.Name]; return ok })
			})
		})
		m.AtLeast = b.ruleFor(m.List, input)
		out = append(out, m)
	}
	return out
}

// always says whether one of some makers gives a list its items whatever happens,
// so that it is a source of a list that cannot be empty.
func always(makers []*Maker, list *Field) bool {
	return slices.ContainsFunc(makers, func(m *Maker) bool { return m.List == list && m.When == nil })
}
