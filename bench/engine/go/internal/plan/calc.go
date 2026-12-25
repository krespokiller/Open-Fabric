package plan

import (
	"bytes"
	"encoding/json"
	"slices"
	"strconv"
	"strings"

	"engine/internal/expr"
	"engine/internal/sheet"
	"engine/internal/value"
)

// calcShape checks what can be checked of a Calculation that nothing uses: the
// order of its steps and the grammar of its expressions.
func (b *builder) calcShape(c *sheet.Calc) {
	for i, s := range c.Steps {
		if s.Start != "" && i > 0 {
			fail("bad_pair", "`start` is only the first step")
		}
		texts := []string{s.When, s.Start, s.Add, s.Percent, s.AtLeast, s.AtMost}
		if l := s.Lines; l != nil {
			texts = append(append(texts, l.Quantity), l.UnitPrice...)
		}
		if t := s.Time; t != nil {
			texts = append(texts, t.From, t.To, t.Length, t.Rate)
			if t.Length != "" && t.Unit != "minute" && t.Unit != "hour" {
				fail("bad_type", "`length` goes with minute and hour")
			}
		}
		if d := s.EachDay; d != nil {
			texts = append(texts, d.From, d.To)
			if _, ok := b.s.Rates[d.Rate]; !ok {
				fail("bad_name", "the Rate table "+d.Rate)
			}
		}
		for _, t := range texts {
			if t != "" {
				b.parse(t, expr.Parse)
			}
		}
	}
	if last := c.Steps[len(c.Steps)-1]; last.Round == "" || last.When != "" {
		fail("bad_pair", "the last step must be a `round` without `when`")
	}
}

// step checks a step of a Calculation for one place.
func (b *builder) step(d *sheet.Step, sc *scope) *Step {
	s := &Step{When: b.opt(d.When, sc, tBool)}
	amount := func(do, src string) {
		s.Do, s.Value = do, b.expr(src, sc, tDecimal)
	}
	switch {
	case d.Start != "":
		amount("start", d.Start)
	case d.Add != "":
		amount("add", d.Add)
	case d.Percent != "":
		amount("percent", d.Percent)
	case d.AtLeast != "":
		amount("at_least", d.AtLeast)
	case d.AtMost != "":
		amount("at_most", d.AtMost)
	case d.Times != "":
		s.Do = "times"
		num, den, _ := strings.Cut(d.Times, "/")
		s.Num, _ = strconv.ParseInt(num, 10, 64)
		s.Den, _ = strconv.ParseInt(den, 10, 64)
	case d.Round != "":
		s.Do, s.Mode, s.Round = "round", d.Round, max(1, int64(d.To))
	case d.Lines != nil:
		s.Do, s.Items = "lines", &Node{}
		b.anyPath(s.Items, strings.Split(d.Lines.Items, "."), sc)
		if k := s.Items.Type.Kind; k != value.KList && k != value.KRef {
			fail("bad_type", d.Lines.Items+" is neither a list nor a reference")
		}
		in := *sc
		in.item, in.prior = s.Items.Type.To, true
		s.Quantity = b.expr(d.Lines.Quantity, &in, tDecimal)
		for _, p := range d.Lines.UnitPrice {
			s.Prices = append(s.Prices, b.expr(p, &in, tDecimal))
		}
	case d.Time != nil:
		t := d.Time
		s.Do, s.Unit, s.Up = "time", t.Unit, t.Round == "up"
		s.Rate = b.expr(t.Rate, sc, tDecimal)
		if t.Length != "" {
			s.Length = b.expr(t.Length, sc, tInt)
			break
		}
		s.From, s.To = b.dayOrTime(t.From, sc), b.dayOrTime(t.To, sc)
		if k := join(s.From, s.To).Kind; k == value.KDay && (t.Unit == "minute" || t.Unit == "hour") {
			fail("bad_type", "days have no hours")
		}
	case d.EachDay != nil:
		s.Do = "each_day"
		s.From, s.To = b.expr(d.EachDay.From, sc, tDay), b.expr(d.EachDay.To, sc, tDay)
		in := *sc
		in.period, in.eachDay = true, true
		s.EachDay = b.rateUse(d.EachDay.Rate, &in)
		if !isNumber(s.EachDay.Type.Kind) {
			fail("bad_type", d.EachDay.Rate+" does not give a number")
		}
	}
	return s
}

func (b *builder) dayOrTime(src string, sc *scope) *Node {
	n := b.any(src, sc)
	if k := n.Type.Kind; k != value.KDay && k != value.KTime && k != value.KNull {
		fail("bad_type", src)
	}
	return n
}

// rate resolves a Rate table, except for the types of its keys, which depend on
// the place that uses it.
func (b *builder) rate(name string, d sheet.Rate) {
	kind, _ := value.KindOf(d.Gives)
	r := &Rate{Name: name, Type: Type{Kind: kind}, Graduated: d.Mode == "graduated", Refuse: refuse(d.Refusal)}
	b.rates[name] = r
	bands := 0
	for _, k := range d.Keys {
		b.parse(k.Read, expr.Parse)
		r.Bands = append(r.Bands, k.Match == "band")
		if k.Match == "band" {
			bands++
		}
	}
	if r.Graduated && (bands != 1 || !isNumber(kind)) {
		fail("bad_pair", "graduated needs one band key and gives a number")
	}
	if d.Missing != nil && string(d.Missing) != `"refuse"` {
		var m struct{ Value sheet.Raw }
		decode(d.Missing, &m)
		v := literal(m.Value, r.Type)
		r.Missing = &v
	}
	if d.Rows[0] == '{' {
		b.rateRecords(r, d.Rows)
		return
	}
	var rows []sheet.RateRow
	decode(d.Rows, &rows)
	for _, row := range rows {
		if len(row.Keys) != len(r.Bands) {
			fail("bad_type", "a row needs one element for each key")
		}
		for i, k := range row.Keys {
			if r.Bands[i] {
				band(k)
			}
		}
		if literal(row.Value, r.Type) == nil && string(row.Value) != "null" {
			fail("bad_type", "value")
		}
	}
}

// decode reads a part of the sheet whose shape the schema has checked.
func decode(raw sheet.Raw, into any) {
	if err := json.Unmarshal(raw, into); err != nil {
		panic(err)
	}
}

// band reads the two ends of a literal band.
func band(raw sheet.Raw) sheet.Band {
	var x sheet.Band
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if raw[0] != '{' || d.Decode(&x) != nil || x.From == nil {
		fail("bad_type", string(raw)+" is not a band")
	}
	return x
}

func (b *builder) rateRecords(r *Rate, raw sheet.Raw) {
	var d sheet.RateRecords
	decode(raw, &d)
	of := b.stored(d.Type)
	get := func(name string, required bool) *Field {
		f := of.must(name)
		if f.Source == ByLive {
			fail("bad_pair", name+" is a live field")
		}
		if required && !f.Required || f.Type.Kind == value.KList || f.Type.Kind == value.KChoices {
			fail("bad_type", name)
		}
		return f
	}
	if len(d.Keys) != len(r.Bands) {
		fail("bad_type", "one name for each key")
	}
	for i, k := range d.Keys {
		if (k[0] == '{') != r.Bands[i] {
			fail("bad_type", string(k))
		}
		if !r.Bands[i] {
			var name string
			decode(k, &name)
			r.Keys = append(r.Keys, RateKey{Exact: get(name, true)})
			continue
		}
		var ends struct{ From, To string }
		decode(k, &ends)
		key := RateKey{From: get(ends.From, true), To: get(ends.To, false)}
		if key.From.Type.Kind != key.To.Type.Kind && !(isNumber(key.From.Type.Kind) && isNumber(key.To.Type.Kind)) {
			fail("bad_type", ends.To)
		}
		r.Keys = append(r.Keys, key)
	}
	r.Records, r.Value = of, get(d.Value, true)
	mustFit(r.Value.Type, r.Type, nil, d.Value)
	if d.ValidFrom != "" {
		if r.ValidFrom = get(d.ValidFrom, false); r.ValidFrom.Type.Kind != value.KDay {
			fail("bad_type", d.ValidFrom)
		}
	}
	of.Rates = append(of.Rates, r)
}

// rateUse checks a Rate table for one place, where its keys have their types.
func (b *builder) rateUse(name string, sc *scope) *RateUse {
	r := b.rates[name]
	if r == nil {
		fail("bad_name", "rate."+name)
	}
	if slices.Contains(sc.rates, name) {
		fail("cycle", "rate."+name)
	}
	in := *sc
	in.own, in.rates = false, append(slices.Clone(sc.rates), name)
	d := b.s.Rates[name]
	u := &RateUse{Rate: r, PerDay: sc.eachDay}
	for i, k := range d.Keys {
		n := b.any(k.Read, &in)
		u.Reads = append(u.Reads, n)
		t := n.Type
		if t.Kind == value.KList || t.Kind == value.KChoices {
			fail("bad_type", k.Read)
		}
		number := isNumber(t.Kind) || t.Kind == value.KNull
		if r.Bands[i] && !number && t.Kind != value.KDay && t.Kind != value.KTime {
			fail("bad_type", k.Read+" cannot be in a band")
		}
		if r.Bands[i] && r.Graduated {
			if !number {
				fail("bad_pair", "graduated needs a number")
			}
			if t.Kind == value.KDecimal && r.Type.Kind != value.KDecimal {
				fail("bad_type", "a decimal key gives a decimal")
			}
		}
		if r.Records == nil {
			continue
		}
		field := r.Keys[i].Exact
		if r.Bands[i] {
			field = r.Keys[i].From
		}
		equality(n, &Node{Type: field.Type})
	}
	if r.Records == nil {
		b.rateRows(u, d.Rows)
	}
	return u
}

// rateRows reads the rows of the sheet with the types of the keys.
func (b *builder) rateRows(u *RateUse, raw sheet.Raw) {
	var rows []sheet.RateRow
	decode(raw, &rows)
	for _, d := range rows {
		row := RateRow{Value: literal(d.Value, u.Type)}
		if d.ValidFrom != nil {
			row.ValidFrom = literal(sheet.Raw(strconv.Quote(*d.ValidFrom)), tDay)
		}
		for i, k := range d.Keys {
			t := u.Reads[i].Type
			if !u.Bands[i] {
				if string(k) == "null" {
					fail("bad_type", "a key cannot be null")
				}
				row.Keys = append(row.Keys, RateCell{Exact: literal(k, t)})
				continue
			}
			if t.Kind == value.KInt { // the limits of a band need not be whole
				t.Kind = value.KDecimal
			}
			x := band(k)
			cell := RateCell{From: literal(x.From, t), To: literal(x.To, t)}
			if cell.From == nil {
				fail("bad_type", "a band needs `from`")
			}
			row.Keys = append(row.Keys, cell)
		}
		if slices.ContainsFunc(u.Rows, func(other RateRow) bool { return Overlap(row, other) }) {
			fail("bad_pair", "two rows of "+u.Name+" overlap")
		}
		u.Rows = append(u.Rows, row)
	}
}

// Overlap says whether two rows of a Rate table could both match (§9.18).
func Overlap(a, b RateRow) bool {
	if a.ValidFrom != b.ValidFrom { // two Days, or null
		return false
	}
	for i := range a.Keys {
		x, y := a.Keys[i], b.Keys[i]
		if x.From == nil {
			if !value.Equal(x.Exact, y.Exact) {
				return false
			}
			continue
		}
		if !ahead(x.From, x.To) || !ahead(y.From, y.To) || !ahead(x.From, y.To) || !ahead(y.From, x.To) {
			return false
		}
	}
	return true
}

// ahead says whether a comes before the end b; null is no end.
func ahead(a, b value.Value) bool { return b == nil || value.Compare(a, b, nil) < 0 }
