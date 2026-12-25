package plan

import (
	"encoding/json"
	"slices"
	"strings"

	"engine/internal/expr"
	"engine/internal/sheet"
	"engine/internal/value"
)

// sources marks the fields that only the engine writes, so that the checks after
// it know who writes what.
func (b *builder) sources() {
	s, p := b.s, b.p
	for i, x := range s.Tallies {
		b.try(ptr("tallies", i), func() {
			t := &Tally{Name: x.Name, Over: b.record(x.Over), Fn: x.Fn}
			b.aggregate(t, x.Field)
			b.tallies[x.Name], b.tallySource[x.Name] = t, x.Where
			p.Tallies = append(p.Tallies, t)
			if x.Where != "" {
				b.parse(x.Where, expr.Parse)
			}
		})
	}
	for i := range s.Derived {
		d := &s.Derived[i]
		b.try(ptr("derived", i, "field"), func() {
			typeName, fn, _ := strings.Cut(d.Field, ".")
			f := b.stored(typeName).must(fn)
			if f.Source != Caller && f.Source != ByDerived {
				fail("not_writable", d.Field)
			}
			if !isLive(d) {
				f.Source = ByDerived
				return
			}
			if d.Roles != nil || d.When != "" {
				fail("bad_pair", "a live field has no roles or when")
			}
			decl := s.Records[typeName].Fields[fn]
			if decl.Required != nil || decl.Default != nil || decl.Min != nil || decl.Max != nil || decl.Length != nil || decl.Clean != nil || f.Type.Kind == value.KList {
				fail("bad_pair", d.Field+" is live and has no limits")
			}
			f.Source = ByLive
			b.liveSource[f] = d
		})
	}
	for i, d := range s.Codes {
		b.try(ptr("codes", i, "field"), func() {
			typeName, fn, _ := strings.Cut(d.Field, ".")
			f := b.stored(typeName).must(fn)
			if f.Type.Kind != value.KText || f.Required || f.Default != nil {
				fail("bad_pair", d.Field+" must be a text, not required and without default")
			}
			if f.Source != Caller {
				fail("not_writable", d.Field)
			}
			f.Source = ByCode
			c := &Code{Index: i, Field: f, Length: int(d.Length), Letters: d.Alphabet == "letters_digits", MaxWrong: int(d.MaxWrong),
				InARow: d.InARow == nil || *d.InARow, Refuse: refuse(d.Refusal)}
			c.Lock, _ = value.ParseDuration(d.Lock)
			f.Of.Codes = append(f.Of.Codes, c)
			p.Codes = append(p.Codes, c)
		})
	}
}

// expressions resolves every entry of the sheet and checks its expressions.
func (b *builder) expressions() {
	s, p := b.s, b.p
	for i, x := range s.Tallies {
		b.try(ptr("tallies", i, "order"), func() {
			order := x.Order
			if order == nil {
				order = []string{"created asc"}
			}
			p.Tallies[i].Order = b.sortKeys(p.Tallies[i].Over, order)
		})
	}
	for i, d := range s.Derived {
		if !isLive(&d) {
			continue
		}
		b.try(ptr("derived", i, "value"), func() {
			typeName, fn, _ := strings.Cut(d.Field, ".")
			f := b.records[typeName].Field(fn)
			b.live(f)
		})
	}
	if len(b.faults) > 0 {
		return
	}
	for i, t := range p.Tallies {
		b.try(ptr("tallies", i, "order"), func() {
			for _, k := range t.Order {
				b.noNeeds(t.Name, k.Path...)
			}
		})
	}
	b.recordEntries()
	if len(b.faults) > 0 {
		return // what follows looks for Unique keys and Assignments
	}
	b.lifecycleEntries()
	b.actionEntries()
	b.moneyEntries()
	b.views()
	b.actorAndRows()
}

func (b *builder) applies(a sheet.Applies, sc *scope) Applies {
	return Applies{Roles: b.mustRoles(a.Roles), When: b.opt(a.When, sc, tBool)}
}

// own is the scope of the entries that read only stored fields of one record.
func own(r *Record) *scope { return &scope{row: r, own: true} }

// inAction is the scope with rec, new, input and all numbers.
func inAction(a *Action) *scope {
	sc := full(a.Target)
	sc.input = a.Input
	return sc
}

// before is inAction without new: the steps up to the building of new.
func before(a *Action) *scope {
	sc := inAction(a)
	sc.new = nil
	return sc
}

// eachAction runs the check of an entry for each action that it names.
func (b *builder) eachAction(names []string, f func(a *Action)) {
	for _, n := range names {
		a := b.actions[n]
		if a == nil {
			fail("bad_name", "the action "+n)
		}
		f(a)
	}
}

func (b *builder) trigger(t sheet.Trigger) (Trigger, *Record) {
	if t.Action != "" {
		var out Trigger
		b.eachAction([]string{t.Action}, func(a *Action) { out.Action = a })
		return out, out.Action.Target
	}
	l := b.lifecycles[t.Move+t.Timed]
	if l == nil {
		fail("bad_name", "the Lifecycle "+t.Move+t.Timed)
	}
	for _, st := range t.From {
		if st != None {
			mustStates(l, st)
		}
	}
	mustStates(l, t.To...)
	return Trigger{Life: l, Timed: t.Timed != "", From: t.From, To: t.To}, l.Of
}

// atTrigger is the scope of an entry that is tied to an event.
func atTrigger(t Trigger) *scope {
	if t.Action != nil {
		return inAction(t.Action)
	}
	return full(t.Life.Of)
}

func duration(text string) *value.Duration {
	if text == "" {
		return nil
	}
	d, _ := value.ParseDuration(text)
	return &d
}

// plainField finds a field that an entry reads from the row itself in PostgreSQL.
func plainField(r *Record, name string, kinds ...value.Kind) *Field {
	f := r.must(name)
	if !slices.Contains(kinds, f.Type.Kind) {
		fail("bad_type", r.Name+"."+name)
	}
	if f.Source == ByLive {
		fail("bad_pair", name+" is a live field")
	}
	return f
}

// stretch finds the two fields of a stretch of time.
func stretch(r *Record, from, to string) (*Field, *Field) {
	f, t := plainField(r, from, value.KDay, value.KTime), plainField(r, to, value.KDay, value.KTime)
	if f.Type.Kind != t.Type.Kind {
		fail("bad_type", from+" and "+to+" must be of one type")
	}
	return f, t
}

func (b *builder) recordEntries() {
	s, p := b.s, b.p
	for i, d := range s.Uniques {
		b.try(ptr("uniques", i), func() {
			r := b.stored(d.Type)
			u := &Unique{Index: i, Of: r, Refuse: refuse(d.Refusal)}
			for _, name := range d.Fields {
				f := r.must(name)
				if f.Type.Kind == value.KList || f.Type.Kind == value.KChoices {
					fail("bad_type", name)
				}
				if f.Source == ByLive {
					fail("bad_pair", name+" is a live field")
				}
				u.Fields = append(u.Fields, f)
			}
			u.While = b.opt(d.While, own(r), tBool)
			r.Uniques = append(r.Uniques, u)
		})
	}
	for i, d := range s.Intervals {
		b.try(ptr("intervals", i), func() {
			r := b.stored(d.Type)
			v := &Interval{Index: i, Of: r, CountsIn: d.CountsIn, Before: duration(d.Before), After: duration(d.After), Refuse: refuse(d.Refusal)}
			v.Resource = plainField(r, d.Resource, value.KRef)
			v.From, v.To = stretch(r, d.From, d.To)
			if v.From.Type.Kind == value.KDay && (v.Before != nil && v.Before.Clock() || v.After != nil && v.After.Clock()) {
				fail("bad_type", "days are kept with d or longer")
			}
			if d.CountsIn != nil {
				l := lifeOf(r, d.StateField)
				mustStates(l, d.CountsIn...)
				v.State = l.Field
			} else if d.StateField != "" {
				lifeOf(r, d.StateField)
			}
			v.Amount = b.opt(d.Amount, own(r), tInt)
			if v.Resource.Type.To.ReadOnly && d.Capacity != "" {
				fail("bad_type", d.Resource)
			}
			v.Capacity = b.opt(d.Capacity, own(v.Resource.Type.To), tInt)
			for _, a := range s.Assigns {
				if a.Type == d.Type && a.Into == d.Resource {
					fail("bad_pair", d.Resource+" is chosen by an Assignment")
				}
			}
			r.Intervals = append(r.Intervals, v)
		})
	}
	for i, d := range s.Assigns {
		b.try(ptr("assigns", i), func() { b.assign(i, d) })
	}
	for i, d := range s.Stocks {
		for j, c := range d.Claims {
			b.try(ptr("stocks", i, "claims", j), func() {
				r := b.stored(c.Type)
				l := lifeOf(r, c.StateField)
				claim := &Claim{Stock: p.Stocks[i], State: l.Field, States: mustStates(l, c.States...)}
				sc := &scope{rec: r}
				claim.When = b.opt(c.When, sc, tBool)
				path := &Node{}
				names := strings.Split(c.Items, ".")
				if names[0] != "rec" {
					fail("bad_name", names[0])
				}
				b.anyPath(path, names, sc)
				claim.Items = path.Path
				level := claim.Stock.Level.Of
				if path.Type.Kind == value.KList {
					claim.Item = itemRef(path.Type.To, level, c.Item)
					sc.item = path.Type.To
				} else {
					mustFit(path.Type, ref(level), nil, c.Items)
					if c.Item != "" {
						fail("bad_pair", "`item` is only for a list")
					}
					sc.item = level
				}
				claim.Quantity = b.opt(c.Quantity, sc, tInt)
				r.Claims = append(r.Claims, claim)
			})
		}
	}
}

// itemRef finds the field of a list item that refers to a type.
func itemRef(items, to *Record, name string) *Field {
	if name != "" {
		f := items.must(name)
		mustFit(f.Type, ref(to), nil, name)
		return f
	}
	var found *Field
	for _, f := range items.Fields {
		if f.Type.Kind == value.KRef && f.Type.To == to {
			if found != nil {
				fail("bad_pair", "the items have several references to "+to.Name)
			}
			found = f
		}
	}
	if found == nil {
		fail("bad_name", "the items have no reference to "+to.Name)
	}
	return found
}

// atLeast checks the list check with a condition.
func (b *builder) atLeast(d *sheet.Field, items, input *Record) *AtLeast {
	sc := &scope{input: input, now: true, actor: true}
	when := b.opt(d.AtLeast.When, sc, tBool)
	withItem := *sc
	withItem.item = items
	return &AtLeast{Where: b.expr(d.AtLeast.Where, &withItem, tBool), When: when, N: int(d.AtLeast.N)}
}

func (b *builder) assign(i int, d sheet.Assign) {
	r := b.stored(d.Type)
	pool := b.stored(d.Pool.Type)
	a := &Assign{Index: i, Of: r, Pool: pool, Leave: d.NoneFree == "leave_null", States: d.Keep.States, Refuse: refuse(d.Refusal)}
	a.Into = plainField(r, d.Into, value.KRef)
	mustFit(a.Into.Type, ref(pool), nil, d.Into)
	if a.Leave && a.Into.Required {
		fail("bad_pair", d.Into+" is required and can stay null")
	}
	l := lifeOf(r, d.StateField)
	mustStates(l, d.Keep.States...)
	a.State = l.Field
	if d.Keep.From != "" {
		a.From, a.To = stretch(r, d.Keep.From, d.Keep.To)
		if !a.From.Required {
			fail("bad_type", d.Keep.From+" must be required")
		}
	}
	a.Order = b.sortKeys(pool, d.Order)
	b.eachAction(d.Actions, func(act *Action) {
		if act.Target != r {
			fail("bad_name", act.Name+" does not write "+r.Name)
		}
		sc := inAction(act)
		on := AssignOn{Action: act, Applies: b.applies(d.Applies, sc)}
		pick := *sc
		pick.calc, pick.rate, pick.row, pick.filter = false, false, pool, true
		on.Where = b.opt(d.Pool.Where, &pick, tBool)
		a.Actions = append(a.Actions, on)
	})
	r.Assigns = append(r.Assigns, a)
}

func (b *builder) lifecycleEntries() {
	s, p := b.s, b.p
	for i, d := range s.Lifecycles {
		l := p.Lifecycles[i]
		byAction := map[*Action][]*Move{}
		for j, m := range d.Moves {
			b.try(ptr("lifecycles", i, "moves", j), func() {
				b.eachAction([]string{m.Action}, func(a *Action) {
					if a.Target != l.Of {
						fail("bad_name", m.Action+" does not write "+l.Of.Name)
					}
					if a.Mode == Create || a.Mode == Change && slices.Contains(m.From, None) {
						fail("bad_pair", m.Action+" with these states")
					}
					sc := before(a)
					move := &Move{Index: j, Life: l, Action: a, From: m.From, To: m.To, MaxTimes: int(m.MaxTimes), Applies: b.applies(m.Applies, sc)}
					asIs := *sc
					asIs.codeMatches = slices.ContainsFunc(s.Codes, func(c sheet.Code) bool { return c.Check.Action == a.Name })
					move.AsIs = b.opt(m.AsIs, &asIs, tBool)
					l.Moves = append(l.Moves, move)
					byAction[a] = append(byAction[a], move)
				})
			})
		}
		for _, name := range sorted(b.actions) {
			if a := b.actions[name]; a.Target == l.Of {
				a.Lives = append(a.Lives, ActionLife{Life: l, Moves: byAction[a]})
			}
		}
		for j, t := range d.Timed {
			b.try(ptr("lifecycles", i, "timed", j), func() {
				at := b.expr(t.At, &scope{row: l.Of}, tTime)
				timed := &Timed{Index: j, Life: l, From: t.From, At: at, To: t.To, Own: !at.follows && !readsLive(at)}
				l.Timed = append(l.Timed, timed)
				p.Timed = append(p.Timed, timed)
			})
		}
	}
	for _, w := range p.Waitings {
		if w.Offer != nil {
			p.Timed = append(p.Timed, &Timed{Offer: w})
		}
	}
	slices.SortStableFunc(p.Timed, func(a, b *Timed) int { return strings.Compare(a.Name(), b.Name()) })
	for i, d := range s.Derived {
		if isLive(&s.Derived[i]) {
			continue
		}
		b.try(ptr("derived", i), func() { b.derived(&d) })
	}
}

// Name is the field that the timed move changes, as T.f.
func (t *Timed) Name() string {
	if t.Offer != nil {
		return t.Offer.Entry.Name + ".state"
	}
	return t.Life.Name
}

func readsLive(n *Node) bool {
	return slices.ContainsFunc(n.Path, func(f *Field) bool { return f.Source == ByLive }) || slices.ContainsFunc(n.Args, readsLive)
}

func (b *builder) derived(d *sheet.Derived) {
	typeName, fn, _ := strings.Cut(d.Field, ".")
	r := b.records[typeName]
	out := &Derived{Field: r.Field(fn)}
	var on struct{ On []sheet.Trigger }
	if err := json.Unmarshal(d.WorkedOut, &on); err != nil {
		panic(err) // the schema has checked it
	}
	withInput := !slices.ContainsFunc(on.On, func(t sheet.Trigger) bool { return t.Action == "" })
	for _, st := range on.On {
		t, of := b.trigger(st)
		if of != r {
			fail("bad_type", d.Field+" cannot be worked out by an event of "+of.Name)
		}
		sc := atTrigger(t)
		if !withInput {
			sc.input = nil
		}
		out.On = append(out.On, DerivedOn{Trigger: t, Value: b.expr(d.Value, sc, out.Field.Type), Applies: b.applies(d.Applies, sc)})
	}
	r.Derived = append(r.Derived, out)
}

func (b *builder) actionEntries() {
	s := b.s
	for i, d := range s.RepeatKeys {
		b.try(ptr("repeat_keys", i), func() {
			k := &RepeatKey{Index: i, Header: orDefault(d.Header, "Idempotency-Key"), Required: d.Required, All: d.Scope == "all", First: d.OnDifference == "first_answer"}
			if d.Keep != "" && d.Keep != "forever" {
				k.Keep = duration(d.Keep)
			}
			b.eachAction(d.Actions, func(a *Action) { a.Repeat = k })
		})
	}
	for _, name := range sorted(b.actions) {
		b.try(ptr("actions", name), func() { b.action(b.actions[name], s.Actions[name]) })
	}
	for i, d := range s.Guards {
		b.try(ptr("guards", i), func() {
			b.eachAction(d.Actions, func(a *Action) {
				sc := inAction(a)
				a.Guards = append(a.Guards, &Guard{Require: b.expr(d.Require, sc, tBool), Applies: b.applies(d.Applies, sc),
					Reason: orDefault(d.Error, "conflict"), Refuse: refuse(d.Refusal)})
			})
		})
	}
	for i, d := range s.Windows {
		b.try(ptr("windows", i), func() {
			b.eachAction(d.Actions, func(a *Action) { a.Windows = append(a.Windows, b.window(d, before(a))) })
		})
	}
	for i, d := range s.Tallies {
		if d.Limit == nil {
			continue
		}
		b.try(ptr("tallies", i, "limit"), func() {
			b.eachAction(d.Limit.Actions, func(a *Action) {
				sc := inAction(a)
				l := &Limit{Tally: b.tallyUse(d.Name, sc), Max: b.opt(d.Limit.Max, sc, tDecimal), Min: b.opt(d.Limit.Min, sc, tDecimal),
					Applies: b.applies(d.Limit.Applies, sc), Refuse: refuse(d.Limit.Refusal)}
				if !isNumber(l.Tally.Type.Kind) {
					fail("bad_type", "a limit needs a number")
				}
				a.Limits = append(a.Limits, l)
			})
		})
	}
	for i, d := range s.Stocks {
		for j, add := range d.Add {
			b.try(ptr("stocks", i, "add", j), func() {
				b.eachAction([]string{add.Action}, func(a *Action) {
					sc := inAction(a)
					st := b.p.Stocks[i]
					a.Adds = append(a.Adds, &StockAdd{Stock: st, Item: b.expr(add.Item, sc, ref(st.Level.Of)), Quantity: b.expr(add.Quantity, sc, tInt),
						CanReduce: add.CanReduce, Applies: b.applies(add.Applies, sc)})
				})
			})
		}
	}
	for i := range s.Series {
		b.try(ptr("series", i), func() { b.series(i, &s.Series[i]) })
	}
	for i := range s.FollowOns {
		b.try(ptr("follow_ons", i), func() { b.followOn(ptr("follow_ons", i), &s.FollowOns[i]) })
	}
	for i, d := range s.Codes {
		b.try(ptr("codes", i), func() { b.code(b.p.Codes[i], d) })
	}
	for i, d := range s.Waitings {
		b.try(ptr("waitings", i), func() {
			w := b.p.Waitings[i]
			if w.Action.Code != nil {
				fail("bad_pair", d.For+" is checked by a Secret code")
			}
			w.Order = b.sortKeys(w.Entry, d.Order)
		})
	}
}

func (b *builder) code(c *Code, d sheet.Code) {
	r := c.Field.Of
	sc := &scope{rec: r, now: true}
	c.ValidWhile = b.opt(d.ValidWhile, sc, tBool)
	b.eachAction(d.MakeOn, func(a *Action) {
		if a.Target != r {
			fail("bad_name", a.Name+" does not write "+r.Name)
		}
		a.MakeCode = append(a.MakeCode, c)
	})
	b.eachAction([]string{d.Check.Action}, func(a *Action) {
		if a.Target != r {
			fail("bad_name", a.Name+" does not write "+r.Name)
		}
		if a.Code != nil {
			fail("bad_pair", a.Name+" checks two codes")
		}
		if c.Input = a.Input.must(d.Check.Input); c.Input.Type.Kind != value.KText {
			fail("bad_type", d.Check.Input)
		}
		if c.CallClock = d.LockClock == "call"; c.CallClock {
			if b.s.Actions[a.Name].Clock == nil {
				fail("bad_pair", a.Name+" has no clock of its own for the lock")
			}
			// Who says the time says when the lock ends, and could guess without end.
			if !slices.Equal(b.s.Actions[a.Name].Roles, []string{Admin}) {
				fail("bad_pair", "with the clock of the call as the clock of the lock, "+a.Name+" must be for admin only")
			}
		}
		a.Code = c
	})
}

func (b *builder) window(d sheet.Window, sc *scope) *Window {
	w := &Window{Value: b.any(d.Value, sc), Refuse: refuse(d.Refusal), Applies: b.applies(d.Applies, sc)}
	w.FromOut = d.FromIncluded != nil && !*d.FromIncluded
	w.ToOut = d.ToIncluded != nil && !*d.ToIncluded
	kind := w.Value.Type.Kind
	if kind != value.KDay && kind != value.KTime {
		fail("bad_type", d.Value)
	}
	limit := func(src string) *Node {
		if src == "" {
			return nil
		}
		n := b.any(src, sc)
		if k := n.Type.Kind; k != value.KDay && k != value.KTime && k != value.KNull || k == value.KTime && kind == value.KDay {
			fail("bad_type", src)
		}
		return n
	}
	w.From, w.To = limit(d.From), limit(d.To)
	if d.Calendar != "" {
		w.Calendar = b.calendarUse(b.parse(d.Calendar, expr.ParseCalendar), sc)
	}
	if d.WholeUntil != "" {
		if w.Calendar == nil {
			fail("bad_pair", "whole_until needs a calendar")
		}
		w.WholeUntil = b.expr(d.WholeUntil, sc, w.Value.Type)
	}
	if step := duration(d.Step); step != nil {
		if kind != value.KTime || !step.Clock() || step.N == 0 {
			fail("bad_type", "step")
		}
		w.Step = step.Nominal() * 60000
	}
	return w
}

func floor(raw sheet.Raw) *int64 {
	zero := int64(0)
	if raw == nil {
		return &zero
	}
	var w *sheet.Whole
	if err := json.Unmarshal(raw, &w); err != nil {
		fail("bad_type", "floor")
	}
	return (*int64)(w)
}

func (b *builder) moneyEntries() {
	for i, d := range b.s.Balances {
		bal := b.p.Balances[i]
		holder := &scope{row: bal.Of, now: true}
		b.try(ptr("balances", i), func() {
			bal.Opening = b.opt(d.Opening, holder, tInt)
			bal.Expires = b.opt(d.Expires, holder, tTime)
		})
		for j, e := range d.Entries {
			b.try(ptr("balances", i, "entries", j), func() {
				on, of := b.trigger(e.On)
				sc := atTrigger(on)
				of.Entries = append(of.Entries, &BalanceEntry{Balance: bal, On: on, Holder: b.expr(e.Holder, sc, ref(bal.Of)),
					Amount: b.expr(e.Amount, sc, tInt), Floor: floor(e.Floor), Applies: b.applies(e.Applies, sc), Refuse: refuse(e.Refusal)})
			})
		}
	}
	for i, d := range b.s.Receivables {
		a := b.p.Receivables[i]
		for j, c := range d.Charges {
			b.try(ptr("receivables", i, "charges", j), func() {
				on, of := b.trigger(c.On)
				sc := atTrigger(on)
				ch := &Charge{Receivable: a, On: on, Debtor: b.expr(c.Debtor, sc, ref(a.Of)), Amount: b.expr(c.Amount, sc, tInt),
					Due: b.expr(c.Due, sc, tDay), Kind: a.kind(c.Kind), Applies: b.applies(c.Applies, sc)}
				for _, l := range c.Lines {
					ch.Lines = append(ch.Lines, ChargeLine{Label: l.Label, Amount: b.expr(l.Amount, sc, tInt)})
				}
				of.Charges = append(of.Charges, ch)
			})
		}
		if d.Payments != nil {
			b.try(ptr("receivables", i, "payments"), func() { b.payments(a, &b.s.Receivables[i]) })
		}
	}
}

func (a *Receivable) kind(name string) value.Value {
	if name == "" {
		return nil
	}
	if !slices.Contains(a.Charge.Field("kind").Type.Options, name) {
		fail("bad_name", "the kind "+name)
	}
	return name
}

func (b *builder) payments(a *Receivable, d *sheet.Receivable) {
	x := d.Payments
	b.eachAction([]string{x.On}, func(act *Action) {
		if act.Mode != Create {
			fail("bad_pair", x.On+" does not create a payment")
		}
		if (x.Charge != "") != a.Named || (x.Debtor != "") == a.Named {
			fail("bad_pair", "`charge` goes with named, `debtor` with oldest_first")
		}
		sc := inAction(act)
		a.Payments = &Payments{Receivable: a, On: act, Debtor: b.opt(x.Debtor, sc, ref(a.Of)), Charge: b.opt(x.Charge, sc, ref(a.Charge)),
			Amount: b.expr(x.Amount, sc, tInt), Date: b.expr(x.Date, sc, tDay), Refuse: refuse(x.Refusal),
			CountsWhile: b.opt(x.CountsWhile, own(act.Target), tBool)}
		act.Target.Payments = append(act.Target.Payments, a.Payments)
	})
}

func (b *builder) series(i int, d *sheet.Series) {
	b.eachAction([]string{d.On}, func(a *Action) {
		s := &Series{Index: i, Unit: d.Every.Unit, N: max(1, int64(d.Every.N)), LeftFirst: d.LeftoverTo == "first",
			SkipPast: d.Past == "skip", Skip: d.OnConflict == "skip", Refuse: refuse(d.Refusal)}
		sc := inAction(a)
		s.Applies = b.applies(d.Applies, sc)
		if e := d.ForEach; e != nil {
			s.Each = b.record(e.Type)
			filter := *sc
			filter.row, filter.filter = s.Each, true
			s.Where = b.opt(e.Where, &filter, tBool)
			sc.row = s.Each
		}
		if d.Every.Weekdays != nil && s.Unit != "week" {
			fail("bad_pair", "weekdays need the unit week")
		}
		for _, w := range d.Every.Weekdays {
			s.Weekdays = append(s.Weekdays, slices.Index(weekdays, w))
		}
		slices.Sort(s.Weekdays)
		s.First, s.Count, s.Until = b.expr(d.First, sc, tDay), b.opt(d.Count, sc, tInt), b.opt(d.Until, sc, tDay)
		each := *sc
		each.period = true
		if d.Calendar != "" {
			s.Calendar = b.calendarUse(b.parse(d.Calendar, expr.ParseCalendar), &each)
		}
		if am := d.Amount; am != nil {
			s.Split = am.Split != ""
			s.Amount = b.any("calc."+am.Same+am.Split, sc)
			if s.Split && s.Skip {
				fail("bad_pair", "skip with split")
			}
		}
		if c := d.Creates; c.Charge != "" {
			if s.Receivable = b.receivables[c.Charge]; s.Receivable == nil {
				fail("bad_name", "the Receivable "+c.Charge)
			}
			if d.Amount == nil || d.Amount.Into != "" {
				fail("bad_pair", "a charge takes the amount, without `into`")
			}
			s.Debtor, s.Due = b.expr(c.Debtor, &each, ref(s.Receivable.Of)), b.opt(c.Due, &each, tDay)
			s.Kind = s.Receivable.kind(c.Kind)
		} else {
			s.Creates = b.creatable(c.Type)
			given := map[string]string{}
			for name, src := range c.Fields {
				given[name] = src
			}
			if d.Amount != nil {
				if d.Amount.Into == "" {
					fail("bad_pair", "the amount needs `into`")
				}
				s.Into = s.Creates.must(d.Amount.Into)
				mustFit(tInt, s.Into.Type, nil, d.Amount.Into)
				if _, twice := given[s.Into.Name]; twice {
					fail("bad_pair", s.Into.Name+" has two values")
				}
				given[s.Into.Name] = "null"
			}
			b.creation(ptr("series", i, "creates"), s.Creates, given)
			s.Fields = b.setters(s.Creates, c.Fields, &each)
		}
		for j, t := range b.s.Tallies { // a limit on what this Series creates can make it skip
			if t.Limit != nil && s.Creates != nil && t.Over == s.Creates.Name && slices.Contains(t.Limit.Actions, a.Name) {
				s.Limits = append(s.Limits, b.limitOf(a, b.p.Tallies[j]))
			}
		}
		a.Series = append(a.Series, s)
	})
}

// limitOf finds the limit of a Tally for an action. The Tallies are checked before the Series.
func (b *builder) limitOf(a *Action, t *Tally) *Limit {
	for _, l := range a.Limits {
		if l.Tally.Tally == t {
			return l
		}
	}
	return nil
}

// creatable gives a type that a Series or a Follow-on can create.
func (b *builder) creatable(name string) *Record {
	r := b.stored(name)
	if b.p.Actor != nil && r == b.p.Actor.Type {
		fail("bad_pair", "only an action can create "+name+", because of its key")
	}
	if r.ItemOf != nil {
		fail("bad_pair", name+" is created only with its list")
	}
	return r
}

// setters checks the fields that an entry gives to a record.
func (b *builder) setters(r *Record, fields map[string]string, sc *scope) []Setter {
	var out []Setter
	for _, name := range sorted(fields) {
		f := r.must(name)
		out = append(out, Setter{Field: f, Value: b.expr(fields[name], sc, f.Type)})
	}
	return out
}

func (b *builder) followOn(at string, d *sheet.FollowOn) {
	after, of := b.trigger(d.After)
	sc := atTrigger(after)
	f := &FollowOn{After: after, Applies: b.applies(d.Applies, sc)}
	do := *sc
	filter := *sc // of `each`, and of the `for_each` of the makers
	filter.calc, filter.rate, filter.filter = false, false, true
	if d.Each != nil {
		f.Each = b.stored(d.Each.Type)
		reached := filter
		reached.row = f.Each
		f.Where = b.expr(d.Each.Where, &reached, tBool)
		do.row, filter.outer = f.Each, f.Each
	}
	var input *Record // what a list check can read
	if after.Action != nil {
		input = after.Action.Input
	}
	set := map[string]string{}
	for _, x := range d.Do {
		switch {
		case (x.Move != nil || x.Set != nil || x.AddItems != nil) && f.Each == nil:
			fail("bad_pair", "move, set and add_items need `each`")
		case x.Move != nil:
			l := lifeOf(f.Each, x.Move.Field)
			mustStates(l, x.Move.To)
			if slices.ContainsFunc(f.Move, func(m StateChange) bool { return m.Life == l }) {
				fail("bad_pair", "two moves of "+l.Name)
			}
			f.Move = append(f.Move, StateChange{Life: l, To: x.Move.To})
		case x.Set != nil:
			for name, src := range x.Set {
				if _, twice := set[name]; twice {
					fail("bad_pair", name+" is set twice")
				}
				set[name] = src
			}
		case x.Create != nil:
			r := b.creatable(x.Create.Type)
			makers := b.makers(x.Create.MakeItems, r, &do, &filter, input, true)
			b.creation(at, r, x.Create.Fields, makers...)
			f.Do = append(f.Do, Effect{Create: r, Fields: b.setters(r, x.Create.Fields, &do), Make: makers})
		case x.AddItems != nil:
			f.Make = append(f.Make, b.makers([]sheet.Maker{*x.AddItems}, f.Each, &do, &filter, input, false)...)
		case x.Entry != nil:
			bal := b.balances[x.Entry.Balance]
			if bal == nil {
				fail("bad_name", "the Balance "+x.Entry.Balance)
			}
			f.Do = append(f.Do, Effect{Entry: &BalanceEntry{Balance: bal, Holder: b.expr(x.Entry.Holder, &do, ref(bal.Of)),
				Amount: b.expr(x.Entry.Amount, &do, tInt), Floor: floor(x.Entry.Floor)}})
		case x.Charge != nil:
			a := b.receivables[x.Charge.Receivable]
			if a == nil {
				fail("bad_name", "the Receivable "+x.Charge.Receivable)
			}
			f.Do = append(f.Do, Effect{Charge: &Charge{Receivable: a, Debtor: b.expr(x.Charge.Debtor, &do, ref(a.Of)),
				Amount: b.expr(x.Charge.Amount, &do, tInt), Due: b.expr(x.Charge.Due, &do, tDay), Kind: a.kind(x.Charge.Kind)}})
		}
	}
	if len(set) > 0 {
		for _, name := range sorted(set) {
			b.writable(f.Each.must(name), false)
		}
		f.Set = b.setters(f.Each, set, &do)
	}
	of.FollowOns = append(of.FollowOns, f)
}

func (b *builder) actorAndRows() {
	if a := b.p.Actor; a != nil {
		b.try("/actor/blocked_when", func() {
			a.BlockedWhen = b.opt(b.s.Actor.BlockedWhen, &scope{row: a.Type, now: true}, tBool)
		})
	}
	for i, d := range b.s.Visibility {
		b.try(ptr("visibility", i), func() {
			r := b.record(d.Type)
			sc := &scope{row: r, now: true, actor: true, tally: true, balance: true, account: true, filter: true}
			v := &Visibility{}
			for _, x := range d.Rows {
				v.Rows = append(v.Rows, RowRule{Roles: b.mustRoles(x.Roles), Where: b.opt(x.Where, sc, tBool)})
			}
			for _, x := range d.Hide {
				h := HideRule{Applies: b.applies(x.Applies, sc)}
				for _, name := range x.Fields {
					h.Fields = append(h.Fields, r.must(name))
				}
				v.Hide = append(v.Hide, h)
			}
			r.Visibility = v
		})
	}
}
