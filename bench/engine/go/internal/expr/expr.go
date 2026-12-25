// Package expr reads the text of an expression (§5.1) into a tree. It knows the
// grammar, the functions with their number of arguments, and the size limits;
// what the names mean is the business of package plan.
package expr

import (
	"errors"
	"math/big"
	"strings"

	"engine/internal/value"
)

// The faults of a text, with the load code of each.
var (
	ErrGrammar = errors.New("bad_expression")
	ErrComplex = errors.New("too_complex")
)

// Limits of §5.1.
const (
	maxOperators = 12
	maxIfs       = 2
	maxNesting   = 200 // of brackets; only protects the stack, a text has at most 4000 characters
)

// Op says what a node of the tree is.
type Op string

// The kinds of nodes. Comparisons and arithmetic use their own sign as Op.
const (
	Lit       Op = "literal"  // Val; IsText marks a text literal
	Path      Op = "path"     // Names
	Call      Op = "call"     // Names is the function, Args the arguments, After the name behind the bracket
	Calendar  Op = "calendar" // Names[0] is the calendar, Args the record if there is one
	Or        Op = "or"
	And       Op = "and"
	Not       Op = "not"
	IsNull    Op = "is null"
	IsNotNull Op = "is not null"
	In        Op = "in" // Args[0] is looked for among Args[1:]
)

// A Node is one piece of an expression.
type Node struct {
	Op     Op
	Args   []*Node
	Names  []string
	After  string
	Val    value.Value
	IsText bool
	Paren  bool // written inside brackets of its own
}

// arity gives the least and the largest number of arguments; -1 is no limit.
var arity = map[string][2]int{
	"if": {3, 3}, "coalesce": {1, -1}, "min": {1, -1}, "max": {1, -1}, "has_any": {2, 2}, "has_all": {2, 2}, "size": {1, 1},
	"day": {1, 1}, "month": {1, 1}, "year": {1, 1}, "weekday": {1, 1}, "start_of": {2, 2},
	"minutes": {1, 1}, "hours": {1, 1}, "days": {1, 1}, "months": {1, 1}, "elapsed": {4, 4},
	"next_open": {2, 2}, "open_days": {3, 3}, "prior": {2, 2}, "balance": {1, 1}, "account": {1, 1},
	"count": {1, 1}, "count_distinct": {1, 1}, "has": {2, 2},
}

// newer are the functions of version 1.1; a sheet of version 1.0 does not know them.
var newer = map[string]bool{"count": true, "count_distinct": true, "has": true}

var reserved = map[string]bool{"and": true, "or": true, "not": true, "is": true, "in": true, "null": true, "true": true, "false": true}

type kind uint8

const (
	end kind = iota
	num
	dur
	text
	name // with its dots
	sign
)

type token struct {
	kind kind
	s    string
}

type parser struct {
	v11       bool
	toks      []token
	i         int
	operators int
	depth     int
}

// Parse reads a whole expression. v11 says whether it stands in a sheet of
// version 1.1.
func Parse(src string, v11 bool) (*Node, error) {
	return parse(src, v11, (*parser).or)
}

// ParseCalendar reads the use of a calendar: `name` or `name(expr)`.
func ParseCalendar(src string, v11 bool) (*Node, error) {
	return parse(src, v11, (*parser).calendar)
}

func parse(src string, v11 bool, rule func(*parser) (*Node, error)) (*Node, error) {
	toks, err := scan(src)
	if err != nil {
		return nil, err
	}
	p := &parser{v11: v11, toks: toks}
	n, err := rule(p)
	if err != nil {
		return nil, err
	}
	if p.peek().kind != end {
		return nil, ErrGrammar
	}
	if p.operators > maxOperators || ifs(n) > maxIfs {
		return nil, ErrComplex
	}
	return n, nil
}

// ifs gives how many `if` stand inside one another.
func ifs(n *Node) int {
	most := 0
	for _, a := range n.Args {
		most = max(most, ifs(a))
	}
	if n.Op == Call && n.Names[0] == "if" {
		most++
	}
	return most
}

func isLetter(c byte) bool { return c == '_' || c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' }
func isDigit(c byte) bool  { return c >= '0' && c <= '9' }

func scan(s string) ([]token, error) {
	var toks []token
	for i := 0; i < len(s); {
		from := i
		switch c := s[i]; {
		case c == ' ' || c == '\t' || c == '\n' || c == '\r':
			i++
			continue
		case isDigit(c):
			for i < len(s) && isDigit(s[i]) {
				i++
			}
			k := num
			if i+1 < len(s) && s[i] == '.' && isDigit(s[i+1]) {
				for i++; i < len(s) && isDigit(s[i]); i++ {
				}
			} else if i < len(s) && isLetter(s[i]) {
				k = dur
				for i < len(s) && isLetter(s[i]) {
					i++
				}
			}
			if i < len(s) && (isLetter(s[i]) || isDigit(s[i]) || s[i] == '.') {
				return nil, ErrGrammar
			}
			toks = append(toks, token{k, s[from:i]})
		case isLetter(c):
			for {
				for i < len(s) && (isLetter(s[i]) || isDigit(s[i])) {
					i++
				}
				if i+1 >= len(s) || s[i] != '.' || !isLetter(s[i+1]) {
					break
				}
				i++
			}
			if i < len(s) && s[i] == '.' {
				return nil, ErrGrammar
			}
			toks = append(toks, token{name, s[from:i]})
		case c == '\'':
			var b strings.Builder
			for i++; ; i++ {
				if i >= len(s) || s[i] == 0 {
					return nil, ErrGrammar
				}
				if s[i] == '\'' {
					if i+1 >= len(s) || s[i+1] != '\'' {
						break
					}
					i++
				}
				b.WriteByte(s[i])
			}
			i++
			toks = append(toks, token{text, b.String()})
		case strings.IndexByte("=<>!+-*/(),.", c) >= 0:
			i++
			if i < len(s) && s[i] == '=' && (c == '<' || c == '>' || c == '!') {
				i++
			}
			if s[from:i] == "!" {
				return nil, ErrGrammar
			}
			toks = append(toks, token{sign, s[from:i]})
		default:
			return nil, ErrGrammar
		}
	}
	return toks, nil
}

func (p *parser) peek() token {
	if p.i < len(p.toks) {
		return p.toks[p.i]
	}
	return token{}
}

// take steps over the next token if it is one of these signs or words.
func (p *parser) take(options ...string) (string, bool) {
	t := p.peek()
	if t.kind == sign || t.kind == name {
		for _, o := range options {
			if t.s == o {
				p.i++
				return o, true
			}
		}
	}
	return "", false
}

func (p *parser) need(s string) error {
	if _, ok := p.take(s); !ok {
		return ErrGrammar
	}
	return nil
}

// chain reads `next {op next}` from left to right.
func (p *parser) chain(next func() (*Node, error), ops ...string) (*Node, error) {
	left, err := next()
	for err == nil {
		op, ok := p.take(ops...)
		if !ok {
			return left, nil
		}
		p.operators++
		var right *Node
		right, err = next()
		left = &Node{Op: Op(op), Args: []*Node{left, right}}
	}
	return nil, err
}

func (p *parser) or() (*Node, error)  { return p.chain(p.and, "or") }
func (p *parser) and() (*Node, error) { return p.chain(p.not, "and") }
func (p *parser) sum() (*Node, error) { return p.chain(p.prod, "+", "-") }

func (p *parser) not() (*Node, error) {
	if _, ok := p.take("not"); !ok {
		return p.cmp()
	}
	p.operators++
	if p.operators > maxOperators {
		return nil, ErrComplex
	}
	n, err := p.not()
	return &Node{Op: Not, Args: []*Node{n}}, err
}

func (p *parser) cmp() (*Node, error) {
	left, err := p.sum()
	if err != nil {
		return nil, err
	}
	op, ok := p.take("=", "!=", "<", "<=", ">", ">=", "is", "in")
	if !ok {
		return left, nil
	}
	p.operators++
	switch op {
	case "is":
		n := &Node{Op: IsNull, Args: []*Node{left}}
		if _, not := p.take("not"); not {
			n.Op = IsNotNull
		}
		return n, p.need("null")
	case "in":
		n := &Node{Op: In, Args: []*Node{left}}
		if err := p.need("("); err != nil {
			return nil, err
		}
		for {
			lit, err := p.literal()
			if err != nil {
				return nil, err
			}
			n.Args = append(n.Args, lit)
			if _, more := p.take(","); !more {
				return n, p.need(")")
			}
		}
	}
	right, err := p.sum()
	return &Node{Op: Op(op), Args: []*Node{left, right}}, err
}

func (p *parser) prod() (*Node, error) {
	left, err := p.atom()
	for err == nil {
		op, ok := p.take("*", "/")
		if !ok {
			return left, nil
		}
		p.operators++
		var right *Node
		if op == "/" && p.peek().kind != num {
			return nil, ErrGrammar
		}
		right, err = p.atom()
		if op == "/" && err == nil && right.Val.(*big.Rat).Sign() == 0 {
			return nil, ErrGrammar
		}
		left = &Node{Op: Op(op), Args: []*Node{left, right}}
	}
	return nil, err
}

func (p *parser) literal() (*Node, error) {
	t := p.peek()
	p.i++
	n := &Node{Op: Lit}
	switch t.kind {
	case num:
		r, ok := new(big.Rat).SetString(t.s)
		if !ok {
			return nil, ErrGrammar
		}
		n.Val = r
		return n, nil
	case dur:
		i := strings.IndexFunc(t.s, func(r rune) bool { return !isDigit(byte(r)) })
		d, ok := value.ParseDuration(strings.TrimLeft(t.s[:i-1], "0") + t.s[i-1:])
		if !ok {
			return nil, ErrGrammar
		}
		n.Val = d
		return n, nil
	case text:
		n.Val, n.IsText = t.s, true
		return n, nil
	case name:
		switch t.s {
		case "true", "false":
			n.Val = t.s == "true"
			return n, nil
		case "null":
			return n, nil
		}
	}
	return nil, ErrGrammar
}

func (p *parser) atom() (*Node, error) {
	t := p.peek()
	if _, ok := p.take("("); ok {
		if p.depth++; p.depth > maxNesting {
			return nil, ErrGrammar
		}
		n, err := p.or()
		if err != nil {
			return nil, err
		}
		p.depth--
		n.Paren = true
		return n, p.need(")")
	}
	first, _, _ := strings.Cut(t.s, ".")
	if t.kind != name || t.s == "true" || t.s == "false" || t.s == "null" {
		return p.literal()
	}
	if reserved[first] {
		return nil, ErrGrammar
	}
	p.i++
	names := strings.Split(t.s, ".")
	if _, ok := p.take("("); !ok {
		return &Node{Op: Path, Names: names}, nil
	}
	return p.call(names)
}

func (p *parser) call(names []string) (*Node, error) {
	if p.depth++; p.depth > maxNesting {
		return nil, ErrGrammar
	}
	f := names[0]
	limits, known := arity[f]
	known = known && (p.v11 || !newer[f])
	if twoNames := f == "balance" || f == "account"; !known || twoNames != (len(names) == 2) || len(names) > 2 {
		return nil, ErrGrammar
	}
	n := &Node{Op: Call, Names: names}
	if _, empty := p.take(")"); !empty {
		for {
			rule := p.or
			if len(n.Args) == 0 && (f == "next_open" || f == "open_days") {
				rule = p.calendar
			}
			a, err := rule()
			if err != nil {
				return nil, err
			}
			n.Args = append(n.Args, a)
			if _, more := p.take(","); !more {
				break
			}
		}
		if err := p.need(")"); err != nil {
			return nil, err
		}
	}
	p.depth--
	if len(n.Args) < limits[0] || limits[1] >= 0 && len(n.Args) > limits[1] {
		return nil, ErrGrammar
	}
	if f == "account" || f == "prior" {
		if err := p.need("."); err != nil {
			return nil, err
		}
		t := p.peek()
		p.i++
		if t.kind != name || strings.Contains(t.s, ".") {
			return nil, ErrGrammar
		}
		n.After = t.s
	}
	return n, nil
}

func (p *parser) calendar() (*Node, error) {
	t := p.peek()
	p.i++
	if t.kind != name || strings.Contains(t.s, ".") || reserved[t.s] {
		return nil, ErrGrammar
	}
	n := &Node{Op: Calendar, Names: []string{t.s}}
	if _, ok := p.take("("); !ok {
		return n, nil
	}
	a, err := p.or()
	if err != nil {
		return nil, err
	}
	n.Args = []*Node{a}
	return n, p.need(")")
}
