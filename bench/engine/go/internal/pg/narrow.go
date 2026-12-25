package pg

import (
	"math/big"
	"slices"
	"strings"

	"engine/internal/expr"
	"engine/internal/plan"
	"engine/internal/value"
)

// A Binder gives the parts of a filter that do not read the row.
type Binder interface {
	// Value works out an expression that does not read the row. It is false if
	// that cannot be done here.
	Value(n *plan.Node) (value.Value, bool)
	// Param writes a value into the statement, with a cast to the type.
	Param(v value.Value) string
	// Mark and Cut take back the parameters of a condition that is given up.
	Mark() int
	Cut(mark int)
}

// Narrow translates a filter to a condition that is true for every row that
// satisfies the filter, and perhaps for more. The engine then applies the whole
// filter to the rows that it gets, so there is only one implementation of the
// language. "" stands for no condition. If exact is true, the condition is true
// for no other rows, and nothing remains to be done.
func Narrow(n *plan.Node, b Binder) (cond string, exact bool) {
	if n == nil {
		return "", true
	}
	mark := b.Mark()
	if cond, exact = narrow(n, b); cond == "" {
		b.Cut(mark) // PostgreSQL refuses a parameter that nothing uses
	}
	return cond, exact
}

func narrow(n *plan.Node, b Binder) (cond string, exact bool) {
	if !n.UsesRow {
		if v, ok := b.Value(n); ok {
			if _, isBool := v.(bool); isBool || v == nil {
				if v == true {
					return "TRUE", true
				}
				return "FALSE", true
			}
		}
		return "", false
	}
	switch n.Op {
	case expr.And:
		x, ex := Narrow(n.Args[0], b)
		y, ey := Narrow(n.Args[1], b)
		if x == "" || y == "" {
			return x + y, ex && ey
		}
		return "(" + x + " AND " + y + ")", ex && ey
	case expr.Or:
		x, ex := Narrow(n.Args[0], b)
		y, ey := Narrow(n.Args[1], b)
		if x == "" || y == "" {
			return "", false
		}
		return "(" + x + " OR " + y + ")", ex && ey
	case expr.Not:
		if x, ex := Narrow(n.Args[0], b); ex && x != "" {
			return "NOT coalesce(" + x + ", FALSE)", true
		}
	case expr.Path:
		if f := column(n); f != nil && f.Type.Kind == value.KBool {
			return "coalesce(" + Column(f) + ", FALSE)", true
		}
	case expr.IsNull, expr.IsNotNull:
		if f := column(n.Args[0]); f != nil {
			return Column(f) + " " + strings.ToUpper(string(n.Op)), true
		}
	case expr.In:
		f := column(n.Args[0])
		if f == nil {
			break
		}
		var some []string
		for _, a := range n.Args[1:] {
			c, exact := compare(f, "=", a.Val, b)
			if !exact {
				return "", false
			}
			some = append(some, c)
		}
		return "(" + strings.Join(some, " OR ") + ")", true
	case expr.Call:
		if n.Fn == "has" {
			return has(n, b)
		}
	case "=", "!=", "<", "<=", ">", ">=":
		op, left, right := string(n.Op), n.Args[0], n.Args[1]
		if left.UsesRow && right.UsesRow {
			break
		}
		if !left.UsesRow {
			left, right = right, left
			op = strings.NewReplacer("<", ">", ">", "<").Replace(op)
		}
		if f := column(left); f != nil {
			if v, ok := b.Value(right); ok {
				return compare(f, op, v, b)
			}
		}
	}
	return "", false
}

// Several are the values of a list that a Binder gives for a path to it.
type Several interface{ Each() []value.Value }

// has translates has(l, row.f).
func has(n *plan.Node, b Binder) (string, bool) {
	f := column(n.Args[1])
	l, ok := b.Value(n.Args[0])
	some, isList := l.(Several)
	if f == nil || !ok || !isList {
		return "", false
	}
	var places []string
	for _, v := range some.Each() {
		places = append(places, b.Param(v))
	}
	if places == nil {
		return "FALSE", true
	}
	return Column(f) + " IN (" + strings.Join(places, ", ") + ")", true
}

// column gives the field if the node is a stored field of the row itself.
func column(n *plan.Node) *plan.Field {
	if n.Op != expr.Path || n.Root != plan.Row || len(n.Path) != 1 || n.Path[0].Source == plan.ByLive || n.Path[0].List != nil {
		return nil
	}
	return n.Path[0]
}

func compare(f *plan.Field, op string, v value.Value, b Binder) (string, bool) {
	if r, ok := v.(*big.Rat); ok {
		if digits, finite := r.FloatPrec(); !finite || digits > maxDigits {
			return "", false
		}
	}
	col := Column(f)
	k := f.Type.Kind
	switch {
	case v == nil && op == "!=":
		return col + " IS NOT NULL", true
	case v == nil:
		return "FALSE", true
	case k == value.KDuration || k == value.KChoices || k == value.KList:
		return "", false
	case op == "!=":
		return col + " IS DISTINCT FROM " + b.Param(v), true
	case op == "=":
		return col + " = " + b.Param(v), true
	case k == value.KChoice:
		return rank(f, op, v, b), true
	case k == value.KText || k == value.KBool || k == value.KRef:
		return "", false
	}
	return col + " " + op + " " + b.Param(v), true
}

// rank compares a choice by the position of its options.
func rank(f *plan.Field, op string, v value.Value, b Binder) string {
	at := slices.Index(f.Type.Options, v.(string))
	in := []string{"FALSE"}
	for i, o := range f.Type.Options {
		if op[0] == '<' && i < at || op[0] == '>' && i > at || len(op) == 2 && i == at {
			in = append(in, Column(f)+" = "+b.Param(o))
		}
	}
	return "(" + strings.Join(in, " OR ") + ")"
}

// Args collects the parameters of a statement.
type Args struct {
	List []any
}

// Add puts a parameter into the statement and gives its place, without a cast.
func (a *Args) Add(v any) string {
	a.List = append(a.List, v)
	return "$" + itoa(len(a.List))
}

func (a *Args) Mark() int    { return len(a.List) }
func (a *Args) Cut(mark int) { a.List = a.List[:mark] }

// Param puts a value into the statement with a cast to its type.
func (a *Args) Param(v value.Value) string {
	cast := "::text"
	switch Param(v).(type) {
	case int64:
		cast = "::bigint"
	case bool:
		cast = "::boolean"
	case string:
		if _, isNumber := v.(*big.Rat); isNumber {
			cast = "::numeric"
		}
	case []string:
		cast = "::text[]"
	default:
		cast = "::timestamptz"
		if _, isTime := v.(value.Time); !isTime {
			cast = "::date"
		}
	}
	return a.Add(Param(v)) + cast
}

// policy is the Binder of row security: only literals and the id of the caller.
type policy struct{}

// caller stands for actor.id in a policy.
type caller struct{}

func (policy) Value(n *plan.Node) (value.Value, bool) {
	if n.Op == expr.Lit {
		return n.Val, true
	}
	return caller{}, n.Root == plan.ActorID && len(n.Path) == 0
}

func (policy) Mark() int { return 0 }
func (policy) Cut(int)   {}

func (policy) Param(v value.Value) string {
	switch v := v.(type) {
	case caller:
		return "nullif(current_setting('engine.actor', true), '')::bigint"
	case string:
		return text(v)
	case bool:
		if v {
			return "TRUE"
		}
		return "FALSE"
	}
	return text(paramText(v)) + "::" + castOf(v)
}

func castOf(v value.Value) string {
	switch v.(type) {
	case value.Day, value.Month:
		return "date"
	case value.Time:
		return "timestamptz"
	case value.Ref:
		return "bigint"
	}
	return "numeric"
}

func paramText(v value.Value) string {
	switch v := v.(type) {
	case value.Day:
		return v.String()
	case value.Month:
		return v.First().String()
	case value.Time:
		return v.String()
	}
	return decimalText(v.(*big.Rat))
}
