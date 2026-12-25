package web

import (
	"bufio"
	"bytes"
	"io"
	"log"
	"math/rand/v2"
	"net"
	"net/http"
	"strings"
	"testing"
	"time"
)

// pieces is a connection whose bytes arrive in pieces of random length.
type pieces struct {
	net.Conn
	rest []byte
	rnd  *rand.Rand
}

func (p *pieces) Read(b []byte) (int, error) {
	if len(p.rest) == 0 {
		return 0, io.EOF
	}
	n := copy(b, p.rest[:min(len(p.rest), 1+p.rnd.IntN(40))])
	p.rest = p.rest[n:]
	return n, nil
}

func (p *pieces) SetReadDeadline(time.Time) error { return nil }

func through(text string, rnd *rand.Rand) string {
	out, _ := io.ReadAll(&front{Conn: &pieces{rest: []byte(text), rnd: rnd}, all: newFronts(nil, 1)})
	return string(out)
}

// TestFrontPieces gives a front the same requests cut in many ways.
func TestFrontPieces(t *testing.T) {
	const three = "\r\n\nPOST /a%20b?x HTTP/1.1\r\nHost: h\r\nContent-Length: 11\r\n\r\nGET / \r\n\r\nxGET http://h:1?q HTTP/1.0\nA: 1\n  2\n\nPUT /é HTTP/1.7\r\nhost:h\r\nTransfer-Encoding: Chunked\r\n\r\n1\r\nz\r\n0\r\n\r\nGET /not/looked/at"
	const want = "POST / HTTP/1.1\r\nHost: engine\r\n!target: /a%20b?x\r\nContent-Length: 11\r\n\r\nGET / \r\n\r\nx" +
		"GET / HTTP/1.0\r\nHost: engine\r\nA: 1 2\r\n!target: /?q\r\n\r\n" +
		"PUT / HTTP/1.1\r\nHost: engine\r\n!target: /é\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n1\r\nz\r\n0\r\n\r\nGET /not/looked/at"
	rnd := rand.New(rand.NewPCG(1, 1))
	for range 300 {
		if got := through(three, rnd); got != want {
			t.Fatalf("got  %q\nwant %q", got, want)
		}
	}
}

// TestFrontHeads breaks heads at random. The library must take whatever a front
// gives it: then no answer comes from anybody but the handler.
func TestFrontHeads(t *testing.T) {
	rnd := rand.New(rand.NewPCG(1, 2))
	words := []string{"GET", "POST", " ", " ", "/", "/a", "*", "http://", "h", ":", ":", "?", "%zz", "HTTP/1.1", "HTTP/1.0", "HTTP/2.0", "\r\n", "\r\n", "\r\n", "\n", "\r", "\t", "\x00", "\xff", "é", "Host", "Host: h\r\n", "Host: h\r\n", "Content-Length",
		"0", "7", "99999999999999999999", "-1", "+1", ",", "Transfer-Encoding", "chunked", "gzip", "Expect: 1\r\n", "Trailer: Host\r\n", "Connection: Upgrade, HTTP2-Settings\r\n", "Upgrade: h2c\r\n", "X-Engine-Now: \x01\r\n", "!target: /x\r\n", "!refuse: no\r\n", "PRI * HTTP/2.0\r\n", strings.Repeat("a", 5000), strings.Repeat("B: c\r\n", 700)}
	good := 0
	for range 20000 {
		text := []string{"", "GET /a HTTP/1.1\r\nHost: h\r\n", "POST / HTTP/1.1\r\n"}[rnd.IntN(3)]
		for range rnd.IntN(12) {
			text += words[rnd.IntN(len(words))]
		}
		h := judge(text, true)
		r, err := http.ReadRequest(bufio.NewReader(bytes.NewReader(h.text)))
		if err != nil {
			t.Fatalf("%q became %q: %v", text, h.text, err)
		}
		if len(r.Header[targetHeader])+len(r.Header[refuseHeader]) != 1 || r.Host != "engine" || r.URL.Path != "/" {
			t.Fatalf("%q became %q", text, h.text)
		}
		if len(r.Header[targetHeader]) == 1 {
			good++
			if !h.last && r.ContentLength != h.body {
				t.Fatalf("%q: the library reads %d, the front %d", text, r.ContentLength, h.body)
			}
		}
	}
	t.Logf("%d of 20000 heads are right", good)
}

// faulty is a connection that panics when it is read for the second time.
type faulty struct {
	net.Conn
	reads int
}

func (c *faulty) Read(b []byte) (int, error) {
	if c.reads++; c.reads == 2 {
		panic("a fault")
	}
	return c.Conn.Read(b)
}

type faultyListener struct{ net.Listener }

func (l faultyListener) Accept() (net.Conn, error) {
	c, err := l.Listener.Accept()
	if err != nil {
		return nil, err
	}
	return &faulty{Conn: c}, nil
}

// TestPanicInBackground panics where the library reads in a goroutine of its own
// while a handler works. If the panic went through, this test would end.
func TestPanicInBackground(t *testing.T) {
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	gone := make(chan bool, 1)
	srv := &http.Server{Handler: http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
			gone <- true
		case <-time.After(5 * time.Second):
			gone <- false
		}
	})}
	in := newFronts(faultyListener{l}, 1)
	var said bytes.Buffer
	in.log = log.New(&said, "", 0)
	go func() { _ = srv.Serve(in) }()
	defer srv.Close()
	for range 2 { // the first gives its place back
		c, err := net.Dial("tcp", l.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		_, _ = io.WriteString(c, "GET / HTTP/1.1\r\nHost: h\r\n\r\n")
		if !<-gone {
			t.Error("the handler was not told")
		}
		if b, _ := io.ReadAll(c); len(b) > 0 {
			t.Errorf("%q", b)
		}
	}
	if n := strings.Count(said.String(), "internal: a fault\n"); n != 2 {
		t.Errorf("%d faults in the log", n)
	}
}
