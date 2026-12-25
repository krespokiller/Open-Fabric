package pg

import (
	"fmt"
	"slices"
	"strconv"
	"strings"

	"engine/internal/plan"
	"engine/internal/value"
)

func itoa(n int) string { return strconv.Itoa(n) }

// Reader is the role under which the engine reads what a caller names or gets.
// It is subject to row security even if the role of DATABASE_URL is not.
const Reader = "go_engine_reader"

// fixed are the tables that every business has.
const fixed = `
CREATE TABLE engine.meta (
  made_by text NOT NULL,
  sheet   text NOT NULL
);

-- Write calls go through the gate one at a time; see the comment of Engine.
CREATE TABLE engine.gate ();

CREATE FUNCTION engine.nominal(d text) RETURNS bigint LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT substring(d from '^-?[0-9]+')::bigint * CASE substring(d from '[a-z]+$')
    WHEN 'min' THEN 1 WHEN 'h' THEN 60 WHEN 'd' THEN 1440 WHEN 'w' THEN 10080 WHEN 'mo' THEN 43200 ELSE 518400 END
$$;

-- A long text does not fit into an index, so keys of text are compared by their digest.
CREATE FUNCTION engine.digest(t text) RETURNS bytea LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT sha256(convert_to(t, 'UTF8'))
$$;

CREATE TABLE engine.history (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor  text NOT NULL,
  action text NOT NULL,
  type   text NOT NULL,
  target bigint NOT NULL,
  now    timestamptz NOT NULL,
  input  jsonb NOT NULL
);

CREATE TABLE engine.actor_key (
  sha256 bytea PRIMARY KEY,
  actor  bigint NOT NULL UNIQUE
);

-- Repeat key: the first answer of a call, §9.5.
CREATE TABLE engine.answer (
  caller text NOT NULL,
  scope  text NOT NULL,
  key    text NOT NULL,
  at     timestamptz NOT NULL,
  call   text NOT NULL,   -- action, path and body in one canonical text
  status int NOT NULL,
  body   text NOT NULL,   -- the values without masks, each with where it comes from
  PRIMARY KEY (caller, scope, key)
);

-- How many times a record made a move with max_times, §9.6.
CREATE TABLE engine.move_made (
  life   text NOT NULL,
  move   int NOT NULL,
  record bigint NOT NULL,
  times  int NOT NULL,
  PRIMARY KEY (life, move, record)
);

-- The last value of an input clock for each target, §9.4.
CREATE TABLE engine.input_clock (
  type   text NOT NULL,
  record bigint NOT NULL,
  at     timestamptz NOT NULL,
  PRIMARY KEY (type, record)
);

-- What each record claims of a Stock since its last change, §9.14.
CREATE TABLE engine.claim (
  stock    int NOT NULL,
  type     text NOT NULL,
  record   bigint NOT NULL,
  item     bigint NOT NULL,
  quantity bigint NOT NULL,
  PRIMARY KEY (stock, type, record, item)
);

-- Which periods a Series has made, §9.19. Subject 0 is a Series without for_each.
CREATE TABLE engine.period_made (
  series  int NOT NULL,
  target  bigint NOT NULL,
  subject bigint NOT NULL,
  period  date NOT NULL,
  PRIMARY KEY (series, target, subject, period)
);

-- Wrong tries of Secret codes, §9.22.
CREATE TABLE engine.wrong_try (
  code   int NOT NULL,
  record bigint NOT NULL,
  count  int NOT NULL,
  last   timestamptz, -- only with lock_clock: call (1.1)
  locked timestamptz,
  PRIMARY KEY (code, record)
);

CREATE SEQUENCE engine.offer_order;
`

type ddl struct {
	p     *plan.Plan
	out   []string
	after []string // foreign keys and row security, once all tables exist
}

func (d *ddl) add(format string, args ...any) { d.out = append(d.out, fmt.Sprintf(format, args...)) }

// DDL gives the statements that create the tables of a plan.
func DDL(p *plan.Plan) []string {
	d := &ddl{p: p, out: []string{fixed}}
	if d.needsGist() {
		d.add("CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA engine")
	}
	for _, r := range p.Records {
		d.table(r)
	}
	for _, b := range p.Balances {
		d.add(`CREATE TABLE %s (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  holder  bigint NOT NULL REFERENCES %s,
  amount  bigint NOT NULL CHECK (amount <> 0),
  now     timestamptz NOT NULL,
  expires timestamptz
)`, Lines(b), Table(b.Of))
		d.add("CREATE INDEX ON %s (holder, id)", Lines(b))
	}
	for _, a := range p.Receivables {
		if a.Payments == nil {
			continue
		}
		d.add(`CREATE TABLE %s (
  payment bigint PRIMARY KEY REFERENCES %s,
  debtor  bigint NOT NULL REFERENCES %s,
  charge  bigint REFERENCES %s,
  amount  bigint NOT NULL CHECK (amount >= 0),
  date    date NOT NULL,
  counts  boolean NOT NULL
)`, Payments(a), Table(a.Payments.On.Target), Table(a.Of), Table(a.Charge))
		d.add("CREATE INDEX ON %s (debtor)", Payments(a))
		d.add("CREATE INDEX ON %s (charge)", Payments(a))
		d.add("CREATE INDEX ON %s (debtor)", Table(a.Charge))
	}
	for _, w := range p.Waitings {
		d.add("CREATE UNIQUE INDEX ON %s (person, %s) WHERE state IN ('waiting', 'offered')", Table(w.Entry), key(w.Entry.Field("group"), Column(w.Entry.Field("group"))))
		d.add("CREATE INDEX ON %s (state)", Table(w.Entry))
	}
	return append(d.out, d.after...)
}

func (d *ddl) needsGist() bool {
	return slices.ContainsFunc(d.p.Records, func(r *plan.Record) bool {
		return slices.ContainsFunc(r.Intervals, single) || slices.ContainsFunc(r.Assigns, func(a *plan.Assign) bool { return a.From != nil })
	})
}

// single says whether a booking takes the whole resource, so that PostgreSQL
// alone can watch the overlaps.
func single(v *plan.Interval) bool { return v.Amount == nil && v.Capacity == nil }

// Range is the range type of a day or a time.
func Range(k value.Kind) string {
	if k == value.KDay {
		return "daterange"
	}
	return "tstzrange"
}

func (d *ddl) table(r *plan.Record) {
	cols := []string{
		"id bigint PRIMARY KEY CHECK (id BETWEEN 1 AND " + strconv.Itoa(value.MaxInt) + ")",
		"created timestamptz NOT NULL",
	}
	var constraints []string
	d.add("CREATE SEQUENCE %s", Sequence(r))
	for _, f := range r.Fields {
		if f.List != nil && f.List.Parent == nil {
			d.list(f)
		}
		if f.List == nil && f.Source != plan.ByLive {
			cols = append(cols, d.column(f, r))
		}
		if f.Number != nil {
			var per []string
			for _, p := range f.Number.Per {
				per = append(per, key(p, Column(p)))
			}
			d.after = append(d.after, fmt.Sprintf("CREATE UNIQUE INDEX ON %s (%s) NULLS NOT DISTINCT", Table(r), strings.Join(append(per, Column(f)), ", ")))
		}
	}
	var indexes []string
	for _, u := range r.Uniques {
		var with []string
		for _, f := range u.Fields {
			with = append(with, key(f, Column(f))+" WITH =")
		}
		where := ""
		if u.While != nil {
			cols = append(cols, Counts(u)+" boolean NOT NULL")
			where = " WHERE (" + Counts(u) + ")"
		}
		constraints = append(constraints, fmt.Sprintf("EXCLUDE USING btree (%s)%s DEFERRABLE INITIALLY DEFERRED", strings.Join(with, ", "), where))
	}
	for _, v := range r.Intervals {
		cols = append(cols, Stretch(v)+" "+Range(v.From.Type.Kind))
		if single(v) {
			// Deferred, because the row is written before the engine looks for room and gives its own refusal.
			constraints = append(constraints, fmt.Sprintf("EXCLUDE USING gist (%s WITH =, %s WITH &&) DEFERRABLE INITIALLY DEFERRED", Column(v.Resource), Stretch(v)))
		}
		indexes = append(indexes, Column(v.Resource))
	}
	for _, a := range r.Assigns {
		cols = append(cols, Unit(a)+" bigint")
		if a.From == nil {
			constraints = append(constraints, fmt.Sprintf("UNIQUE (%s) DEFERRABLE INITIALLY DEFERRED", Unit(a)))
			continue
		}
		cols = append(cols, Stay(a)+" "+Range(a.From.Type.Kind))
		constraints = append(constraints, fmt.Sprintf("EXCLUDE USING gist (%s WITH =, %s WITH &&) DEFERRABLE INITIALLY DEFERRED", Unit(a), Stay(a)))
	}
	for _, t := range d.p.Timed {
		if t.Own && t.Life.Of == r {
			cols = append(cols, Due(t)+" timestamptz")
			indexes = append(indexes, Due(t)+", id")
		}
	}
	for _, w := range d.p.Waitings {
		if w.Entry == r {
			cols = append(cols, "input jsonb NOT NULL", "offered bigint")
		}
	}
	d.add("CREATE TABLE %s (\n  %s\n)", Table(r), strings.Join(append(cols, constraints...), ",\n  "))
	for _, f := range r.Fields {
		if f.Type.Kind == value.KRef && f.Source != plan.ByLive {
			indexes = append(indexes, Column(f)+", id")
			d.reference(Table(r), f)
		}
	}
	slices.Sort(indexes)
	for _, i := range slices.Compact(indexes) {
		d.add("CREATE INDEX ON %s (%s)", Table(r), i)
	}
	if r.Visibility != nil && r.Visibility.Rows != nil {
		d.rows(r)
	}
}

// Sequence gives the ids of a type.
func Sequence(r *plan.Record) string { return "engine." + quote(r.Name+":id") }

// column declares a field with all the rules that PostgreSQL can keep on one row.
func (d *ddl) column(f *plan.Field, r *plan.Record) string {
	col, k := Column(f), f.Type.Kind
	s := col + " " + SQLType(k)
	chosen := slices.ContainsFunc(r.Assigns, func(a *plan.Assign) bool { return a.Into == f })
	if f.Required && !chosen { // the unit is chosen after the row is written
		s += " NOT NULL"
	}
	check := func(format string, args ...any) { s += " CHECK (" + fmt.Sprintf(format, args...) + ")" }
	lit := func(v value.Value) string { return policy{}.Param(v) }
	switch k {
	case value.KInt:
		check("%s BETWEEN -%d AND %d", col, value.MaxInt, value.MaxInt)
	case value.KDay:
		check("%s BETWEEN %s AND %s", col, lit(value.MinDay), lit(value.MaxDay))
	case value.KTime:
		check("%s BETWEEN %s AND %s", col, lit(value.MinTime), lit(value.MaxTime))
	case value.KMonth:
		check("%s BETWEEN %s AND %s", col, lit(value.MinDay), lit(value.MaxDay))
	case value.KText:
		if f.Source != plan.BySystem {
			check("char_length(%s) BETWEEN %d AND %d", col, f.MinLen, f.MaxLen)
		}
	case value.KChoice:
		if len(f.Type.Options) > 0 {
			check("%s IN (%s)", col, texts(f.Type.Options))
		}
	case value.KChoices:
		check("%s <@ ARRAY[%s]::text[]", col, texts(f.Type.Options))
	}
	for op, v := range map[string]value.Value{">=": f.Min, "<=": f.Max} {
		if v == nil {
			continue
		}
		if u, ok := v.(value.Duration); ok {
			check("engine.nominal(%s) %s %d", col, op, u.Nominal())
		} else {
			check("%s %s %s", col, op, lit(v))
		}
	}
	if f.Source == plan.ByStock {
		check("%s >= 0", col)
	}
	return s
}

func texts(words []string) string {
	q := make([]string, len(words))
	for i, w := range words {
		q[i] = text(w)
	}
	return strings.Join(q, ", ")
}

func (d *ddl) list(f *plan.Field) {
	cols := []string{`"$parent" bigint NOT NULL`, `"$place" int NOT NULL`}
	for _, item := range f.List.Items.Fields {
		cols = append(cols, d.column(item, f.List.Items))
		if item.Type.Kind == value.KRef {
			d.reference(ListTable(f), item)
		}
	}
	d.add("CREATE TABLE %s (\n  %s,\n  PRIMARY KEY (\"$parent\", \"$place\")\n)", ListTable(f), strings.Join(cols, ",\n  "))
	d.after = append(d.after, fmt.Sprintf(`ALTER TABLE %s ADD FOREIGN KEY ("$parent") REFERENCES %s`, ListTable(f), Table(f.Of)))
}

func (d *ddl) reference(table string, f *plan.Field) {
	d.after = append(d.after, fmt.Sprintf("ALTER TABLE %s ADD FOREIGN KEY (%s) REFERENCES %s", table, Column(f), Table(f.Type.To)))
}

// rows makes the row security of a type (§9.3). The first policy is for the
// engine itself, which has to say so in each transaction; without a setting no
// row is seen.
func (d *ddl) rows(r *plan.Record) {
	byRole := []string{"current_setting('engine.role', true) = 'admin'"}
	var named []string
	for _, x := range r.Visibility.Rows {
		named = append(named, x.Roles...)
	}
	if slices.Contains(named, plan.Admin) {
		byRole = nil
	}
	for _, x := range r.Visibility.Rows {
		rule := "current_setting('engine.role', true) IN (" + texts(x.Roles) + ")"
		if cond, _ := Narrow(x.Where, policy{}); cond != "" {
			rule += " AND " + cond
		}
		byRole = append(byRole, "("+rule+")")
	}
	if d.p.Actor == nil && !slices.Contains(named, plan.Public) {
		byRole = append(byRole, "current_setting('engine.role', true) = 'public'")
	}
	d.after = append(d.after,
		fmt.Sprintf("ALTER TABLE %s ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY", Table(r)),
		fmt.Sprintf("CREATE POLICY engine ON %s USING (current_setting('engine.sees', true) = 'all')", Table(r)),
		fmt.Sprintf("CREATE POLICY caller ON %s FOR SELECT USING (current_setting('engine.sees', true) = 'caller' AND (\n  %s))",
			Table(r), strings.Join(byRole, "\n  OR ")))
}
