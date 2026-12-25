// Package jsonx reads and writes JSON as the norm asks (§3.2). It is stricter
// than encoding/json: a repeated key, a byte order mark, U+0000 or a lone
// surrogate is an error, and numbers are kept as the digits that were written.
package jsonx

import (
	"errors"
	"math/big"
	"sort"
	"strconv"
	"strings"
	"unicode/utf16"
	"unicode/utf8"
)

// MaxDepth is how deep arrays and objects may nest.
const MaxDepth = 32

// A Number is the text of a JSON number, exactly as it was sent.
type Number string

// An Object keeps its keys in the order in which they were written.
type Object struct {
	Keys []string
	vals map[string]any
}

// NewObject returns an empty object.
func NewObject() *Object { return &Object{vals: map[string]any{}} }

// Get returns the value of a key and whether the key is there.
func (o *Object) Get(k string) (any, bool) { v, ok := o.vals[k]; return v, ok }

// Set adds or replaces a key.
func (o *Object) Set(k string, v any) {
	if _, ok := o.vals[k]; !ok {
		o.Keys = append(o.Keys, k)
	}
	o.vals[k] = v
}

var errSyntax = errors.New("not valid JSON")

type parser struct {
	s     string
	i     int
	depth int
	limit int
}

// Parse reads exactly one JSON value. The result is nil, bool, string, Number,
// []any or *Object.
func Parse(data []byte) (any, error) { return parse(data, MaxDepth) }

// ParseOwn reads what this program has written itself, which can nest deeper.
func ParseOwn(data []byte) (any, error) { return parse(data, 1000) }

func parse(data []byte, limit int) (any, error) {
	if !utf8.Valid(data) {
		return nil, errors.New("not valid UTF-8")
	}
	p := &parser{s: string(data), limit: limit}
	if strings.HasPrefix(p.s, "\ufeff") {
		return nil, errors.New("byte order mark")
	}
	v, err := p.value()
	if err != nil {
		return nil, err
	}
	p.space()
	if p.i != len(p.s) {
		return nil, errSyntax
	}
	return v, nil
}

func (p *parser) space() {
	for p.i < len(p.s) && strings.IndexByte(" \t\r\n", p.s[p.i]) >= 0 {
		p.i++
	}
}

func (p *parser) peek() byte {
	if p.i < len(p.s) {
		return p.s[p.i]
	}
	return 0
}

func (p *parser) word(w string, v any) (any, error) {
	if strings.HasPrefix(p.s[p.i:], w) {
		p.i += len(w)
		return v, nil
	}
	return nil, errSyntax
}

func (p *parser) value() (any, error) {
	p.space()
	switch c := p.peek(); {
	case c == '{' || c == '[':
		p.depth++
		if p.depth > p.limit {
			return nil, errors.New("nested too deep")
		}
		defer func() { p.depth-- }()
		if c == '{' {
			return p.object()
		}
		return p.array()
	case c == '"':
		return p.str()
	case c == 't':
		return p.word("true", true)
	case c == 'f':
		return p.word("false", false)
	case c == 'n':
		return p.word("null", nil)
	case c == '-' || c >= '0' && c <= '9':
		return p.number()
	}
	return nil, errSyntax
}

func (p *parser) object() (any, error) {
	p.i++
	o := NewObject()
	p.space()
	if p.peek() == '}' {
		p.i++
		return o, nil
	}
	for {
		p.space()
		if p.peek() != '"' {
			return nil, errSyntax
		}
		k, err := p.str()
		if err != nil {
			return nil, err
		}
		if _, dup := o.Get(k); dup {
			return nil, errors.New("the same key twice")
		}
		p.space()
		if p.peek() != ':' {
			return nil, errSyntax
		}
		p.i++
		v, err := p.value()
		if err != nil {
			return nil, err
		}
		o.Set(k, v)
		p.space()
		switch p.peek() {
		case ',':
			p.i++
		case '}':
			p.i++
			return o, nil
		default:
			return nil, errSyntax
		}
	}
}

func (p *parser) array() (any, error) {
	p.i++
	a := []any{}
	p.space()
	if p.peek() == ']' {
		p.i++
		return a, nil
	}
	for {
		v, err := p.value()
		if err != nil {
			return nil, err
		}
		a = append(a, v)
		p.space()
		switch p.peek() {
		case ',':
			p.i++
		case ']':
			p.i++
			return a, nil
		default:
			return nil, errSyntax
		}
	}
}

func (p *parser) digits() bool {
	from := p.i
	for c := p.peek(); c >= '0' && c <= '9'; c = p.peek() {
		p.i++
	}
	return p.i > from
}

func (p *parser) number() (any, error) {
	from := p.i
	if p.peek() == '-' {
		p.i++
	}
	if p.peek() == '0' {
		p.i++
	} else if !p.digits() {
		return nil, errSyntax
	}
	if p.peek() == '.' {
		p.i++
		if !p.digits() {
			return nil, errSyntax
		}
	}
	if c := p.peek(); c == 'e' || c == 'E' {
		p.i++
		if c := p.peek(); c == '+' || c == '-' {
			p.i++
		}
		if !p.digits() {
			return nil, errSyntax
		}
	}
	return Number(p.s[from:p.i]), nil
}

func (p *parser) hex4() (rune, bool) {
	if p.i+4 > len(p.s) {
		return 0, false
	}
	n := rune(0)
	for _, c := range []byte(p.s[p.i : p.i+4]) {
		switch {
		case c >= '0' && c <= '9':
			n = n<<4 | rune(c-'0')
		case c >= 'a' && c <= 'f':
			n = n<<4 | rune(c-'a'+10)
		case c >= 'A' && c <= 'F':
			n = n<<4 | rune(c-'A'+10)
		default:
			return 0, false
		}
	}
	p.i += 4
	return n, true
}

func (p *parser) str() (string, error) {
	p.i++
	var b strings.Builder
	for {
		from := p.i
		for p.i < len(p.s) && p.s[p.i] != '"' && p.s[p.i] != '\\' && p.s[p.i] >= 0x20 {
			p.i++
		}
		b.WriteString(p.s[from:p.i])
		if p.i >= len(p.s) || p.s[p.i] < 0x20 {
			return "", errSyntax
		}
		p.i++
		if p.s[p.i-1] == '"' {
			return b.String(), nil
		}
		c := p.peek()
		p.i++
		switch c {
		case '"', '\\', '/':
			b.WriteByte(c)
		case 'b':
			b.WriteByte('\b')
		case 'f':
			b.WriteByte('\f')
		case 'n':
			b.WriteByte('\n')
		case 'r':
			b.WriteByte('\r')
		case 't':
			b.WriteByte('\t')
		case 'u':
			r, ok := p.hex4()
			if !ok {
				return "", errSyntax
			}
			if r == 0 {
				return "", errors.New("U+0000")
			}
			if utf16.IsSurrogate(r) {
				if !strings.HasPrefix(p.s[p.i:], `\u`) {
					return "", errors.New("surrogate without its pair")
				}
				p.i += 2
				low, ok := p.hex4()
				if r = utf16.DecodeRune(r, low); !ok || r == utf8.RuneError {
					return "", errors.New("surrogate without its pair")
				}
			}
			b.WriteRune(r)
		default:
			return "", errSyntax
		}
	}
}

// Append writes a value as compact JSON. Besides the results of Parse it takes
// int, int64 and map[string]any (keys in code point order).
func Append(b []byte, v any) []byte {
	switch v := v.(type) {
	case nil:
		return append(b, "null"...)
	case bool:
		return strconv.AppendBool(b, v)
	case int:
		return strconv.AppendInt(b, int64(v), 10)
	case int64:
		return strconv.AppendInt(b, v, 10)
	case Number:
		return append(b, v...)
	case string:
		return appendString(b, v)
	case []any:
		b = append(b, '[')
		for i, e := range v {
			if i > 0 {
				b = append(b, ',')
			}
			b = Append(b, e)
		}
		return append(b, ']')
	case *Object:
		return appendMembers(b, v.Keys, v.vals)
	case map[string]any:
		return appendMembers(b, sortedKeys(v), v)
	}
	panic("jsonx: a value that is not JSON")
}

func appendMembers(b []byte, keys []string, vals map[string]any) []byte {
	b = append(b, '{')
	for i, k := range keys {
		if i > 0 {
			b = append(b, ',')
		}
		b = append(appendString(b, k), ':')
		b = Append(b, vals[k])
	}
	return append(b, '}')
}

func sortedKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func appendString(b []byte, s string) []byte {
	const hex = "0123456789abcdef"
	b = append(b, '"')
	for i := 0; i < len(s); i++ {
		switch c := s[i]; {
		case c == '"' || c == '\\':
			b = append(b, '\\', c)
		case c == '\n':
			b = append(b, '\\', 'n')
		case c < 0x20:
			b = append(b, '\\', 'u', '0', '0', hex[c>>4], hex[c&15])
		default:
			b = append(b, c)
		}
	}
	return append(b, '"')
}

// Canonical gives one text for all writings of the same JSON value: keys in
// order, no spaces, numbers by value.
func Canonical(v any) string { return string(appendCanonical(nil, v)) }

func appendCanonical(b []byte, v any) []byte {
	switch v := v.(type) {
	case Number:
		return append(b, canonicalNumber(string(v))...)
	case []any:
		b = append(b, '[')
		for i, e := range v {
			if i > 0 {
				b = append(b, ',')
			}
			b = appendCanonical(b, e)
		}
		return append(b, ']')
	case *Object:
		b = append(b, '{')
		for i, k := range sortedKeys(v.vals) {
			if i > 0 {
				b = append(b, ',')
			}
			b = append(appendString(b, k), ':')
			b = appendCanonical(b, v.vals[k])
		}
		return append(b, '}')
	}
	return Append(b, v)
}

// canonicalNumber writes a number as digits "e" exponent, with no zero at
// either end of the digits. It never expands the exponent, so 1e999999999
// costs nothing.
func canonicalNumber(s string) string {
	sign := ""
	if s[0] == '-' {
		sign, s = "-", s[1:]
	}
	exp := new(big.Int)
	if i := strings.IndexAny(s, "eE"); i >= 0 {
		exp.SetString(strings.TrimPrefix(s[i+1:], "+"), 10)
		s = s[:i]
	}
	whole, frac, _ := strings.Cut(s, ".")
	digits := strings.TrimLeft(whole+frac, "0")
	short := strings.TrimRight(digits, "0")
	if short == "" {
		return "0"
	}
	exp.Add(exp, big.NewInt(int64(len(digits)-len(short)-len(frac))))
	if exp.Sign() == 0 {
		return sign + short
	}
	return sign + short + "e" + exp.String()
}
