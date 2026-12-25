// Package pg makes the PostgreSQL side of a plan: the names of the tables, the
// statements that create them with all their constraints, the row security, and
// the translation of values and simple filters to SQL.
//
// Names of the sheet reach SQL only through quote and the functions of this
// file, and values of calls only as parameters.
package pg

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"engine/internal/plan"
	"engine/internal/value"
)

// quote makes an identifier. PostgreSQL cuts names at 63 bytes, so a longer one
// is cut here with a mark that keeps it different from all others.
func quote(name string) string {
	if len(name) > 63 {
		sum := sha256.Sum256([]byte(name))
		name = name[:50] + "~" + hex.EncodeToString(sum[:6])
	}
	return `"` + strings.ReplaceAll(name, `"`, `""`) + `"`
}

func text(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }

// Table names. The sign in the name keeps the kinds of tables apart: types of
// the sheet have none, A.charge and W.entry a point, lists a slash, and what the
// engine keeps for a mechanism a colon.

// Table is the table of a stored type.
func Table(r *plan.Record) string { return "engine." + quote(r.Name) }

// ListTable is the table of the items of a list that have no type of their own.
func ListTable(f *plan.Field) string { return "engine." + quote(f.Of.Name+"/"+f.Name) }

// Lines is the table of the entries of a Balance.
func Lines(b *plan.Balance) string { return "engine." + quote(b.Name+":line") }

// Payments is the table of the payments of a Receivable.
func Payments(a *plan.Receivable) string { return "engine." + quote(a.Name+":payment") }

// Column is the column of a field.
func Column(f *plan.Field) string { return quote(f.Name) }

// Columns that the engine adds to a type. No field can have a `$` in its name.

// Due keeps the moment of a timed move.
func Due(t *plan.Timed) string { return quote(fmt.Sprintf("$due %s %d", t.Life.Field.Name, t.Index)) }

// Counts says whether the record satisfies `while` of a Unique key.
func Counts(u *plan.Unique) string { return quote(fmt.Sprintf("$unique %d", u.Index)) }

// Stretch is the time that an Interval booking keeps; null if it does not count.
func Stretch(v *plan.Interval) string { return quote(fmt.Sprintf("$interval %d", v.Index)) }

// Unit is the unit that an Assignment keeps for the record; null if it keeps none.
func Unit(a *plan.Assign) string { return quote(fmt.Sprintf("$assign %d", a.Index)) }

// Stay is the time for which the unit is kept.
func Stay(a *plan.Assign) string { return quote(fmt.Sprintf("$assign %d stretch", a.Index)) }

// SQLType is the column type of a kind.
func SQLType(k value.Kind) string {
	switch k {
	case value.KInt, value.KRef:
		return "bigint"
	case value.KDecimal:
		return "numeric(18,6)"
	case value.KBool:
		return "boolean"
	case value.KChoices:
		return "text[]"
	case value.KDay, value.KMonth:
		return "date" // a month is its first day
	case value.KTime:
		return "timestamptz"
	}
	return "text" // text, choice, duration
}

// Param gives a value as a parameter of a statement.
func Param(v value.Value) any {
	switch v := v.(type) {
	case *big.Rat:
		if v.IsInt() && v.Num().IsInt64() {
			return v.Num().Int64()
		}
		return decimalText(v)
	case value.Ref:
		return int64(v)
	case value.Day:
		return time.Unix(int64(v)*86400, 0).UTC()
	case value.Month:
		return time.Unix(int64(v.First())*86400, 0).UTC()
	case value.Time:
		return v.Go()
	case value.Duration:
		return v.String()
	}
	return v
}

// maxDigits is how many digits after the point go to PostgreSQL. Only a filter
// can have more, and Narrow leaves those to the engine.
const maxDigits = 100

func decimalText(r *big.Rat) string {
	digits, _ := r.FloatPrec()
	return r.FloatString(min(digits, maxDigits))
}

// FieldParam gives a value as a parameter for the column of a field. A decimal
// always goes as text, which PostgreSQL reads exactly.
func FieldParam(k value.Kind, v value.Value) any {
	if r, ok := v.(*big.Rat); ok && k == value.KDecimal {
		return value.NumberText(r)
	}
	return Param(v)
}

// Value reads a column as pgx gives it.
func Value(k value.Kind, x any) (value.Value, error) {
	switch x := x.(type) {
	case nil:
		return nil, nil
	case int64:
		if k == value.KRef {
			return value.Ref(x), nil
		}
		return value.Whole(x), nil
	case bool:
		return x, nil
	case string:
		if k == value.KDuration {
			d, _ := value.ParseDuration(strings.TrimPrefix(x, "-"))
			if x[0] == '-' {
				d = d.Neg()
			}
			return d, nil
		}
		return x, nil
	case pgtype.Numeric:
		return number(x), nil
	case time.Time:
		switch k {
		case value.KTime:
			return value.Time(x.UnixMilli()), nil
		case value.KMonth:
			return value.Day(x.Unix() / 86400).Month(), nil
		}
		days := x.Unix() / 86400 // midnight UTC, so the division is exact
		return value.Day(days), nil
	case []any:
		words := make([]string, len(x))
		for i, w := range x {
			words[i], _ = w.(string)
		}
		return words, nil
	}
	return nil, fmt.Errorf("pg: a column of the type %T", x)
}

func number(n pgtype.Numeric) *big.Rat {
	ten := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(max(n.Exp, -n.Exp))), nil)
	if n.Exp < 0 {
		return new(big.Rat).SetFrac(n.Int, ten)
	}
	return new(big.Rat).SetInt(ten.Mul(ten, n.Int))
}

// Number reads a sum of PostgreSQL.
func Number(n pgtype.Numeric) *big.Rat { return number(n) }

// key is how a value of a field stands in an index: durations by their nominal
// length, texts by their digest.
func key(f *plan.Field, x string) string {
	switch f.Type.Kind {
	case value.KDuration:
		return "engine.nominal(" + x + ")"
	case value.KText:
		return "engine.digest(" + x + ")"
	}
	return x
}

// Same compares a field with a parameter as `=` of the norm does. It can use the
// index of a Unique key.
func Same(f *plan.Field, place string) string {
	return key(f, Column(f)) + " = " + key(f, place)
}

// Among is Same for several parameters: the field is equal to one of them.
func Among(f *plan.Field, places []string) string {
	keys := make([]string, len(places))
	for i, p := range places {
		keys[i] = key(f, p)
	}
	return key(f, Column(f)) + " IN (" + strings.Join(keys, ", ") + ")"
}

// Rank gives the position of a choice in its options, to sort by.
func Rank(f *plan.Field) string {
	return "array_position(ARRAY[" + texts(f.Type.Options) + "]::text[], " + Column(f) + ")"
}
