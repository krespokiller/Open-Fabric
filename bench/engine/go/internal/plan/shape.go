package plan

import (
	"slices"
	"strings"

	"engine/internal/jsonx"
	"engine/internal/sheet"
	"engine/internal/value"
)

// answers checks the shapes, which can name every field.
func (b *builder) answers() {
	for _, r := range b.p.Records {
		r.Shape = defaultShape(r)
	}
	for _, name := range sorted(b.actions) {
		a := b.actions[name]
		b.try(ptr("actions", name, "answer"), func() {
			a.Answer = a.Target.Shape
			if raw := b.s.Actions[name].Answer; raw != nil {
				a.Answer = b.shape(raw, a.Target, a.NewActor)
			} else if a.NewActor {
				a.Answer = &Shape{Members: append(slices.Clone(a.Target.Shape.Members), Member{"key", &Shape{Key: true}})}
			}
		})
	}
	for i, w := range b.p.Waitings {
		b.try(ptr("waitings", i, "answer"), func() {
			if raw := b.s.Waitings[i].Answer; raw != nil {
				w.Answer = b.shape(raw, w.Entry, false)
				return
			}
			w.Answer = &Shape{}
			for _, name := range []string{"id", "created", "group", "state"} {
				w.Answer.Members = append(w.Answer.Members, Member{name, &Shape{Path: []*Field{w.Entry.Field(name)}}})
			}
		})
	}
	for _, r := range b.p.Routes {
		if r.View == nil {
			continue
		}
		for _, p := range r.View.Parts {
			b.try(ptr("views", r.View.Name), func() {
				var raw sheet.Raw
				d := b.s.Views[r.View.Name]
				part := d.Parts[p.Name]
				if d.Part != nil {
					part = *d.Part
				}
				switch {
				case part.One != nil:
					raw = part.One.Fields
				case part.List != nil:
					raw = part.List.Fields
				default:
					return
				}
				p.Fields = p.Over.Shape
				if raw != nil {
					p.Fields = b.shape(raw, p.Over, false)
				}
			})
		}
	}
}

// defaultShape has the id and all fields, not `created`.
func defaultShape(r *Record) *Shape {
	s := &Shape{}
	if r.Stored {
		s.Members = append(s.Members, Member{"id", &Shape{Path: []*Field{r.ID}}})
	}
	for _, f := range r.Fields {
		m := &Shape{Path: []*Field{f}}
		if f.List != nil {
			m.Items = itemShape(f)
		}
		s.Members = append(s.Members, Member{f.Name, m})
	}
	return s
}

// itemShape is the default shape of the items of a list: that of their type
// without the parent, which is the record they are shown in.
func itemShape(list *Field) *Shape {
	s := defaultShape(list.List.Items)
	s.Members = slices.DeleteFunc(s.Members, func(m Member) bool { return m.Shape.Path[0].Source == ByParent })
	return s
}

// spot is the place in an answer where a shape stands.
type spot struct {
	rec    *Record // the paths begin here
	item   *Record // the item of the nearest `$list` around, or nil
	refs   int     // how many references the `$of` around have followed
	nested int     // how many `$records` stand around
	key    bool    // the key of a new actor can be read
}

func (b *builder) shape(raw sheet.Raw, r *Record, key bool) *Shape {
	j, err := jsonx.Parse(raw)
	if err != nil {
		panic(err) // the sheet was read before
	}
	return b.shapeOf(j, spot{rec: r, key: key})
}

func (b *builder) shapeOf(j any, at spot) *Shape {
	if text, ok := j.(string); ok {
		if text == "key" && at.key {
			return &Shape{Key: true}
		}
		s := &Shape{Path: b.shapePath(text, at)}
		if last := s.Path[len(s.Path)-1]; last.List != nil {
			s.Items = itemShape(last)
		}
		return s
	}
	o := j.(*jsonx.Object)
	fields, _ := o.Get("$fields")
	if list, ok := o.Get("$list"); ok {
		s := &Shape{Path: b.shapePath(list.(string), at)}
		last := s.Path[len(s.Path)-1]
		if last.List == nil {
			fail("bad_type", list.(string)+" is not a list")
		}
		s.Items = b.shapeOf(fields, spot{rec: last.List.Items, item: last.List.Items, nested: at.nested})
		return s
	}
	if b.p.V11 { // in version 1.0 these are keys like any other
		if d, ok := o.Get("$records"); ok {
			return b.related(d, fields, at)
		}
		of, hasOf := o.Get("$of")
		when, hasWhen := o.Get("$when")
		if hasOf || hasWhen {
			at.key = false
			s := &Shape{}
			if hasWhen {
				s.When = b.expr(when.(string), b.inAnswer(at.rec, at), tBool)
			}
			if hasOf {
				s.Of = b.shapePath(of.(string), at)
				last := s.Of[len(s.Of)-1]
				if last.Type.Kind != value.KRef {
					fail("bad_type", of.(string)+" is not a reference")
				}
				if at.refs += len(s.Of); at.refs > maxRefs {
					fail("too_complex", "more than 3 references")
				}
				at.rec = last.Type.To
			}
			s.Inner = b.shapeOf(fields, at)
			return s
		}
	}
	s := &Shape{}
	for _, k := range o.Keys {
		v, _ := o.Get(k)
		s.Members = append(s.Members, Member{k, b.shapeOf(v, at)})
	}
	return s
}

// shapePath checks a path of a shape. The references of the `$of` around it count too.
func (b *builder) shapePath(text string, at spot) []*Field {
	n := &Node{}
	b.steps(n, at.rec, strings.Split(text, "."), nil)
	if at.refs+len(n.Path)-1 > maxRefs {
		fail("too_complex", "more than 3 references")
	}
	return n.Path
}

// inAnswer is the scope of the expressions of a shape about some record.
func (b *builder) inAnswer(row *Record, at spot) *scope {
	return &scope{row: row, item: at.item, now: true, actor: true, tally: true, balance: true, account: true, filter: true}
}

// related checks a `$records`. fields is nil if the default shape is meant.
func (b *builder) related(j, fields any, at spot) *Shape {
	var d struct {
		Over, By, Where string
		Sort            []string
		Max             sheet.Whole
	}
	decode(jsonx.Append(nil, j), &d)
	if at.nested == 2 {
		fail("too_complex", "$records inside two others")
	}
	if !at.rec.Stored {
		fail("bad_type", "an item without its own type has no records that point to it")
	}
	r := &Related{Over: b.record(d.Over), Max: int(d.Max)}
	r.By = r.Over.must(d.By)
	if r.By.Type.Kind != value.KRef || r.By.Type.To != at.rec || r.By.Source == ByLive {
		fail("bad_type", d.By+" must be a stored reference to "+at.rec.Name)
	}
	sc := b.inAnswer(r.Over, at)
	sc.item, sc.outer = nil, at.rec
	r.Where = b.opt(d.Where, sc, tBool)
	r.Sort = b.sortKeys(r.Over, d.Sort)
	s := &Shape{Records: r, Inner: r.Over.Shape}
	if fields != nil {
		s.Inner = b.shapeOf(fields, spot{rec: r.Over, item: at.item, nested: at.nested + 1})
	}
	return s
}
