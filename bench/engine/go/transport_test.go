package main

import (
	"bufio"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func (s *server) dial() net.Conn {
	s.t.Helper()
	c, err := net.Dial("tcp", strings.TrimPrefix(s.base, "http://"))
	if err != nil {
		s.t.Fatal(err)
	}
	s.t.Cleanup(func() { _ = c.Close() })
	_ = c.SetDeadline(time.Now().Add(15 * time.Second))
	return c
}

// answers sends some bytes and reads the answers until the connection ends or
// has nothing more to say. Each is its status and code; `closed` is the end.
func (s *server) answers(text string, methods ...string) string {
	s.t.Helper()
	c := s.dial()
	go func() { _, _ = io.WriteString(c, text) }()
	var out []string
	r := bufio.NewReader(c)
	for i := 0; ; i++ {
		wait := 12 * time.Second
		if i > 0 {
			wait = 300 * time.Millisecond
		}
		_ = c.SetReadDeadline(time.Now().Add(wait))
		if _, err := r.Peek(1); err != nil {
			if !os.IsTimeout(err) {
				out = append(out, "closed")
			}
			return strings.Join(out, ", ")
		}
		method := "GET"
		if i < len(methods) {
			method = methods[i]
		}
		a, err := http.ReadResponse(r, &http.Request{Method: method})
		if err != nil {
			s.t.Errorf("%.80q: %v", text, err)
			return ""
		}
		b, _ := io.ReadAll(a.Body)
		word := fmt.Sprint(a.StatusCode)
		if a.StatusCode >= 200 && a.Header.Get("Content-Type") != "application/json; charset=utf-8" {
			s.t.Errorf("%.80q: %d %v %q", text, a.StatusCode, a.Header, b)
		}
		if i := strings.Index(string(b), `"error":"`); i >= 0 {
			code, _, _ := strings.Cut(string(b)[i+9:], `"`)
			word += " " + code
		}
		out = append(out, word)
	}
}

// TestStepZero sends what the HTTP library would refuse, answer or change by
// itself. Each case goes out four times: as it is, with a wrong test clock, with
// a right one, and with a right one to an engine in normal mode.
func TestStepZero(t *testing.T) {
	s := start(t, bikes)
	normal := start(t, bikes, "ENGINE_TEST_CLOCK=")
	const h = "Host: x\r\n"
	many := strings.Repeat("9", 40)
	var all sync.WaitGroup
	free := make(chan bool, 16) // so many cases at a time
	for _, c := range []struct{ line, headers, body, want string }{
		// The line of the request.
		{"GET /models HTTP/1.1", h, "", "200"},
		{"nonsense", h, "", "400 bad_request, closed"},
		{"\r\n\n\r\nGET /models HTTP/1.1", h, "", "200"},
		{"\rGET /models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"\r\n\r\rGET /models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /models", h, "", "400 bad_request, closed"},
		{"GET  /models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1 ", h, "", "400 bad_request, closed"},
		{"GET /mo dels HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /mo\x01dels HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /mo\x7fdels HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /models http/1.1", h, "", "400 bad_request, closed"},
		{"GET /models HTTP/2.0", h, "", "400 bad_request, closed"},
		{"GET /models HTTP/0.9", h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.10", h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.2", h, "", "200"},
		{"PRI * HTTP/2.0", "", "", "400 bad_request, closed"},
		// Methods.
		{"G(T /models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"HEAD /models HTTP/1.1", h, "", "405"},
		{"OPTIONS /models HTTP/1.1", h, "", "405 no_method"},
		{"TRACE /models HTTP/1.1", h, "", "405 no_method"},
		{"get /models HTTP/1.1", h, "", "405 no_method"},
		{"BREW /models HTTP/1.1", h, "", "405 no_method"},
		{"CONNECT /models HTTP/1.1", h, "", "405 no_method, closed"},
		{"HEAD /none HTTP/1.1", h, "", "404"},
		{"HEAD /health HTTP/1.1", h, "", "405"},
		{"OPTIONS /health HTTP/1.1", h, "", "405 no_method"},
		// Targets.
		{"OPTIONS * HTTP/1.1", h, "", "400 bad_request"},
		{"GET * HTTP/1.1", h, "", "400 bad_request"},
		{"GET models HTTP/1.1", h, "", "400 bad_request"},
		{"CONNECT x:80 HTTP/1.1", h, "", "400 bad_request, closed"},
		{"CONNECT %%% HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET /mod%zz HTTP/1.1", h, "", "400 bad_request"},
		{"GET /mod%f HTTP/1.1", h, "", "400 bad_request"},
		{"GET /mod\xff HTTP/1.1", h, "", "400 bad_request"},
		{"GET http://x/models HTTP/1.1", h, "", "200"},
		{"GET HTTP://x:80/models?a=1 HTTP/1.1", h, "", "200"},
		{"GET http://x HTTP/1.1", h, "", "404 no_route"},
		{"GET http:///models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET http://a b/models HTTP/1.1", h, "", "400 bad_request, closed"},
		{"GET ftp://x/models HTTP/1.1", h, "", "400 bad_request"},
		{"GET http://x/health HTTP/1.1", h, "", "200"},
		{"GET //models HTTP/1.1", h, "", "404 no_route"},
		{"GET /./models HTTP/1.1", h, "", "404 no_route"},
		{"GET /x/../models HTTP/1.1", h, "", "404 no_route"},
		{"GET /models# HTTP/1.1", h, "", "404 no_route"},
		{"GET /models; HTTP/1.1", h, "", "404 no_route"},
		{"GET /" + strings.Repeat("a", 8191) + " HTTP/1.1", h, "", "404 no_route"},
		{"GET /" + strings.Repeat("a", 8192) + " HTTP/1.1", h, "", "400 bad_request"},
		{"GET /" + strings.Repeat("a", 100_000) + " HTTP/1.1", h, "", "400 bad_request"},
		// Headers.
		{"GET /models HTTP/1.1", "", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.0", "", "", "200, closed"},
		{"GET /models HTTP/1.0", "Connection: keep-alive\r\n", "", "200"},
		{"POST /orders HTTP/1.0", "Connection: keep-alive\r\nContent-Length: 1048577\r\n", "", "413 too_large, closed"},
		{"GET /models HTTP/1.1", h + h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", "Host: a/b\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "none\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A : 1\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + ": 1\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A: \x00\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", " A: 1\r\n" + h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A: 1\r\n 2\r\n", "", "200"},
		{"GET /models HTTP/1.1", h + strings.Repeat("A: 1\r\n", 2000), "", "200"},
		{"GET /models HTTP/1.1", h + strings.Repeat("A: 1\r\n", 2046), "", "200"},
		{"GET /models HTTP/1.1", h + strings.Repeat("A: 1\r\n", 2048), "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + strings.Repeat("a:\n", 21_000), "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A: " + strings.Repeat("a", 100_000) + "\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "Upgrade: h2c\r\nConnection: Upgrade\r\n", "", "200"},
		{"GET /models HTTP/1.1", h + "Connection: close\r\n", "", "200, closed"},
		{"GET /models HTTP/1.1", h + "!refuse: x\r\n!target: /none\r\n", "", "200"},
		// Lengths.
		{"POST /orders HTTP/1.1", h + "Content-Length: 2\r\n", "{}", "400 bad_input"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 02\r\nContent-Length: 02\r\n", "{}", "400 bad_input"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 2\r\nContent-Length: 3\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 2\r\nContent-Length: 02\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: -2\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: +2\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length:\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 2, 2\r\n", "{}", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 1048577\r\n", "", "413 too_large, closed"},
		{"POST /orders HTTP/1.1", h + "Content-Length: " + many + "\r\n", "{}", "413 too_large, closed"},
		{"POST /none HTTP/1.1", h + "Content-Length: " + many + "\r\n", "{}", "404 no_route, closed"},
		{"PATCH /orders HTTP/1.1", h + "Content-Length: " + many + "\r\n", "{}", "405 no_method, closed"},
		{"GET /models HTTP/1.1", h + "Content-Length: " + many + "\r\n", "{}", "200, closed"},
		{"GET /models HTTP/1.1", h + "Content-Length: 3\r\n", "{}}", "200"},
		// Transfer encodings.
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\n", "2;x=1\r\n{}\r\n0\r\nA: 1\r\n\r\n", "400 bad_input, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\nContent-Length: 7\r\n", "2\r\n{}\r\n0\r\n\r\n", "400 bad_input, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\nTrailer: Content-Length\r\n", "2\r\n{}\r\n0\r\n\r\n", "400 bad_input, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\n", "zz\r\n{}\r\n0\r\n\r\n", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\n", "2\r\n{}}\r\n0\r\n\r\n", "400 bad_request, closed"},
		{"POST /none HTTP/1.1", h + "Transfer-Encoding: chunked\r\n", "zz\r\n{}\r\n0\r\n\r\n", "404 no_route, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\n", "100001\r\n" + strings.Repeat(" ", 0x100001) + "\r\n0\r\n\r\n", "413 too_large, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: gzip, chunked\r\n", "", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: identity\r\n", "", "400 bad_request, closed"},
		{"POST /orders HTTP/1.1", h + "Transfer-Encoding: chunked\r\nTransfer-Encoding: chunked\r\n", "", "400 bad_request, closed"},
		{"POST /orders HTTP/1.0", "Transfer-Encoding: chunked\r\n", "2\r\n{}\r\n0\r\n\r\n", "400 bad_request, closed"},
		// Expect.
		{"POST /orders HTTP/1.1", h + "Expect: 100-continue\r\nContent-Length: 2\r\n", "{}", "100, 400 bad_input"},
		{"POST /orders HTTP/1.0", "Expect: 100-continue\r\nContent-Length: 2\r\n", "{}", "400 bad_input, closed"},
		{"POST /orders HTTP/1.1", h + "Expect: 100-continue\r\nContent-Length: 2000000\r\n", "", "413 too_large, closed"},
		{"POST /orders HTTP/1.1", h + "Expect: a cake\r\nContent-Length: 2\r\n", "{}", "400 bad_input"},
		{"GET /models HTTP/1.1", h + "Expect: a cake\r\n", "", "200"},
	} {
		method, _, _ := strings.Cut(c.line, " ")
		closed := ""
		if strings.HasSuffix(c.want, ", closed") {
			closed = ", closed"
		}
		clocked := func(s *server, value, want string) {
			free <- true
			defer func() { <-free }()
			text := c.line + "\r\n" + c.headers + value + "\r\n" + c.body
			if want == "" {
				want = c.want
			} else if method == "HEAD" {
				want = "400"
			} else if strings.Contains(c.headers, "Expect: 100-continue") && strings.HasPrefix(c.want, "100, ") {
				want += ", closed" // the body was not asked for
			} else {
				want += closed
			}
			if got := s.answers(text, method); got != want {
				t.Errorf("%.70q %.70q %.30q: %s, not %s", c.line, c.headers, value, got, want)
			}
		}
		all.Go(func() { clocked(s, "", "") })
		all.Go(func() { clocked(s, "X-Engine-Now: "+noon+"\r\n", "") })
		all.Go(func() { clocked(s, "x-engine-now: 2027\r\n", "400 bad_clock") })
		all.Go(func() { clocked(normal, "X-Engine-Now: "+noon+"\r\n", "400 test_clock_off") })
	}
	all.Wait()
	for _, value := range []string{"X-Engine-Now: \x01\r\n", "X-Engine-Now:\r\n", "X-Engine-Now: " + noon + "\r\nX-ENGINE-NOW: " + noon + "\r\n", "X-Engine-Now: " + noon + "\r\n 1\r\n", "X-Engine-Now: " + strings.Repeat("2", 9000) + "\r\n", strings.Repeat("X-Engine-Now:\n", 9000), strings.Repeat("a:\n", 21_000) + "X-Engine-Now: 1\r\n"} {
		if got := s.answers("GET /%zz HTTP/1.1\r\n" + h + value + "\r\n"); !strings.HasPrefix(got, "400 bad_clock") {
			t.Errorf("%.60q: %s", value, got)
		}
	}
}

// TestConnections keeps, shares and cuts connections.
func TestConnections(t *testing.T) {
	s := start(t, bikes)
	const get = "GET /models HTTP/1.1\r\nHost: x\r\n\r\n"
	const post = "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\n{}"
	for _, c := range []struct{ text, want string }{
		{get + post + "\r\n\r\n" + get, "200, 400 bad_input, 200"},
		{strings.Repeat(post, 40), strings.TrimSuffix(strings.Repeat("400 bad_input, ", 40), ", ")},
		// What stands after a request that ends the connection is not one more.
		{"GET /%zz HTTP/1.1\r\nHost: x\r\nContent-Length: x\r\n\r\n" + get, "400 bad_request, closed"},
		{"POST /orders HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n" + get, "400 bad_input, closed"},
		// A request inside a body stays a body.
		{fmt.Sprintf("POST /none HTTP/1.1\r\nHost: x\r\nContent-Length: %d\r\n\r\n%s%s", len(get), get, post), "404 no_route, 400 bad_input"},
	} {
		if got := s.answers(c.text); got != c.want {
			t.Errorf("%.80q: %s, not %s", c.text, got, c.want)
		}
	}

	// A malformed request that arrives while the one before is answered.
	c := s.dial()
	_, _ = io.WriteString(c, get)
	_, _ = io.WriteString(c, "BAD\r\n\r\n")
	if b, _ := io.ReadAll(c); !strings.HasPrefix(string(b), "HTTP/1.1 200 ") || !strings.Contains(string(b), "HTTP/1.1 400 ") {
		t.Errorf("%q", b)
	}

	// A client that sends a head and leaves gets nothing.
	c = s.dial()
	_, _ = io.WriteString(c, "GET /models HTTP/1.1\r\nHost: x\r\n")
	_ = c.(*net.TCPConn).CloseWrite()
	if b, err := io.ReadAll(c); len(b) > 0 || err != nil {
		t.Errorf("half a head: %q %v", b, err)
	}
}

// status reads one answer and gives its status, or 0 if none comes.
func status(c net.Conn, wait time.Duration) int {
	_ = c.SetReadDeadline(time.Now().Add(wait))
	a, err := http.ReadResponse(bufio.NewReader(c), nil)
	if err != nil {
		return 0
	}
	_ = a.Body.Close()
	return a.StatusCode
}

// hold keeps all write calls waiting, until freed is called.
func (s *server) hold() (freed func()) {
	s.t.Helper()
	ctx := context.Background()
	c, err := pgx.Connect(ctx, s.db)
	if err != nil {
		s.t.Fatal(err)
	}
	if _, err := c.Exec(ctx, "BEGIN; LOCK TABLE engine.gate IN EXCLUSIVE MODE"); err != nil {
		s.t.Fatal(err)
	}
	return func() { _ = c.Close(ctx) }
}

// say opens a connection and sends some bytes.
func (s *server) say(text string, a ...any) net.Conn {
	c := s.dial()
	_, _ = fmt.Fprintf(c, text, a...)
	return c
}

// isOpen says whether the engine has left a connection open, on which it has
// nothing to say.
func isOpen(c net.Conn) bool {
	_ = c.SetReadDeadline(time.Now().Add(time.Millisecond))
	_, err := c.Read(make([]byte, 1))
	return os.IsTimeout(err)
}

// TestLargeBodies sends more large bodies than the engine takes at a time.
func TestLargeBodies(t *testing.T) {
	s := start(t, bikes)
	blank := strings.Repeat(" ", 20_000)
	line := func(path, key string) string {
		if key != "" {
			key = "Authorization: Bearer " + key + "\r\n"
		}
		return "POST " + path + " HTTP/1.1\r\nHost: x\r\n" + key
	}
	chunked := func(path, key, body string) net.Conn {
		return s.say("%sTransfer-Encoding: chunked\r\n\r\n%s", line(path, key), body)
	}
	small := func(path, key string) net.Conn { return chunked(path, key, "2\r\n{}\r\n0\r\n\r\n") }
	large := func(path, key string) net.Conn {
		return s.say("%sContent-Length: 20000\r\n\r\n%s", line(path, key), blank)
	}
	begun := func(path, key string) net.Conn { return chunked(path, key, "100000\r\n"+blank) } // it does not end
	want := func(what string, c net.Conn, wait time.Duration, code int) {
		t.Helper()
		if got := status(c, wait); got != code {
			t.Errorf("%s: %d, not %d", what, got, code)
		}
		_ = c.Close()
	}
	key := func(name string) string {
		return str(s.must(adminKey, "POST", "/members", `{"name":"`+name+`"}`), "key")
	}
	one, two := key("One"), key("Two")

	var slow []net.Conn
	hold := func(n int, open func() net.Conn) {
		for range n {
			slow = append(slow, open())
		}
		time.Sleep(500 * time.Millisecond)
	}
	letGo := func() {
		for _, c := range slow {
			_ = c.Close()
		}
		slow = nil
		time.Sleep(300 * time.Millisecond)
	}

	// Without a byte, with a wrong key, without a key, with a key that may not:
	// none of these takes a place.
	hold(70, func() net.Conn { return chunked("/orders", one, "") })
	hold(70, func() net.Conn { return begun("/orders", "wrong") })
	hold(70, func() net.Conn { return begun("/bikes", "") })
	hold(70, func() net.Conn { return begun("/bikes", one) })
	want("a small chunked body", small("/orders", one), 2*time.Second, 400)
	want("a large body", large("/orders", one), 2*time.Second, 400)
	want("a large body without a key", large("/orders", ""), 2*time.Second, 400)
	want("a large body with a wrong key", large("/orders", "wrong"), 2*time.Second, 401)
	want("a large body with a key that may not", large("/bikes", one), 2*time.Second, 403)
	letGo()

	// One caller has eight places, and fills only those.
	hold(20, func() net.Conn { return begun("/orders", one) })
	others := []net.Conn{large("/orders", two), large("/orders", adminKey), large("/orders", ""), small("/orders", one)}
	mine := large("/orders", one)
	for _, c := range others {
		want("beside a caller with 20 bodies", c, 2*time.Second, 400)
	}
	want("a body more of the caller with 20", mine, 7*time.Second, 503)
	letGo()

	// So do all without a key together.
	hold(40, func() net.Conn { return begun("/orders", "") })
	mine = large("/orders", "")
	want("a large body with a key", large("/orders", one), 2*time.Second, 400)
	want("a large body without a key", mine, 7*time.Second, 503)
	letGo()
	want("a large body afterwards", large("/orders", ""), 2*time.Second, 400)

	// The order of §8.1 is the same without a place: first the size, then the key.
	want("over the limit without a right", chunked("/bikes", "wrong", "100001\r\n"+strings.Repeat(" ", 0x100001)+"\r\n0\r\n\r\n"), 3*time.Second, 413)
	want("malformed without a right", chunked("/bikes", "wrong", "8000\r\n"+strings.Repeat(" ", 0x8000)+"zz"), 3*time.Second, 400)
}

// TestFlood opens more connections than the engine holds. A new one gets the
// place of the one that has waited longest for its client.
func TestFlood(t *testing.T) {
	s := start(t, bikes)
	const get = "GET /models HTTP/1.1\r\nHost: x\r\n\r\n"
	http.DefaultClient.CloseIdleConnections() // of the question for /health
	time.Sleep(100 * time.Millisecond)

	// While a transaction holds the queue of write calls, one is worked on.
	freed := s.hold()
	defer freed()
	busy := s.say("POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\n{}")
	texts := map[string]string{
		"silent": "", "one byte": "G", "half a head": "GET /models HTTP/1.1\r\nHost: x\r\n",
		"half a body":        "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: 9\r\n\r\n{",
		"a body not read":    "GET /none HTTP/1.1\r\nHost: x\r\nContent-Length: 9\r\n\r\n{",
		"half a large body":  "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: 90000\r\n\r\n" + strings.Repeat(" ", 20_000),
		"half a second head": get + "GET /models",
	}
	odd := map[string]net.Conn{}
	for name, text := range texts {
		odd[name] = s.say("%s", text)
	}
	_ = status(odd["half a second head"], time.Second)
	time.Sleep(200 * time.Millisecond)
	silent := make([]net.Conn, 1000-1-len(odd))
	for i := range silent {
		silent[i] = s.dial()
	}
	time.Sleep(time.Second)
	for name, c := range odd {
		if !isOpen(c) {
			t.Errorf("%s: closed although there is a place", name)
		}
	}
	for i := range odd {
		if got := status(s.say(get), 2*time.Second); got != 200 {
			t.Errorf("%s: a new connection gets %d", i, got)
		}
	}
	for name, c := range odd {
		if isOpen(c) {
			t.Errorf("%s: still open", name)
		}
	}
	if !isOpen(silent[len(silent)-1]) || !isOpen(busy) {
		t.Error("closed too early")
	}
	// Many more, all at once.
	more := make([]net.Conn, 1500)
	for i := range more {
		more[i] = s.dial()
	}
	last := s.say(get)
	if got := status(last, 5*time.Second); got != 200 {
		t.Errorf("after 1500 more: %d", got)
	}
	freed()
	if got := status(busy, 5*time.Second); got != 400 && got != 503 {
		t.Errorf("the call that was worked on: %d", got)
	}
	// The program ends with all places taken.
	if code := s.stop(); code != 0 {
		t.Errorf("exit code %d", code)
	}
}

// TestArrival looks at the ten seconds in which a request has to arrive.
func TestArrival(t *testing.T) {
	if testing.Short() {
		t.Skip("takes 12 seconds")
	}
	s := start(t, bikes)
	const get = "GET /models HTTP/1.1\r\nHost: x\r\n\r\n"
	ends := func(c net.Conn) func() (time.Duration, string) {
		began, done := time.Now(), make(chan string, 1)
		var took time.Duration
		go func() { b, _ := io.ReadAll(c); took = time.Since(began); done <- string(b) }()
		return func() (time.Duration, string) { b := <-done; return took, b }
	}
	cut := map[string]func() (time.Duration, string){}
	for name, text := range map[string]string{"one byte": "G", "half a head": "GET /models HTTP/1.1\r\n", "half a body": "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: 9\r\n\r\n{", "half a chunk": "POST /orders HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n9\r\n{"} {
		first := s.dial()
		_, _ = io.WriteString(first, text)
		cut[name] = ends(first)
	}
	later := s.dial()
	_, _ = io.WriteString(later, get+"G")
	cut["after another"] = ends(later)
	drip := s.dial()
	go func() {
		for i := range 40 {
			if _, err := io.WriteString(drip, get[i%20:i%20+1]); err != nil {
				return
			}
			time.Sleep(400 * time.Millisecond)
		}
	}()
	cut["drop by drop"] = ends(drip)

	// A request that is there, but had to wait for the call before it.
	freed := s.hold()
	defer freed()
	const post = "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: %d\r\n%s\r\n%s"
	behind := ends(s.say(post+post, 2, "", "{}", 1<<20, "Connection: close\r\n", strings.Repeat(" ", 1<<20)))

	// The time runs from the first byte and not from the connection.
	idle := s.dial()
	time.Sleep(10500 * time.Millisecond)
	_, _ = io.WriteString(idle, get)
	if a, err := http.ReadResponse(bufio.NewReader(idle), nil); err != nil || a.StatusCode != 200 {
		t.Errorf("after ten idle seconds: %v", err)
	}
	freed()
	if _, text := behind(); !strings.HasPrefix(text, "HTTP/1.1 503") || !strings.Contains(text, "HTTP/1.1 400") {
		t.Errorf("a request behind a slow one: %q", text)
	}
	for name, end := range cut {
		took, text := end()
		if took < 9500*time.Millisecond || took > 11500*time.Millisecond {
			t.Errorf("%s: closed after %v", name, took)
		}
		if want := name == "after another"; strings.HasPrefix(text, "HTTP/1.1 200") != want || !want && text != "" {
			t.Errorf("%s: %q", name, text)
		}
	}
}
