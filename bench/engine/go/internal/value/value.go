// Package value holds the values of the norm (§3) and their exact arithmetic:
// numbers, days, instants, months, durations, and the text and JSON form of each.
//
// A Value is one of:
//
//	nil        null, for every kind
//	*big.Rat   Int and Decimal; never changed after it is made
//	bool, string (Text and Choice), []string (Choices, in order of rank)
//	Day, Time, Month, Duration, Ref
//
// Lists are not values: the package that keeps records has them.
package value

import (
	"math/big"
	"slices"
	"strconv"
	"strings"

	"engine/internal/jsonx"
)

// A Kind is a type of §3.1. `money` is Int.
type Kind uint8

// The kinds. Null is the type of the literal null.
const (
	KNull Kind = iota
	KInt
	KDecimal
	KBool
	KText
	KChoice
	KChoices
	KDay
	KTime
	KMonth
	KDuration
	KRef
	KList
)

// KindOf gives the kind that a sheet calls name.
func KindOf(name string) (Kind, bool) {
	k, ok := map[string]Kind{
		"int": KInt, "money": KInt, "decimal": KDecimal, "bool": KBool, "text": KText, "choice": KChoice, "choices": KChoices,
		"day": KDay, "time": KTime, "month": KMonth, "duration": KDuration, "ref": KRef, "list": KList,
	}[name]
	return k, ok
}

// Value is described in the comment of the package.
type Value any

// Ref is the id of a record.
type Ref int64

// MaxInt is the largest legal whole number; the smallest is its negative.
const MaxInt = 9007199254740991

var (
	maxInt     = big.NewRat(MaxInt, 1)
	maxDecimal = new(big.Rat).SetFrac(new(big.Int).Sub(pow10(18), big.NewInt(1)), pow10(6))
)

func pow10(n int64) *big.Int { return new(big.Int).Exp(big.NewInt(10), big.NewInt(n), nil) }

// Whole makes a number of a Go integer.
func Whole(n int64) *big.Rat { return new(big.Rat).SetInt64(n) }

// Int gives a whole number as int64. It must be in the range of Int.
func Int(v Value) int64 { return v.(*big.Rat).Num().Int64() }

// InRange says whether a number is legal for its kind.
func InRange(k Kind, r *big.Rat) bool {
	limit := maxInt
	if k == KDecimal {
		limit = maxDecimal
	} else if !r.IsInt() {
		return false
	}
	return new(big.Rat).Abs(r).Cmp(limit) <= 0
}

// Rounding modes of §3.4.
const (
	HalfUp   = "half_up"
	HalfEven = "half_even"
	Up       = "up"
	Down     = "down"
)

// Round rounds r to a multiple of step.
func Round(r *big.Rat, mode string, step int64) *big.Rat {
	unit := Whole(step)
	q := new(big.Rat).Quo(r, unit)
	n, rest := new(big.Int).QuoRem(q.Num(), q.Denom(), new(big.Int)) // toward zero
	if rest.Sign() != 0 {
		half := new(big.Int).Lsh(new(big.Int).Abs(rest), 1).Cmp(q.Denom())
		if mode == Up || mode != Down && half > 0 || half == 0 && (mode == HalfUp || mode == HalfEven && n.Bit(0) == 1) {
			n.Add(n, big.NewInt(int64(rest.Sign())))
		}
	}
	return q.Mul(q.SetInt(n), unit)
}

// ToDecimal rounds half up to six digits after the point, as a stored decimal is.
func ToDecimal(r *big.Rat) *big.Rat {
	million := Whole(1000000)
	r = Round(new(big.Rat).Mul(r, million), HalfUp, 1)
	return r.Quo(r, million)
}

// ParseNumber reads the digits of a number. In a path or a query (strict) an
// Int has no fraction at all; in JSON it may have one of zeros.
func ParseNumber(k Kind, s string, strict bool) (*big.Rat, bool) {
	digits := strings.TrimPrefix(s, "-")
	whole, frac, point := strings.Cut(digits, ".")
	if !allDigits(whole) || len(whole) > 1 && whole[0] == '0' || point && !allDigits(frac) || strict && point && k != KDecimal {
		return nil, false
	}
	frac = strings.TrimRight(frac, "0")
	if len(whole) > 16 || len(frac) > 6 {
		return nil, false
	}
	r, ok := new(big.Rat).SetString(whole + "." + frac + "0")
	if !ok || !InRange(k, r) {
		return nil, false
	}
	if digits != s {
		r.Neg(r)
	}
	return r, true
}

func allDigits(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return s != ""
}

// NumberText writes a number without exponent and without zeros at the end.
// The number has at most six digits after the point.
func NumberText(r *big.Rat) string {
	if r.IsInt() {
		return r.Num().String()
	}
	return strings.TrimRight(r.FloatString(6), "0")
}

// Compare orders two values of one kind that are not null. A Choice is compared
// by rank in options.
func Compare(a, b Value, options []string) int {
	switch a := a.(type) {
	case *big.Rat:
		return a.Cmp(b.(*big.Rat))
	case bool:
		switch {
		case a == b.(bool):
			return 0
		case a:
			return 1
		}
		return -1
	case string:
		if options != nil {
			return slices.Index(options, a) - slices.Index(options, b.(string))
		}
		return strings.Compare(a, b.(string))
	case Day:
		return cmp(int64(a), int64(b.(Day)))
	case Time:
		return cmp(int64(a), int64(b.(Time)))
	case Month:
		return cmp(int64(a), int64(b.(Month)))
	case Duration:
		return cmp(a.Nominal(), b.(Duration).Nominal())
	case Ref:
		return cmp(int64(a), int64(b.(Ref)))
	}
	panic("value: these values have no order")
}

func cmp(a, b int64) int {
	switch {
	case a < b:
		return -1
	case a > b:
		return 1
	}
	return 0
}

// Equal compares two values of one kind. Null is equal to nothing.
func Equal(a, b Value) bool {
	if a == nil || b == nil {
		return false
	}
	if s, ok := a.([]string); ok {
		return slices.Equal(s, b.([]string))
	}
	return Compare(a, b, nil) == 0
}

// Key gives a text that is the same for equal values and different for others.
func Key(v Value) string {
	if d, ok := v.(Duration); ok {
		return strconv.FormatInt(d.Nominal(), 10)
	}
	return string(jsonx.Append(nil, ToJSON(v)))
}

// ToJSON gives the JSON form of a value.
func ToJSON(v Value) any {
	switch v := v.(type) {
	case nil:
		return nil
	case *big.Rat:
		return jsonx.Number(NumberText(v))
	case bool, string:
		return v
	case []string:
		a := make([]any, len(v))
		for i, w := range v {
			a[i] = w
		}
		return a
	case Day:
		return v.String()
	case Time:
		return v.String()
	case Month:
		return v.String()
	case Duration:
		return v.String()
	case Ref:
		return int64(v)
	}
	panic("value: not a value")
}

// FromJSON reads the JSON form of a value that is not null. It is false if the
// value is not legal for the kind.
func FromJSON(k Kind, options []string, j any) (Value, bool) {
	switch j := j.(type) {
	case jsonx.Number:
		switch k {
		case KInt, KDecimal:
			if r, ok := ParseNumber(k, string(j), false); ok {
				return r, true
			}
		case KRef:
			if r, ok := ParseNumber(KInt, string(j), false); ok && r.Sign() > 0 {
				return Ref(Int(r)), true
			}
		}
	case bool:
		return j, k == KBool
	case string:
		if k != KInt && k != KDecimal && k != KBool && k != KRef {
			return FromText(k, options, j)
		}
	case []any:
		if k == KChoices {
			words := make([]string, 0, len(j))
			for _, w := range j {
				s, ok := w.(string)
				if !ok || !slices.Contains(options, s) {
					return nil, false
				}
				words = append(words, s)
			}
			return RankSet(options, words), true
		}
	}
	return nil, false
}

// RankSet gives the words of a set once each, in order of rank.
func RankSet(options, words []string) []string {
	set := make([]string, 0, len(words))
	for _, o := range options {
		if slices.Contains(words, o) {
			set = append(set, o)
		}
	}
	return set
}

// FromText reads a value as it is written in a path or a query (§3.1).
func FromText(k Kind, options []string, s string) (Value, bool) {
	switch k {
	case KInt, KDecimal:
		if r, ok := ParseNumber(k, s, true); ok {
			return r, true
		}
	case KRef:
		if s != "" && s[0] != '-' && s[0] != '0' {
			if r, ok := ParseNumber(KInt, s, true); ok {
				return Ref(Int(r)), true
			}
		}
	case KBool:
		return s == "true", s == "true" || s == "false"
	case KText:
		return s, true
	case KChoice:
		return s, slices.Contains(options, s)
	case KDay:
		if d, ok := ParseDay(s); ok {
			return d, true
		}
	case KTime:
		if t, ok := ParseTime(s); ok {
			return t, true
		}
	case KMonth:
		if m, ok := ParseMonth(s); ok {
			return m, true
		}
	case KDuration:
		if d, ok := ParseDuration(s); ok {
			return d, true
		}
	}
	return nil, false
}
