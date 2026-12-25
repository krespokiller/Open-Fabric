package plan

import (
	"errors"
	"math/big"
	"slices"

	"engine/internal/expr"
	"engine/internal/value"
)

// scope says which names an expression can use in its place: the table of §5.2.
type scope struct {
	input, rec, new, row, outer, item, each *Record

	now, actor        bool
	calc, rate, tally bool
	balance, account  bool
	period            bool
	turn              bool // in the fields of items that the engine makes
	codeMatches       bool
	filter            bool     // a Tally in it can call the row `outer`
	own               bool     // only stored fields of the record itself
	inTally           bool     // calc, rate and tally are a cycle here
	prior             bool     // inside the lines of a Calculation
	calcs             int      // how many Calculations can be used: those before this one; -1 is all
	rates             []string // the Rate tables whose keys are being checked
	eachDay           bool     // inside a step each_day
}

// A fault ends the check of one expression or entry. The check functions below
// throw it with panic, and builder.try, which began the check, catches it.
type fault struct{ load, why string }

func fail(load, why string) { panic(fault{load, why}) }

func isNumber(k value.Kind) bool { return k == value.KInt || k == value.KDecimal }

func (b *builder) parse(src string, rule func(string, bool) (*expr.Node, error)) *expr.Node {
	n, err := rule(src, b.s.New())
	switch {
	case errors.Is(err, expr.ErrComplex):
		fail("too_complex", src)
	case err != nil:
		fail("bad_expression", src)
	}
	return n
}

// expr checks a text and that it fits what its place wants.
func (b *builder) expr(src string, sc *scope, want Type) *Node {
	n := b.check(b.parse(src, expr.Parse), sc)
	mustFit(n.Type, want, n.Val, src)
	return n
}

// opt is expr for a key that can be missing.
func (b *builder) opt(src string, sc *scope, want Type) *Node {
	if src == "" {
		return nil
	}
	return b.expr(src, sc, want)
}

// any checks a text whose type is free.
func (b *builder) any(src string, sc *scope) *Node { return b.check(b.parse(src, expr.Parse), sc) }

var (
	tBool     = Type{Kind: value.KBool}
	tInt      = Type{Kind: value.KInt}
	tDecimal  = Type{Kind: value.KDecimal}
	tDay      = Type{Kind: value.KDay}
	tTime     = Type{Kind: value.KTime}
	tText     = Type{Kind: value.KText}
	tDuration = Type{Kind: value.KDuration}
)

var weekdays = []string{"mon", "tue", "wed", "thu", "fri", "sat", "sun"}

func ref(to *Record) Type { return Type{Kind: value.KRef, To: to} }

func contains(all, some []string) bool {
	return !slices.ContainsFunc(some, func(s string) bool { return !slices.Contains(all, s) })
}

// fits says whether a value of type have can stand where want is expected (§5.3).
// lit is the value of a text literal.
func fits(have, want Type, lit value.Value) bool {
	switch {
	case have.Kind == value.KNull:
		return true
	case have.role || have.Kind == value.KList || want.Kind == value.KList:
		return false
	case have.literal && want.Kind == value.KChoice:
		return slices.Contains(want.Options, lit.(string))
	case have.Kind != want.Kind:
		return have.Kind == value.KInt && want.Kind == value.KDecimal
	case have.Kind == value.KChoice || have.Kind == value.KChoices:
		return contains(want.Options, have.Options)
	case have.Kind == value.KRef:
		return have.To == want.To
	}
	return true
}

func mustFit(have, want Type, lit value.Value, why string) {
	if !fits(have, want, lit) {
		fail("bad_type", why)
	}
}

// join gives the one type of two results that must be of one type.
func join(a, b *Node) Type {
	x, y := a.Type, b.Type
	switch {
	case x.role || y.role || x.Kind == value.KList || y.Kind == value.KList:
	case x.Kind == value.KNull:
		return y
	case y.Kind == value.KNull:
		return x
	case isNumber(x.Kind) && isNumber(y.Kind):
		return Type{Kind: max(x.Kind, y.Kind)} // KDecimal is above KInt
	case x.literal && y.Kind == value.KChoice && fits(x, y, a.Val):
		return y
	case y.literal && x.Kind == value.KChoice && fits(y, x, b.Val):
		return x
	case x.Kind != y.Kind || x.To != y.To || !slices.Equal(x.Options, y.Options):
	default:
		if x.clock != y.clock {
			x.clock = 0
		}
		x.literal = false
		return x
	}
	fail("bad_type", "two values of different types")
	return Type{}
}

func (b *builder) check(e *expr.Node, sc *scope) *Node {
	n := &Node{Op: e.Op}
	switch e.Op {
	case expr.Lit:
		n.Val = e.Val
		n.Type = literalType(e)
		return n
	case expr.Path:
		b.path(n, e.Names, sc)
		return n
	case expr.Call:
		b.call(n, e, sc)
		return n
	}
	for _, a := range e.Args {
		n.add(b.check(a, sc))
	}
	first := n.Args[0]
	switch e.Op {
	case expr.And, expr.Or, expr.Not:
		for _, a := range n.Args {
			mustFit(a.Type, tBool, nil, "a condition is needed")
		}
		n.Type = tBool
	case expr.IsNull, expr.IsNotNull:
		if first.Type.Kind == value.KList || first.Type.role {
			fail("bad_type", "is null")
		}
		n.Type = tBool
	case expr.In:
		for _, a := range n.Args[1:] {
			equality(first, a)
		}
		n.Type = tBool
	case "=", "!=":
		equality(first, n.Args[1])
		n.Type = tBool
	case "<", "<=", ">", ">=":
		ordered(first, n.Args[1])
		n.Type = tBool
	default:
		n.Type = arithmetic(e.Op, first.Type, n.Args[1])
	}
	return n
}

func (n *Node) add(a *Node) {
	n.Args = append(n.Args, a)
	n.inherit(a)
}

func (n *Node) inherit(a *Node) {
	n.UsesRow = n.UsesRow || a.UsesRow
	n.needs = n.needs || a.needs
	n.follows = n.follows || a.follows
}

func literalType(e *expr.Node) Type {
	switch v := e.Val.(type) {
	case nil:
		return Type{}
	case bool:
		return tBool
	case string:
		return Type{Kind: value.KText, literal: true}
	case value.Duration:
		if v.Clock() {
			return Type{Kind: value.KDuration, clock: 1}
		}
		return Type{Kind: value.KDuration, clock: -1}
	case *big.Rat:
		if v.IsInt() {
			return tInt
		}
	}
	return tDecimal
}

func equality(a, b *Node) {
	x, y := a.Type, b.Type
	if y.literal && !x.literal {
		a, b, x, y = b, a, y, x
	}
	switch {
	case x.Kind == value.KList || x.Kind == value.KChoices || y.Kind == value.KList || y.Kind == value.KChoices:
	case x.Kind == value.KNull || y.Kind == value.KNull:
		return
	case x.literal && y.Kind == value.KChoice:
		if slices.Contains(y.Options, a.Val.(string)) {
			return
		}
	case x.literal && b.Root == ActorID && len(b.Path) == 0:
		return
	case isNumber(x.Kind) && isNumber(y.Kind):
		return
	case x.Kind == y.Kind && x.To == y.To:
		return
	}
	fail("bad_type", "these two cannot be equal")
}

func ordered(a, b *Node) {
	x, y := a.Type, b.Type
	if x.literal && y.Kind == value.KChoice {
		x, y, a, b = y, x, b, a
	}
	switch {
	case x.role || y.role:
	case x.Kind == value.KNull && y.Kind == value.KNull:
		return
	case x.Kind == value.KChoice && y.literal:
		if slices.Contains(x.Options, b.Val.(string)) {
			return
		}
	case x.Kind == value.KChoice && y.Kind == value.KChoice:
		if slices.Equal(x.Options, y.Options) {
			return
		}
	case isNumber(x.Kind) && isNumber(y.Kind):
		return
	case x.Kind == y.Kind || x.Kind == value.KNull || y.Kind == value.KNull:
		switch max(x.Kind, y.Kind) {
		case value.KInt, value.KDecimal, value.KDay, value.KTime, value.KMonth, value.KDuration, value.KChoice:
			return
		}
	}
	fail("bad_type", "these two have no order")
}

func arithmetic(op expr.Op, x Type, right *Node) Type {
	y := right.Type
	null := x.Kind == value.KNull || y.Kind == value.KNull
	switch {
	case (op == "+" || op == "-") && (x.Kind == value.KDay || x.Kind == value.KTime) && (null || y.Kind == value.KDuration):
		if x.Kind == value.KDay && y.clock > 0 {
			fail("bad_type", "minutes and hours cannot be added to a day")
		}
		return x
	case (op == "+" || op == "-") && x.Kind == value.KNull && (y.Kind == value.KDuration || y.Kind == value.KNull):
		return Type{}
	case !(isNumber(x.Kind) || x.Kind == value.KNull) || !(isNumber(y.Kind) || y.Kind == value.KNull):
		fail("bad_type", "this cannot be added or multiplied")
	case op == "/" || x.Kind == value.KDecimal || y.Kind == value.KDecimal:
		return tDecimal
	}
	return tInt
}

// maxRefs is how many references a path can follow (§5.2).
const maxRefs = 3

// steps follows names from a type of record.
func (b *builder) steps(n *Node, from *Record, names []string, sc *scope) {
	followed := 0
	if n.Root == ActorID || n.Root == TallyRoot {
		followed = 1
	}
	for i, name := range names {
		f := from.Field(name)
		if f == nil {
			fail("bad_name", name)
		}
		if f.Source == ByCode && sc != nil {
			fail("bad_name", name+" is a secret code")
		}
		if i > 0 {
			followed++
		}
		if followed > maxRefs {
			fail("too_complex", "more than 3 references")
		}
		if sc != nil && sc.own {
			if i > 0 {
				fail("bad_name", "only fields of the record itself")
			}
			if f.Source == ByLive {
				fail("bad_pair", name+" is a live field")
			}
		}
		if f.Source == ByLive {
			b.live(f)
			n.needs = n.needs || f.needs
		}
		n.Path = append(n.Path, f)
		n.Type = f.Type
		if i == len(names)-1 {
			break
		}
		if f.Type.Kind != value.KRef {
			fail("bad_name", names[i+1])
		}
		from = f.Type.To
	}
	n.follows = n.follows || followed > 0
}

// path checks a path; the caller decides whether it can end in a list.
func (b *builder) path(n *Node, names []string, sc *scope) {
	b.anyPath(n, names, sc)
	if n.Type.Kind == value.KList {
		fail("bad_type", "a list has no value")
	}
}

func (b *builder) anyPath(n *Node, names []string, sc *scope) {
	n.Op = expr.Path
	records := map[string]struct {
		root Root
		rec  *Record
	}{"input": {Input, sc.input}, "rec": {Rec, sc.rec}, "new": {New, sc.new}, "row": {Row, sc.row}, "outer": {Outer, sc.outer}, "item": {Item, sc.item}, "each": {Each, sc.each}}
	if r, ok := records[names[0]]; ok {
		if r.rec == nil || len(names) < 2 {
			fail("bad_name", names[0])
		}
		n.Root = r.root
		n.UsesRow = n.Root == Row
		b.steps(n, r.rec, names[1:], sc)
		return
	}
	single := func(ok bool, root Root, t Type) {
		if !ok || len(names) > 1 {
			fail("bad_name", names[0])
		}
		n.Root, n.Type = root, t
	}
	second := func(ok bool) string {
		if ok && len(names) < 2 {
			fail("bad_name", names[0])
		}
		if !ok {
			if sc.inTally && len(names) > 1 {
				fail("cycle", "the filter of a Tally cannot use "+names[0])
			}
			fail("bad_name", names[0])
		}
		return names[1]
	}
	switch names[0] {
	case "now":
		single(sc.now, Now, tTime)
	case "today":
		single(sc.now, Today, tDay)
	case "period":
		single(sc.period, Period, tDay)
	case "turn":
		single(sc.turn, Turn, tInt)
	case "code_matches":
		single(sc.codeMatches, CodeMatches, tBool)
	case "actor":
		switch part := second(sc.actor); {
		case part == "role" && len(names) == 2:
			n.Root, n.Type = ActorRole, Type{Kind: value.KChoice, Options: b.roles, role: true}
		case part == "id" && b.p.Actor != nil:
			n.Root, n.Type = ActorID, ref(b.p.Actor.Type)
			if len(names) > 2 {
				b.steps(n, b.p.Actor.Type, names[2:], sc)
			}
		default:
			fail("bad_name", "actor."+part)
		}
	case "calc":
		n.Calc = b.calcUse(second(sc.calc), sc)
		if len(names) > 2 {
			fail("bad_name", names[2])
		}
		n.Root, n.Type, n.needs, n.UsesRow = CalcRoot, tInt, true, n.Calc.usesRow()
	case "rate":
		n.Rate = b.rateUse(second(sc.rate), sc)
		if len(names) > 2 {
			fail("bad_name", names[2])
		}
		n.Root, n.Type, n.needs = RateRoot, n.Rate.Type, true
		n.inheritRate()
	case "tally":
		n.Tally = b.tallyUse(second(sc.tally), sc)
		n.Root, n.Type, n.needs = TallyRoot, n.Tally.Type, true
		n.UsesRow = n.Tally.Where != nil && UsesOuter(n.Tally.Where)
		if len(names) > 2 {
			if n.Type.Kind != value.KRef {
				fail("bad_name", names[2])
			}
			b.steps(n, n.Type.To, names[2:], sc)
		}
	default:
		fail("bad_name", names[0])
	}
}

func (n *Node) inheritRate() {
	for _, r := range n.Rate.Reads {
		n.UsesRow = n.UsesRow || r.UsesRow
	}
}

// UsesOuter says whether a filter reads the row of the place that asks.
func UsesOuter(n *Node) bool {
	return n.Root == Outer || slices.ContainsFunc(n.Args, UsesOuter) || n.Calendar != nil && n.Calendar.Of != nil && UsesOuter(n.Calendar.Of)
}

func (b *builder) call(n *Node, e *expr.Node, sc *scope) {
	n.Fn = e.Names[0]
	args := e.Args
	if n.Fn == "next_open" || n.Fn == "open_days" {
		n.Calendar = b.calendarUse(args[0], sc)
		if n.Calendar.Of != nil {
			n.inherit(n.Calendar.Of)
		}
		args = args[1:]
	}
	switch n.Fn {
	case "prior":
		b.prior(n, e, sc)
		return
	case "count", "count_distinct", "has":
		b.ofValues(n, args, sc)
		return
	}
	for _, a := range args {
		n.add(b.check(a, sc))
	}
	a := n.Args
	want := func(i int, t Type) { mustFit(a[i].Type, t, a[i].Val, n.Fn) }
	word := func(i int, words ...string) string {
		s, _ := a[i].Val.(string)
		if !a[i].Type.literal || !slices.Contains(words, s) {
			fail("bad_type", n.Fn)
		}
		return s
	}
	dayOrTime := func(i int) {
		if k := a[i].Type.Kind; k != value.KDay && k != value.KTime && k != value.KNull {
			fail("bad_type", n.Fn)
		}
	}
	switch n.Fn {
	case "if":
		want(0, tBool)
		n.Type = join(a[1], a[2])
	case "coalesce", "min", "max":
		first := &Node{Type: a[0].Type, Val: a[0].Val}
		for _, next := range a[1:] {
			first = &Node{Type: join(first, next), Val: first.Val}
		}
		n.Type = first.Type
		if n.Fn != "coalesce" {
			switch n.Type.Kind {
			case value.KNull, value.KInt, value.KDecimal, value.KDay, value.KTime, value.KMonth:
			default:
				fail("bad_type", n.Fn)
			}
		} else if n.Type.role || n.Type.Kind == value.KList {
			fail("bad_type", n.Fn)
		} else if n.Type.literal { // coalesce of one literal is no literal any more
			n.Type.literal = false
		}
	case "has_any", "has_all":
		for _, x := range a {
			if x.Type.Kind != value.KChoices && x.Type.Kind != value.KNull {
				fail("bad_type", n.Fn)
			}
		}
		join(a[0], a[1])
		n.Type = tBool
	case "size":
		if a[0].Type.Kind != value.KChoices && a[0].Type.Kind != value.KNull {
			fail("bad_type", n.Fn)
		}
		n.Type = tInt
	case "day", "month", "year", "weekday":
		dayOrTime(0)
		n.Type = map[string]Type{"day": tDay, "month": {Kind: value.KMonth}, "year": tInt, "weekday": {Kind: value.KChoice, Options: weekdays}}[n.Fn]
	case "start_of":
		n.Unit = word(0, "week", "month", "year")
		if n.Unit != "year" || a[1].Type.Kind != value.KInt {
			dayOrTime(1)
		}
		n.Type = tDay
	case "minutes", "hours", "days", "months":
		want(0, tInt)
		n.Type = Type{Kind: value.KDuration, clock: 1}
		if n.Fn == "days" || n.Fn == "months" {
			n.Type.clock = -1
		}
	case "elapsed":
		dayOrTime(0)
		dayOrTime(1)
		t := join(a[0], a[1])
		n.Unit = word(2, "minute", "hour", "day", "week", "month", "year")
		n.Up = word(3, "up", "down") == "up"
		if t.Kind == value.KDay && (n.Unit == "minute" || n.Unit == "hour") {
			fail("bad_type", "elapsed: days have no hours")
		}
		n.Type = tInt
	case "next_open":
		dayOrTime(0)
		n.Type = a[0].Type
	case "open_days":
		dayOrTime(0)
		dayOrTime(1)
		n.Type = tInt
	case "balance":
		if n.Balance = b.balances[e.Names[1]]; !sc.balance || n.Balance == nil {
			fail("bad_name", "balance."+e.Names[1])
		}
		want(0, ref(n.Balance.Of))
		n.Type = tInt
	case "account":
		if n.Account = b.receivables[e.Names[1]]; !sc.account || n.Account == nil {
			fail("bad_name", "account."+e.Names[1])
		}
		want(0, ref(n.Account.Of))
		n.Number = e.After
		if !slices.Contains([]string{"owed", "total_open", "credit", "open_due_count"}, n.Number) {
			fail("bad_name", n.Number)
		}
		n.Type = tInt
	}
}

// prior checks prior(list, item.f).g.
func (b *builder) prior(n *Node, e *expr.Node, sc *scope) {
	list, item := e.Args[0], e.Args[1]
	if !sc.prior {
		fail("bad_name", "prior stands only in the lines of a Calculation")
	}
	if list.Op != expr.Path || item.Op != expr.Path || len(item.Names) != 2 || item.Names[0] != "item" {
		fail("bad_type", "prior")
	}
	if !slices.Contains([]string{"rec", "new", "input"}, list.Names[0]) {
		fail("bad_name", list.Names[0])
	}
	l := &Node{}
	b.anyPath(l, list.Names, sc)
	key := b.check(item, sc)
	if l.Type.Kind != value.KList || l.Path[len(l.Path)-1].List.Value != nil || key.Type.Kind != value.KRef {
		fail("bad_type", "prior")
	}
	same := l.Type.To.Field(item.Names[1])
	if same == nil || same.Type.Kind != value.KRef || same.Type.To != key.Type.To {
		fail("bad_type", "prior: the items of the list have no such reference")
	}
	n.After = l.Type.To.Field(e.After)
	if n.After == nil || n.After.Source == ByCode {
		fail("bad_name", e.After)
	}
	if n.After.Source == ByLive {
		b.live(n.After)
		n.needs = n.needs || n.After.needs
	}
	if n.After.Type.Kind == value.KList {
		fail("bad_type", "prior")
	}
	n.Path = []*Field{same}
	n.add(l)
	n.add(key)
	n.Type = n.After.Type
}

func (b *builder) calendarUse(e *expr.Node, sc *scope) *CalendarUse {
	c := b.calendars[e.Names[0]]
	if c == nil {
		fail("bad_name", e.Names[0])
	}
	if (c.Per != nil) != (len(e.Args) == 1) {
		fail("bad_type", "the calendar "+c.Name+" is used in the wrong form")
	}
	u := &CalendarUse{Calendar: c}
	if c.Per != nil {
		u.Of = b.check(e.Args[0], sc)
		mustFit(u.Of.Type, ref(c.Per), nil, c.Name)
	}
	return u
}

// live checks the value of a live field the first time that something reads it.
func (b *builder) live(f *Field) {
	d, ok := b.liveSource[f]
	if !ok { // a field of A.charge
		return
	}
	switch f.state {
	case 1:
		fail("cycle", f.Of.Name+"."+f.Name)
	case 2:
		return
	}
	f.state = 1
	defer func() {
		if f.state == 1 { // a fault broke the check off; the next one begins again
			f.state = 0
		}
	}()
	sc := full(f.Of)
	sc.rec, sc.new, sc.row, sc.filter = nil, nil, f.Of, true
	f.Live = b.expr(d.Value, sc, f.Type)
	f.needs = f.Live.needs
	f.state = 2
}

// full is the scope with rec, new and all numbers; the callers take away or add.
func full(t *Record) *scope {
	return &scope{rec: t, new: t, now: true, actor: true, calc: true, rate: true, tally: true, balance: true, account: true, calcs: -1}
}

// tallyUse checks the filter of a Tally for a place.
func (b *builder) tallyUse(name string, sc *scope) *TallyUse {
	t := b.tallies[name]
	if t == nil {
		fail("bad_name", "tally."+name)
	}
	u := &TallyUse{Tally: t}
	if t.Field != nil {
		b.noNeeds(name, t.Field)
	}
	for _, k := range t.Order {
		b.noNeeds(name, k.Path...)
	}
	src := b.tallySource[name]
	if src == "" {
		return u
	}
	in := *sc
	in.row, in.item, in.outer = t.Over, nil, nil
	if sc.filter {
		in.outer = sc.row
	}
	in.calc, in.rate, in.tally, in.balance, in.account = false, false, false, true, true
	in.inTally, in.own, in.prior, in.codeMatches = true, false, false, false
	u.Where = b.expr(src, &in, tBool)
	if u.Where.needs {
		fail("cycle", name)
	}
	return u
}

// noNeeds checks that a Tally does not read live fields that need a tally, calc or rate.
func (b *builder) noNeeds(tally string, fields ...*Field) {
	for _, f := range fields {
		if f.Source == ByLive {
			b.live(f)
		}
		if f.needs {
			fail("cycle", "the Tally "+tally+" reads "+f.Name)
		}
	}
}

func (c *CalcUse) usesRow() bool {
	for _, s := range c.Steps {
		all := append([]*Node{s.When, s.Value, s.Items, s.Quantity, s.From, s.To, s.Length, s.Rate}, s.Prices...)
		if s.EachDay != nil {
			all = append(all, s.EachDay.Reads...)
		}
		for _, n := range all {
			if n != nil && n.UsesRow {
				return true
			}
		}
	}
	return false
}

// calcUse checks a Calculation for a place.
func (b *builder) calcUse(name string, sc *scope) *CalcUse {
	i, ok := b.calcs[name]
	if !ok {
		fail("bad_name", "calc."+name)
	}
	if sc.calcs >= 0 && i >= sc.calcs {
		fail("cycle", "calc."+name)
	}
	if u := b.calcMemo[calcKey{sc, name}]; u != nil {
		return u
	}
	in := *sc
	in.calcs = i
	in.own = false
	u := &CalcUse{Name: name}
	for _, s := range b.s.Calcs[i].Steps {
		u.Steps = append(u.Steps, b.step(&s, &in))
	}
	b.calcMemo[calcKey{sc, name}] = u
	return u
}

type calcKey struct {
	sc   *scope
	name string
}
