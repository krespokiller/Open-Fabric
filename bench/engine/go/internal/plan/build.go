package plan

import (
	"encoding/json"
	"maps"
	"slices"
	"sort"
	"strings"

	"engine/internal/jsonx"
	"engine/internal/sheet"
	"engine/internal/value"
)

type builder struct {
	s      *sheet.Sheet
	p      *Plan
	faults []sheet.Fault
	roles  []string

	records     map[string]*Record
	calendars   map[string]*Calendar
	rates       map[string]*Rate
	calcs       map[string]int
	calcMemo    map[calcKey]*CalcUse
	tallies     map[string]*Tally
	tallySource map[string]string
	balances    map[string]*Balance
	receivables map[string]*Receivable
	lifecycles  map[string]*Lifecycle
	actions     map[string]*Action
	liveSource  map[*Field]*sheet.Derived
	ruleSource  map[*Field]*sheet.Field // the declaration of a list, for its at_least
	copied      map[*Field]bool         // the lists of Records that some action writes
	later       []func()                // checks for the last stage
}

// Build makes the plan of a sheet that has the right shape. env holds the
// faults of the environment (§1.1), which are reported together with the second
// group of checks. If there are faults the plan is nil.
func Build(s *sheet.Sheet, env []sheet.Fault) (*Plan, []sheet.Fault) {
	b := &builder{s: s, p: &Plan{V11: s.New(), Language: s.Language}, faults: env,
		records: map[string]*Record{}, calendars: map[string]*Calendar{}, rates: map[string]*Rate{}, calcs: map[string]int{},
		calcMemo: map[calcKey]*CalcUse{}, tallies: map[string]*Tally{}, tallySource: map[string]string{},
		balances: map[string]*Balance{}, receivables: map[string]*Receivable{}, lifecycles: map[string]*Lifecycle{},
		actions: map[string]*Action{}, liveSource: map[*Field]*sheet.Derived{}, ruleSource: map[*Field]*sheet.Field{}, copied: map[*Field]bool{}}
	b.secondGroup()
	// Each stage needs what the stages before it have made, so the checks stop
	// at the first stage with a fault. No fault is then reported a second time
	// under another code because something it broke is missing.
	for _, stage := range []func(){b.declareRecords, b.declareRest, b.declareActions, b.sources, b.expressions, b.answers, b.creations} {
		if len(b.faults) > 0 {
			return nil, b.faults
		}
		stage()
	}
	if len(b.faults) > 0 {
		return nil, b.faults
	}
	return b.p, nil
}

func (b *builder) report(load, at, why string) {
	b.faults = append(b.faults, sheet.Fault{Load: load, At: at, Why: why})
}

// try runs the check of one entry and writes down the fault that ends it.
func (b *builder) try(at string, f func()) {
	defer func() {
		switch r := recover().(type) {
		case nil:
		case fault:
			b.report(r.load, at, r.why)
		default:
			panic(r)
		}
	}()
	f()
}

// sorted gives the keys of an object in code point order.
func sorted[T any](m map[string]T) []string { return slices.Sorted(maps.Keys(m)) }

func ptr(parts ...any) string {
	var b strings.Builder
	for _, p := range parts {
		b.WriteByte('/')
		switch p := p.(type) {
		case int:
			b.Write(jsonx.Append(nil, p))
		case string:
			b.WriteString(p)
		}
	}
	return b.String()
}

func orDefault(s, d string) string {
	if s == "" {
		return d
	}
	return s
}

func (b *builder) record(name string) *Record {
	r := b.records[name]
	if r == nil {
		fail("bad_name", name)
	}
	return r
}

// stored gives a type that the sheet declares, not A.charge or W.entry.
func (b *builder) stored(name string) *Record {
	r := b.record(name)
	if r.ReadOnly {
		fail("bad_name", name)
	}
	return r
}

func (r *Record) must(name string) *Field {
	f := r.Field(name)
	if f == nil {
		fail("bad_name", r.Name+"."+name)
	}
	return f
}

// newRecord makes an empty type with `id` and `created`.
func newRecord(name string) *Record {
	r := &Record{Name: name, byName: map[string]*Field{}}
	r.ID = &Field{Name: "id", Of: r, Index: -1, Type: ref(r), Required: true, Source: BySystem}
	r.Created = &Field{Name: "created", Of: r, Index: -2, Type: tTime, Required: true, Source: BySystem}
	return r
}

// withID lets `id` and `created` be read.
func (r *Record) withID() *Record {
	r.byName["id"], r.byName["created"] = r.ID, r.Created
	return r
}

func (r *Record) add(f *Field) *Field {
	f.Of = r
	r.Fields = append(r.Fields, f)
	r.byName[f.Name] = f
	return f
}

// order puts the fields in code point order once all are known.
func (r *Record) order() {
	sort.Slice(r.Fields, func(i, j int) bool { return r.Fields[i].Name < r.Fields[j].Name })
	for i, f := range r.Fields {
		f.Index = i
	}
}

// literal reads a JSON literal of the sheet as a value of a type.
func literal(raw sheet.Raw, t Type) value.Value {
	if raw == nil {
		return nil
	}
	j, err := jsonx.Parse(raw)
	if err != nil {
		fail("bad_type", string(raw))
	}
	if j == nil {
		return nil
	}
	v, ok := value.FromJSON(t.Kind, t.Options, j)
	if !ok {
		fail("bad_type", string(raw)+" is not a legal value here")
	}
	return v
}

// declareRecords makes the types and their fields.
func (b *builder) declareRecords() {
	names := sorted(b.s.Records)
	for _, name := range names {
		r := newRecord(name).withID()
		r.Stored = true
		b.records[name] = r
		b.p.Records = append(b.p.Records, r)
	}
	for _, a := range b.s.Receivables {
		r := newRecord(a.Name + ".charge").withID()
		r.Stored, r.ReadOnly = true, true
		b.records[r.Name] = r
		b.p.Records = append(b.p.Records, r)
	}
	for _, w := range b.s.Waitings {
		r := newRecord(w.Name + ".entry").withID()
		r.Stored, r.ReadOnly = true, true
		b.records[r.Name] = r
		b.p.Records = append(b.p.Records, r)
	}
	for _, name := range names {
		fields := b.s.Records[name].Fields
		for _, fn := range sorted(fields) {
			d := fields[fn]
			b.try(ptr("records", name, "fields", fn), func() { b.records[name].add(b.field(fn, &d)) })
		}
	}
	for i := range b.s.Lifecycles {
		l := &b.s.Lifecycles[i]
		b.try(ptr("lifecycles", i, "field"), func() {
			typeName, fn, _ := strings.Cut(l.Field, ".")
			f := &Field{Name: fn, Type: Type{Kind: value.KChoice, Options: l.States}, Required: true, Source: ByLifecycle}
			life := &Lifecycle{Name: l.Field, Of: b.stored(typeName), Field: b.stored(typeName).add(f)}
			life.Of.Lifecycles = append(life.Of.Lifecycles, life)
			b.lifecycles[l.Field] = life
			b.p.Lifecycles = append(b.p.Lifecycles, life)
		})
	}
	for _, r := range b.p.Records {
		if !r.ReadOnly {
			r.order()
		}
	}
}

// field makes a field from its declaration. Lists get their rules in listRules,
// because these can name fields of types that are not made yet.
func (b *builder) field(name string, d *sheet.Field) *Field {
	k, _ := value.KindOf(d.Type)
	f := &Field{Name: name, Wire: orDefault(d.Wire, name), Type: Type{Kind: k, Options: d.Options}, Clean: d.Clean, MaxLen: 10000}
	f.Required = d.Required != nil && *d.Required
	if k == value.KRef {
		f.Type.To = b.record(d.To)
	}
	f.Default = literal(d.Default, f.Type)
	if s, ok := f.Default.(string); ok && k == value.KText {
		f.Default = value.Clean(s, f.Clean)
	}
	f.Min, f.Max = literal(d.Min, f.Type), literal(d.Max, f.Type)
	if d.Length != nil {
		if d.Length.Min != nil {
			f.MinLen = int(*d.Length.Min)
		}
		if d.Length.Max != nil {
			f.MaxLen = int(*d.Length.Max)
		}
	}
	if d.Number != nil {
		f.Source = ByNumber
		f.Number = &Number{Start: 1}
		if d.Number.Start != nil {
			f.Number.Start = int64(*d.Number.Start)
		}
	}
	if k != value.KList {
		return f
	}
	if d.Of != nil {
		b.valueList(f, d)
		return f
	}
	b.ruleSource[f] = d
	f.List = &List{Max: 1000}
	if d.MinItems != nil {
		f.List.Min = int(*d.MinItems)
	}
	if d.MaxItems != nil {
		f.List.Max = int(*d.MaxItems)
	}
	if d.ItemsType != "" {
		f.List.Items = b.stored(d.ItemsType)
	} else {
		f.List.Items = newRecord("")
		for _, n := range sorted(d.Items) {
			item := d.Items[n]
			f.List.Items.add(b.field(n, &item))
		}
		f.List.Items.order()
		f.List.Items.ItemOf = f
	}
	f.Type.To = f.List.Items
	return f
}

// listRules resolves the names in the rules of a list, except at_least.
func (b *builder) listRules(f *Field, d *sheet.Field) {
	l := f.List
	if d.Position != "" {
		l.Position = l.Items.must(d.Position)
		b.position(l.Position)
	}
	if d.UniqueBy != "" {
		l.UniqueBy = l.Items.must(d.UniqueBy)
	}
	if t := d.Total; t != nil {
		l.Total = &Total{Field: l.Items.must(t.Field)}
		if !isNumber(l.Total.Field.Type.Kind) {
			fail("bad_type", t.Field+" is not a number")
		}
		lo, hi := t.Min, t.Max
		if t.Equals != nil {
			lo, hi = t.Equals, t.Equals
		}
		l.Total.Min, l.Total.Max = literal(lo, tDecimal), literal(hi, tDecimal)
	}
	for _, to := range sorted(d.Copy) {
		c := Copy{To: l.Items.must(to)}
		path := strings.Split(d.Copy[to], ".")
		n := &Node{}
		b.steps(n, l.Items, path, &scope{})
		if len(path) < 2 {
			fail("bad_type", d.Copy[to]+" does not follow a reference")
		}
		if n.Type.Kind == value.KList {
			fail("bad_type", d.Copy[to])
		}
		mustFit(n.Type, c.To.Type, nil, to)
		if c.To.Source == ByPosition {
			fail("not_writable", to+" is the place in the list")
		}
		c.Path = n.Path
		c.To.Source = ByCopy
		l.Copies = append(l.Copies, c)
	}
}

func refuse(r sheet.Refusal) *Refuse {
	return &Refuse{Status: int(r.Status), Code: r.Code, Message: r.Message, Word: r.Error}
}

func (b *builder) errors(m map[string]sheet.Refusal, at string) Errors {
	e := Errors{}
	for _, reason := range sorted(m) {
		if _, known := Reasons[reason]; !known || reason == "repeated_value" && !b.p.V11 {
			b.report("bad_name", at+"/errors/"+reason, reason)
		}
		e[reason] = refuse(m[reason])
	}
	return e
}

// mustRoles checks that the roles exist.
func (b *builder) mustRoles(roles []string) []string {
	for _, r := range roles {
		if !slices.Contains(b.roles, r) {
			fail("bad_name", "the role "+r)
		}
	}
	return roles
}

// declareRest makes the actor, the calendars, the lifecycles and everything
// else that expressions can name.
func (b *builder) declareRest() {
	s, p := b.s, b.p
	b.roles = []string{Admin, Public}
	p.Errors = b.errors(s.Errors, "")
	p.ErrorBody = defaultErrorBody
	if s.ErrorBody != nil {
		p.ErrorBody, _ = jsonx.Parse(s.ErrorBody)
	}
	if a := s.Actor; a != nil {
		b.try("/actor", func() {
			p.Actor = &Actor{Type: b.stored(a.Type), Role: a.Role, AdminKey: a.AdminKey, Header: "Authorization", Prefix: "Bearer "}
			if a.Header != nil {
				p.Actor.Header = *a.Header
			}
			if a.Prefix != nil {
				p.Actor.Prefix = *a.Prefix
			}
			if a.RoleField == "" {
				b.roles = append(b.roles, a.Role)
				return
			}
			f := p.Actor.Type.must(a.RoleField)
			if f.Type.Kind != value.KChoice || !f.Required {
				fail("bad_type", a.RoleField+" must be a required choice")
			}
			p.Actor.RoleField = f
			b.roles = append(b.roles, f.Type.Options...)
		})
	}
	for i := range s.Lifecycles {
		b.try(ptr("lifecycles", i), func() { b.states(i) })
	}
	for f, d := range b.ruleSource {
		b.try(ptr("records", f.Of.Name, "fields", f.Name), func() {
			if d.ItemsType == "" {
				return
			}
			parent := f.List.Items.must(d.Parent)
			if parent.Type.Kind != value.KRef || parent.Type.To != f.Of || !parent.Required {
				fail("bad_type", d.Parent+" must be a required reference to "+f.Of.Name)
			}
			parent.Source = ByParent
			f.List.Parent = parent
			f.List.Items.ItemOf = f
		})
	}
	for _, f := range slices.SortedFunc(maps.Keys(b.ruleSource), byPlace) {
		b.try(ptr("records", f.Of.Name, "fields", f.Name), func() { b.listRules(f, b.ruleSource[f]) })
	}
	for _, r := range p.Records {
		if r.ReadOnly {
			continue
		}
		for name, d := range s.Records[r.Name].Fields {
			if d.Number == nil {
				continue
			}
			b.try(ptr("records", r.Name, "fields", name), func() {
				f := r.Field(name)
				for _, per := range d.Number.Per {
					pf := r.must(per)
					if pf.Type.Kind == value.KList || pf == f {
						fail("bad_type", per)
					}
					f.Number.Per = append(f.Number.Per, pf)
				}
			})
		}
	}
	for _, name := range sorted(s.Calendars) {
		b.try(ptr("calendars", name), func() { b.calendar(name, s.Calendars[name]) })
	}
	for i, x := range s.Balances {
		b.try(ptr("balances", i), func() {
			bal := &Balance{Name: x.Name, Of: b.stored(x.Of)}
			bal.Of.Balances = append(bal.Of.Balances, bal)
			b.balances[x.Name] = bal
			p.Balances = append(p.Balances, bal)
		})
	}
	for i := range s.Receivables {
		b.try(ptr("receivables", i), func() { b.receivable(i) })
	}
	for i, x := range s.Calcs {
		b.calcs[x.Name] = i
		b.try(ptr("calcs", i), func() { b.calcShape(&x) })
	}
	for _, name := range sorted(s.Rates) {
		b.try(ptr("rates", name), func() { b.rate(name, s.Rates[name]) })
	}
	for i, x := range s.Stocks {
		b.try(ptr("stocks", i, "level"), func() {
			typeName, fn, _ := strings.Cut(x.Level, ".")
			f := b.stored(typeName).must(fn)
			if f.Type.Kind != value.KInt || !f.Required {
				fail("bad_type", x.Level+" must be a required int")
			}
			if f.Source != Caller {
				fail("not_writable", x.Level)
			}
			f.Source = ByStock
			p.Stocks = append(p.Stocks, &Stock{Index: i, Level: f, Refuse: refuse(x.Refusal)})
		})
	}
}

func byPlace(a, b *Field) int {
	if c := strings.Compare(a.Of.Name, b.Of.Name); c != 0 {
		return c
	}
	return strings.Compare(a.Name, b.Name)
}

// states resolves the states of a Lifecycle.
func (b *builder) states(i int) {
	d, l := &b.s.Lifecycles[i], b.p.Lifecycles[i]
	l.Initial, l.Refuse, l.Final = d.Initial, refuse(d.Refusal), map[string]bool{}
	mustStates(l, d.Initial)
	for _, s := range d.States {
		l.Final[s] = true
	}
	leave := func(from []string) {
		for _, s := range from {
			if s != None {
				mustStates(l, s)
			}
			l.Final[s] = false
		}
	}
	for _, m := range d.Moves {
		leave(m.From)
		mustStates(l, m.To)
		b.mustRoles(m.Roles)
	}
	for _, t := range d.Timed {
		if slices.Contains(t.From, None) {
			fail("bad_name", "none")
		}
		leave(t.From)
		mustStates(l, t.To)
	}
}

func mustStates(l *Lifecycle, states ...string) []string {
	for _, s := range states {
		if !slices.Contains(l.Field.Type.Options, s) {
			fail("bad_name", "the state "+s)
		}
	}
	return states
}

// lifeOf finds the Lifecycle whose states an entry names. name is `state_field`.
func lifeOf(r *Record, name string) *Lifecycle {
	if name == "" && len(r.Lifecycles) == 1 {
		return r.Lifecycles[0]
	}
	if name == "" && len(r.Lifecycles) > 1 {
		fail("bad_pair", r.Name+" has several Lifecycles")
	}
	for _, l := range r.Lifecycles {
		if l.Field.Name == name {
			return l
		}
	}
	fail("bad_name", r.Name+" has no Lifecycle "+name)
	return nil
}

func (b *builder) calendar(name string, d sheet.Calendar) {
	c := &Calendar{Name: name}
	for _, key := range sorted(d.Week) {
		for _, h := range d.Week[key] {
			n := func(i int) int { return int(h[i]-'0')*10 + int(h[i+1]-'0') }
			from, to := n(0)*60+n(3), n(6)*60+n(9)
			if from == to {
				fail("bad_type", h)
			}
			if to < from {
				to += 1440
			}
			for _, wd := range daysOf(key) {
				c.Week[wd] = append(c.Week[wd], Hours{from, to})
			}
		}
	}
	b.calendars[name] = c
	if d.Per != "" {
		c.Per = b.stored(d.Per)
	}
	e := d.Exceptions
	if hasOf := e != nil && e.Of != ""; hasOf != (d.Per != "") {
		fail("bad_pair", "`per` and `exceptions.of` go together")
	}
	if e == nil {
		return
	}
	c.Exceptions = b.stored(e.Type)
	get := func(name string, t Type, required bool) *Field {
		f := c.Exceptions.must(name)
		if !fits(f.Type, t, nil) || required && !f.Required {
			fail("bad_type", name)
		}
		if f.Source == ByLive {
			fail("bad_pair", name)
		}
		return f
	}
	c.Day, c.Open, c.Close = get(e.Day, tDay, true), get(e.Open, tTime, false), get(e.Close, tTime, false)
	if c.Per != nil {
		c.Of = get(e.Of, ref(c.Per), true)
	}
}

// daysOf gives the weekdays of a key such as mon or sat-mon.
func daysOf(key string) []int {
	from, to, ok := strings.Cut(key, "-")
	if !ok {
		to = from
	}
	first, last := slices.Index(weekdays, from), slices.Index(weekdays, to)
	days := []int{first}
	for d := first; d != last; {
		d = (d + 1) % 7
		days = append(days, d)
	}
	return days
}

// aggregate checks the function of a Tally or a total against its field.
func (b *builder) aggregate(t *Tally, field string) {
	free := t.Fn == "count" || t.Fn == "first" || t.Fn == "last"
	if free != (field == "") {
		fail("bad_pair", "`field` with "+t.Fn)
	}
	t.Type = tInt
	if t.Fn == "first" || t.Fn == "last" {
		t.Type = ref(t.Over)
	}
	if free {
		return
	}
	t.Field = t.Over.must(field)
	if t.Field.Source == ByCode {
		fail("bad_name", field+" is a secret code")
	}
	k := t.Field.Type.Kind
	switch t.Fn {
	case "sum":
		if !isNumber(k) {
			fail("bad_type", field)
		}
		t.Type = t.Field.Type
	case "min", "max":
		if !isNumber(k) && k != value.KDay && k != value.KTime && k != value.KMonth {
			fail("bad_type", field)
		}
		t.Type = t.Field.Type
	default:
		if k == value.KList {
			fail("bad_type", field)
		}
	}
}

// receivable makes the type A.charge.
func (b *builder) receivable(i int) {
	d := &b.s.Receivables[i]
	c := b.records[d.Name+".charge"]
	a := &Receivable{Name: d.Name, Of: b.stored(d.Of), Charge: c, Named: d.Apply == "named", Credit: d.Excess == "credit"}
	add := func(name string, t Type, source Source) *Field {
		return c.add(&Field{Name: name, Type: t, Source: source})
	}
	add("debtor", ref(a.Of), BySystem).Required = true
	add("amount", tInt, BySystem).Required = true
	add("due", tDay, BySystem).Required = true
	add("month", Type{Kind: value.KMonth}, BySystem)
	add("kind", Type{Kind: value.KChoice, Options: d.Kinds}, BySystem)
	add("period", tDay, BySystem)
	add("paid", tInt, ByLive).Native = "paid"
	add("left", tInt, ByLive).Native = "left"
	add("status", Type{Kind: value.KChoice, Options: []string{"open", "paid"}}, ByLive).Native = "status"
	lines := newRecord("")
	lines.add(&Field{Name: "label", Type: tText, Source: BySystem, Required: true})
	lines.add(&Field{Name: "amount", Type: tInt, Source: BySystem, Required: true})
	lines.order()
	f := add("lines", Type{Kind: value.KList, To: lines}, BySystem)
	f.List = &List{Items: lines, Max: 1 << 30}
	lines.ItemOf = f
	c.order()
	if a.Named && len(d.Order) > 0 {
		fail("bad_pair", "`order` is only for oldest_first")
	}
	if a.Named && a.Credit {
		fail("bad_pair", "`named` needs excess refuse")
	}
	order := d.Order
	if order == nil {
		order = []string{"due", "kind", "created"}
	}
	for _, name := range order {
		a.Order = append(a.Order, c.Field(name))
	}
	b.receivables[d.Name] = a
	b.p.Receivables = append(b.p.Receivables, a)
}

func (b *builder) sortKeys(over *Record, keys []string) []SortKey {
	var out []SortKey
	for _, k := range keys {
		path, dir, _ := strings.Cut(k, " ")
		n := &Node{}
		b.steps(n, over, strings.Split(path, "."), &scope{})
		switch n.Type.Kind {
		case value.KChoices, value.KDuration, value.KList:
			fail("bad_type", path+" cannot be sorted")
		}
		out = append(out, SortKey{Path: n.Path, Desc: dir == "desc"})
	}
	return out
}

// declareActions makes the actions with their inputs, and the type W.entry,
// whose `group` has the type of an expression over an input.
func (b *builder) declareActions() {
	for _, name := range sorted(b.s.Actions) {
		d := b.s.Actions[name]
		b.try(ptr("actions", name), func() {
			a := &Action{Name: name, Mode: Op(d.Target.Mode), ReachAny: d.Reach == "any", Refuse: d.Unknown == "refuse", Status: int(d.Status)}
			b.actions[name] = a
			a.Target = b.stored(d.Target.Type)
			a.Roles = b.mustRoles(d.Roles)
			a.Errors = b.errors(d.Errors, ptr("actions", name))
			if a.Status == 0 {
				a.Status = 200
				if a.Mode == Create {
					a.Status = 201
				}
			}
			a.NewActor = b.p.Actor != nil && b.p.Actor.Type == a.Target && a.Mode != Change
			method, segments := route(d.Route)
			inputs := maps.Clone(d.Input)
			if inputs == nil {
				inputs = map[string]sheet.Field{}
			}
			for _, s := range segments {
				if _, declared := inputs[s.Param]; s.Param != "" && !declared { // only {id} in mode change comes here
					yes := true
					inputs["id"] = sheet.Field{Type: "ref", To: a.Target.Name, Required: &yes}
				}
			}
			a.Input = b.input(inputs, segments, a.Target, a.Mode == Change || a.Mode == Upsert)
			b.p.Routes = append(b.p.Routes, &Route{Method: method, Segments: segments, Action: a})
		})
	}
	if len(b.faults) > 0 {
		return // a Waiting list reads the input of its action
	}
	for i := range b.s.Waitings {
		b.try(ptr("waitings", i), func() { b.waiting(i) })
	}
}

func route(text string) (string, []Segment) {
	method, path, _ := strings.Cut(text, " ")
	if path == "/" {
		return method, nil
	}
	var segments []Segment
	for _, s := range strings.Split(path[1:], "/") {
		if s[0] == '{' {
			segments = append(segments, Segment{Param: s[1 : len(s)-1]})
		} else {
			segments = append(segments, Segment{Literal: s})
		}
	}
	return method, segments
}

// input makes the type of an input or of the parameters of a View. target is
// the type from which a declaration without `type` takes its keys.
func (b *builder) input(fields map[string]sheet.Field, path []Segment, target *Record, partial bool) *Record {
	in := newRecord("input")
	for _, name := range sorted(fields) {
		d := fields[name]
		var origin *Field
		if d.Type == "" {
			if target == nil {
				fail("bad_type", name+" has no type")
			}
			origin = target.must(name)
			d = b.inheritField(origin, d, partial)
		}
		f := b.field(name, &d)
		f.InPath = slices.ContainsFunc(path, func(s Segment) bool { return s.Param == name })
		if f.InPath {
			if f.Type.Kind == value.KChoices || f.Type.Kind == value.KList {
				fail("bad_type", name+" cannot be in a path")
			}
			if d.Wire != "" {
				fail("bad_pair", "a path parameter has no wire name")
			}
		} else if target == nil && (f.Type.Kind == value.KChoices || f.Type.Kind == value.KList) {
			fail("bad_type", name+" cannot be in a query")
		}
		b.by(f, d.By)
		if f.List != nil && f.List.Value == nil {
			b.inputList(f, &d)
		}
		in.add(f)
	}
	in.order()
	return in
}

// inheritField fills in a declaration without `type` from the field of the
// target. Its own keys win.
func (b *builder) inheritField(origin *Field, own sheet.Field, partial bool) sheet.Field {
	var d sheet.Field
	if origin.Source == ByLifecycle {
		yes := true
		d = sheet.Field{Type: "choice", Options: origin.Type.Options, Required: &yes}
	} else if origin.Source == BySystem {
		d = sheet.Field{Type: "time"}
		if origin.Name == "id" {
			d = sheet.Field{Type: "ref", To: origin.Of.Name}
		}
	} else {
		d = b.s.Records[origin.Of.Name].Fields[origin.Name]
	}
	d.Number = nil
	if partial {
		d.Required, d.Default = nil, nil
	}
	set := func(is bool, f func()) {
		if is {
			f()
		}
	}
	set(own.To != "", func() { d.To = own.To })
	set(own.Required != nil, func() { d.Required = own.Required })
	set(own.Default != nil, func() { d.Default = own.Default })
	set(own.Min != nil, func() { d.Min = own.Min })
	set(own.Max != nil, func() { d.Max = own.Max })
	set(own.Length != nil, func() { d.Length = own.Length })
	set(own.Clean != nil, func() { d.Clean = own.Clean })
	set(own.Options != nil, func() { d.Options = own.Options })
	set(own.MinItems != nil, func() { d.MinItems = own.MinItems })
	set(own.MaxItems != nil, func() { d.MaxItems = own.MaxItems })
	set(own.UniqueBy != "", func() { d.UniqueBy = own.UniqueBy })
	set(own.Total != nil, func() { d.Total = own.Total })
	set(own.AtLeast != nil, func() { d.AtLeast = own.AtLeast })
	set(own.Items != nil, func() { d.Items, d.ItemsType, d.Parent, d.Copy = own.Items, "", "", nil; d.Position = "" })
	d.Wire, d.By = own.Wire, own.By
	return d
}

// by resolves the key `by` of an input.
func (b *builder) by(f *Field, name string) {
	if name == "" {
		return
	}
	f.By = f.Type.To.must(name)
	for _, u := range b.s.Uniques {
		if u.Type == f.Type.To.Name && u.While == "" && slices.Equal(u.Fields, []string{name}) {
			return
		}
	}
	fail("bad_key", f.Type.To.Name+"."+name+" is not a Unique key")
}

// inputList makes the items of a list in an input. If the declaration was taken
// from a field of the target, the fields that the engine fills are not sent; the
// copies and the place are still there for the list checks, which can read them.
func (b *builder) inputList(f *Field, d *sheet.Field) {
	if d.ItemsType != "" {
		items := newRecord("")
		for _, of := range f.List.Items.Fields {
			if of.Source == Caller || of.Source == ByStock || of.Source == ByCopy || of.Source == ByPosition {
				c := *of
				c.Wire = c.Name
				items.add(&c)
			}
		}
		items.order()
		items.ItemOf = f
		f.List.Items, f.Type.To = items, items
	} else {
		for _, item := range f.List.Items.Fields {
			item.Wire = orDefault(d.Items[item.Name].Wire, item.Name)
			b.by(item, d.Items[item.Name].By)
		}
	}
	b.listRules(f, d)
	delete(b.ruleSource, f)
	b.ruleSource[f] = d // its at_least is checked together with the action
}

// waiting makes the type W.entry.
func (b *builder) waiting(i int) {
	d := &b.s.Waitings[i]
	a := b.actions[d.For]
	if a == nil {
		fail("bad_name", d.For)
	}
	if b.p.Actor == nil {
		fail("bad_pair", "a Waiting list needs an actor")
	}
	e := b.records[d.Name+".entry"]
	w := &Waiting{Name: d.Name, Action: a, Entry: e, Status: int(d.Status), Stop: d.IfRefused == "stop"}
	if a.Waiting != nil {
		fail("bad_pair", d.For+" is in two Waiting lists")
	}
	a.Waiting = w
	sc := &scope{input: a.Input, now: true, actor: true}
	if a.Mode != Create {
		sc.rec = a.Target
	}
	w.Group = b.any(d.Group, sc)
	t := w.Group.Type
	if t.role || t.Kind == value.KNull || t.Kind == value.KDecimal || t.Kind == value.KChoices {
		fail("bad_type", "group")
	}
	t.literal, t.clock = false, 0
	add := func(name string, t Type) *Field {
		return e.add(&Field{Name: name, Type: t, Source: BySystem, Required: true})
	}
	add("person", ref(b.p.Actor.Type))
	add("group", t)
	add("state", Type{Kind: value.KChoice, Options: []string{"waiting", "offered", "given", "lapsed"}})
	add("offer_until", tTime).Required = false
	e.order()
	if w.Status == 0 {
		w.Status = 202
	}
	if d.MaxLength != nil {
		w.MaxLength = int(*d.MaxLength)
	}
	var give struct{ Offer string }
	if json.Unmarshal(d.Give, &give) == nil { // "at_once" is a string and gives an error
		u, _ := value.ParseDuration(give.Offer)
		w.Offer = &u
	}
	b.p.Waitings = append(b.p.Waitings, w)
}
