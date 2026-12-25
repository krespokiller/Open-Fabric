package main

import (
	"bufio"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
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
		{"GET /models HTTP/1.1", h + h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", "Host: a/b\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "none\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A : 1\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + ": 1\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A: \x00\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", " A: 1\r\n" + h, "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "A: 1\r\n 2\r\n", "", "200"},
		{"GET /models HTTP/1.1", h + strings.Repeat("A: 1\r\n", 2000), "", "200"},
		{"GET /models HTTP/1.1", h + "A: " + strings.Repeat("a", 100_000) + "\r\n", "", "400 bad_request, closed"},
		{"GET /models HTTP/1.1", h + "Upgrade: h2c\r\nConnection: Upgrade\r\n", "", "200"},
		{"GET /models HTTP/1.1", h + "Connection: close\r\n", "", "200, closed"},
		{"GET /models HTTP/1.1", h + "!refuse: x\r\n!target: /none\r\n", "", "200"},
		// Lengths.
		{"POST /orders HTTP/1.1", h + "Content-Length: 2\r\n", "{}", "400 bad_input"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 02\r\nContent-Length: 02\r\n", "{}", "400 bad_input"},
		{"POST /orders HTTP/1.1", h + "Content-Length: 2\r\nContent-Length: 3\r\n", "{}", "400 bad_request, closed"},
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
	for _, value := range []string{"X-Engine-Now: \x01\r\n", "X-Engine-Now:\r\n", "X-Engine-Now: " + noon + "\r\nX-ENGINE-NOW: " + noon + "\r\n", "X-Engine-Now: " + noon + "\r\n 1\r\n", "X-Engine-Now: " + strings.Repeat("2", 9000) + "\r\n"} {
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

// TestFlood opens more connections and sends more large bodies than the engine
// takes at a time.
func TestFlood(t *testing.T) {
	s := start(t, bikes)
	const get = "GET /models HTTP/1.1\r\nHost: x\r\n\r\n"
	const head = "POST /orders HTTP/1.1\r\nHost: x\r\nContent-Length: %d\r\n\r\n"
	status := func(c net.Conn, wait time.Duration) int {
		_ = c.SetReadDeadline(time.Now().Add(wait))
		a, err := http.ReadResponse(bufio.NewReader(c), nil)
		if err != nil {
			return 0
		}
		return a.StatusCode
	}

	// 64 large bodies that do not come to an end.
	var slow []net.Conn
	for range 64 {
		c := s.dial()
		_, _ = fmt.Fprintf(c, head+"{", 100_000)
		slow = append(slow, c)
	}
	time.Sleep(300 * time.Millisecond)
	small, large, chunks := s.dial(), s.dial(), s.dial()
	_, _ = fmt.Fprintf(small, head+"{}", 2)
	_, _ = fmt.Fprintf(large, head+"%s", 100_000, strings.Repeat(" ", 100_000))
	_, _ = io.WriteString(chunks, "POST /orders HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n2\r\n{}\r\n0\r\n\r\n")
	if got := status(small, 2*time.Second); got != 400 {
		t.Errorf("a small body: %d", got)
	}
	if a, b := status(large, 7*time.Second), status(chunks, 7*time.Second); a != 503 || b != 503 {
		t.Errorf("large bodies without a place: %d and %d", a, b)
	}
	for _, c := range slow {
		_ = c.Close()
	}
	next := s.dial() // their places are free again
	_, _ = fmt.Fprintf(next, head+"%s", 100_000, strings.Repeat(" ", 100_000))
	if got := status(next, 3*time.Second); got != 400 {
		t.Errorf("a large body afterwards: %d", got)
	}
	for _, c := range []net.Conn{small, large, chunks, next} {
		_ = c.Close()
	}
	http.DefaultClient.CloseIdleConnections() // of the question for /health
	time.Sleep(time.Second)

	open := make([]net.Conn, 1000)
	for i := range open {
		open[i] = s.dial()
	}
	_, _ = io.WriteString(open[999], get)
	if got := status(open[999], 5*time.Second); got != 200 {
		t.Errorf("connection 1000: %d", got)
	}
	more := s.dial()
	_, _ = io.WriteString(more, get)
	_ = more.SetReadDeadline(time.Now().Add(500 * time.Millisecond))
	r := bufio.NewReader(more)
	if _, err := r.Peek(1); !os.IsTimeout(err) {
		t.Errorf("connection 1001 does not wait: %v", err)
	}
	_ = open[0].Close()
	_ = more.SetReadDeadline(time.Now().Add(5 * time.Second))
	if _, err := r.Peek(1); err != nil {
		t.Errorf("connection 1001 after a place was free: %v", err)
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

	// The time runs from the first byte and not from the connection.
	idle := s.dial()
	time.Sleep(10500 * time.Millisecond)
	_, _ = io.WriteString(idle, get)
	if a, err := http.ReadResponse(bufio.NewReader(idle), nil); err != nil || a.StatusCode != 200 {
		t.Errorf("after ten idle seconds: %v", err)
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
