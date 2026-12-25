// Package web speaks HTTP/1.1: it does step 0 of a call (§8.1), hands the call
// to the engine and writes the answer.
package web

import (
	"bytes"
	"context"
	"errors"
	"io"
	"log"
	"net"
	"net/http"
	"runtime/debug"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"engine/internal/engine"
	"engine/internal/jsonx"
	"engine/internal/plan"
	"engine/internal/value"
)

// The limits of §1.4.
const (
	maxBody   = 1 << 20
	maxTarget = 8192
	arriveIn  = 10 * time.Second
	finishIn  = 10 * time.Second
	stopIn    = 10 * time.Second
	sendIn    = 2 * time.Minute // for the whole call, so that who does not read his answer lets go
	idleFor   = 2 * time.Minute // how long a connection may wait for its next request
	lingerFor = 5 * time.Second // how long a connection is read after its last answer,
	quietFor  = 500 * time.Millisecond
	drain     = 64 << 20 // and how much
)

const clockHeader = "X-Engine-Now"

// Server serves an engine.
type Server struct {
	Engine    *engine.Engine
	Plan      *plan.Plan
	TestClock bool
	Healthy   func(context.Context) error
	Log       *log.Logger

	large *bodies
}

// Serve answers calls until ctx ends, then finishes those in progress.
func (s *Server) Serve(ctx context.Context, l net.Listener) error {
	srv := &http.Server{
		Handler:           s,
		ReadHeaderTimeout: idleFor, // the front looks after arriveIn
		IdleTimeout:       idleFor,
		WriteTimeout:      sendIn,
		// More than a front lets through, so that the library refuses nothing.
		MaxHeaderBytes:      2 * maxHead,
		MaxHeaderValueCount: maxHead,
		ErrorLog:            s.Log,
		ConnContext: func(ctx context.Context, c net.Conn) context.Context {
			return context.WithValue(ctx, frontKey{}, c)
		},
	}
	in := newFronts(l, maxConns)
	in.log = s.Log
	s.large = newBodies()
	failed := make(chan error, 1)
	go func() { failed <- srv.Serve(in) }()
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	in.stopping.Store(true)
	end, cancel := context.WithTimeout(context.Background(), stopIn)
	defer cancel()
	if err := srv.Shutdown(end); err != nil {
		return srv.Close()
	}
	return nil
}

// frontKey is where the context of a request has its front.
type frontKey struct{}

// ServeHTTP answers one call.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	ctx, cancel := context.WithDeadline(context.WithoutCancel(r.Context()), now.Add(finishIn))
	defer cancel()
	f := r.Context().Value(frontKey{}).(*front)
	f.begins()
	defer f.ends()
	var route *plan.Route
	defer func() {
		p := recover()
		f.works(false)
		switch p {
		case nil:
		case http.ErrAbortHandler:
			panic(p)
		default:
			s.Log.Printf("internal: %v\n%s", p, debug.Stack())
			s.send(w)(s.Engine.Refused(route, "internal", nil))
		}
	}()
	refuse := func(reason string) { s.send(w)(s.Engine.Refused(route, reason, nil)) }
	answer := func(work func() (int, any)) {
		if !f.works(true) {
			panic(http.ErrAbortHandler)
		}
		status, body := work()
		f.works(false)
		s.send(w)(status, body)
	}

	req := &engine.Request{Header: r.Header, Now: value.Time(now.UnixMilli())}
	if reason := s.clock(r.Header, &req.Now); reason != "" {
		refuse(reason)
		return
	}
	if len(r.Header[refuseHeader]) > 0 {
		refuse("bad_request")
		return
	}
	target := r.Header.Get(targetHeader)
	path, query, _ := strings.Cut(target, "?")
	segments, ok := split(path)
	if !ok || len(target) > maxTarget {
		refuse("bad_request")
		return
	}
	if path == "/health" {
		answer(func() (int, any) { return s.health(ctx, r) })
		return
	}
	found, params := match(s.Plan.Routes, segments)
	if found == nil {
		refuse("no_route")
		return
	}
	for _, x := range found {
		if x.Method == r.Method {
			route = x
		}
	}
	if route == nil {
		refuse("no_method")
		return
	}
	req.Route, req.Params = route, params(route)
	leave := func() {}
	if route.View != nil {
		if req.Query, ok = readQuery(query); !ok {
			refuse("bad_request")
			return
		}
	} else {
		var reason string
		if leave, reason = s.readBody(ctx, r.Body, r.ContentLength, req); reason != "" {
			refuse(reason)
			return
		}
		defer leave()
	}
	answer(func() (int, any) {
		defer leave() // before the answer is sent: its reader can be slow
		return s.Engine.Answer(ctx, req)
	})
}

// readBody reads the body of an action into req, or gives the reason of a
// refusal. What goes beyond smallBody is kept only for a caller with a right to
// the route, and only with a place, which leave gives back. If he has none, the
// rest is only counted, and the engine refuses the call in its turn. If he gets
// no place in time he is told `busy`, and the rest was not read.
func (s *Server) readBody(ctx context.Context, from io.Reader, length int64, req *engine.Request) (leave func(), reason string) {
	leave = func() {}
	if length > maxBody {
		return leave, "too_large"
	}
	first, err := io.ReadAll(io.LimitReader(from, smallBody+1))
	if err != nil {
		return leave, unread(err)
	}
	if len(first) <= smallBody {
		req.Body = first
		return leave, ""
	}
	name, public, ok := s.Engine.Caller(ctx, req)
	if ok {
		some := maxOfOne
		if public {
			some = maxOfNone
		}
		if leave, ok = s.large.enter(name, some, placeIn); !ok {
			return leave, "busy"
		}
		defer func() {
			if req.Body == nil {
				leave()
			}
		}()
	}
	body := bytes.NewBuffer(first)
	var to io.Writer = body
	if !ok {
		to = io.Discard
	}
	n, err := io.Copy(to, io.LimitReader(from, maxBody+1-int64(len(first))))
	switch {
	case err != nil:
		return leave, unread(err)
	case int64(len(first))+n > maxBody:
		return leave, "too_large"
	case ok:
		req.Body = body.Bytes()
	default:
		req.Dropped = true
	}
	return leave, ""
}

// unread gives the reason of a refusal for a body with malformed chunks. One
// that did not arrive whole gets no answer.
func unread(err error) string {
	var late net.Error
	if errors.Is(err, io.ErrUnexpectedEOF) || errors.As(err, &late) {
		panic(http.ErrAbortHandler)
	}
	return "bad_request"
}

// clock reads the test clock (§4.4). It gives the reason of a refusal, or "".
func (s *Server) clock(h http.Header, now *value.Time) string {
	sent := h.Values(clockHeader)
	if len(sent) == 0 {
		return ""
	}
	if !s.TestClock {
		return "test_clock_off"
	}
	t, ok := value.ParseTime(sent[0])
	if len(sent) > 1 || !ok {
		return "bad_clock"
	}
	*now = t
	return ""
}

func (s *Server) health(ctx context.Context, r *http.Request) (int, any) {
	if r.Method != http.MethodGet {
		return s.Engine.Refused(nil, "no_method", nil)
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	status, word := http.StatusOK, "ok"
	if err := s.Healthy(ctx); err != nil {
		status, word = http.StatusServiceUnavailable, "down"
	}
	body := jsonx.NewObject()
	body.Set("status", word)
	return status, body
}

func (s *Server) send(w http.ResponseWriter) func(int, any) {
	return func(status int, body any) {
		b := jsonx.Append(nil, body)
		h := w.Header()
		h.Set("Content-Type", "application/json; charset=utf-8")
		h.Set("Content-Length", strconv.Itoa(len(b)))
		w.WriteHeader(status)
		_, _ = w.Write(b) // the client has gone: nobody is left to tell
	}
}

// split cuts a path at each `/` and decodes the segments. The path `/` has none.
func split(path string) ([]string, bool) {
	if !strings.HasPrefix(path, "/") {
		return nil, false
	}
	if path == "/" {
		return nil, true
	}
	segments := strings.Split(path[1:], "/")
	for i, s := range segments {
		var ok bool
		if segments[i], ok = decode(s, false); !ok {
			return nil, false
		}
	}
	return segments, true
}

// decode resolves the percent signs of a text.
func decode(s string, plus bool) (string, bool) {
	b := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		switch {
		case s[i] == '+' && plus:
			b = append(b, ' ')
		case s[i] != '%':
			b = append(b, s[i])
		case i+2 >= len(s):
			return "", false
		default:
			hi, lo := hex(s[i+1]), hex(s[i+2])
			if hi < 0 || lo < 0 {
				return "", false
			}
			b = append(b, byte(hi<<4|lo))
			i += 2
		}
	}
	return string(b), utf8.Valid(b) && bytes.IndexByte(b, 0) < 0
}

func hex(c byte) int {
	switch {
	case c >= '0' && c <= '9':
		return int(c - '0')
	case c >= 'a' && c <= 'f':
		return int(c-'a') + 10
	case c >= 'A' && c <= 'F':
		return int(c-'A') + 10
	}
	return -1
}

// readQuery decodes the names and values of a query.
func readQuery(q string) (map[string][]string, bool) {
	out := map[string][]string{}
	for _, part := range strings.Split(q, "&") {
		if part == "" {
			continue
		}
		name, val, _ := strings.Cut(part, "=")
		n, ok := decode(name, true)
		v, ok2 := decode(val, true)
		if !ok || !ok2 {
			return nil, false
		}
		out[n] = append(out[n], v)
	}
	return out, true
}

// match finds the routes of a path, one for each method: that with a literal in
// the first segment where several differ.
func match(routes []*plan.Route, segments []string) (found []*plan.Route, params func(*plan.Route) map[string]string) {
	best := map[string]*plan.Route{}
	for _, r := range routes {
		if fits(r, segments) && (best[r.Method] == nil || moreLiteral(r, best[r.Method])) {
			best[r.Method] = r
		}
	}
	for _, r := range best {
		found = append(found, r)
	}
	return found, func(r *plan.Route) map[string]string {
		m := map[string]string{}
		for i, s := range r.Segments {
			if s.Param != "" {
				m[s.Param] = segments[i]
			}
		}
		return m
	}
}

func fits(r *plan.Route, segments []string) bool {
	if len(r.Segments) != len(segments) {
		return false
	}
	for i, s := range r.Segments {
		if segments[i] == "" || s.Param == "" && s.Literal != segments[i] {
			return false
		}
	}
	return true
}

func moreLiteral(a, b *plan.Route) bool {
	for i, s := range a.Segments {
		if (s.Param == "") != (b.Segments[i].Param == "") {
			return s.Param == ""
		}
	}
	return false
}
