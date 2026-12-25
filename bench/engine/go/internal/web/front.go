package web

import (
	"bytes"
	"errors"
	"net"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"time"
)

// The HTTP library of Go judges the head of a request before its handler is
// called: it refuses some requests by itself, in plain text and before anybody
// has looked at the test clock, answers `OPTIONS *` and unknown values of Expect,
// and takes a few headers away. The norm has one order for all requests (§8.1).
//
// So a front stands between the network and the library. It reads each head whole
// and gives the library one that it cannot refuse: the method, the path `/`, the
// headers that are left, and two of its own, which no client can send because
// they are taken out here. What is wrong with the head is said in one of them,
// and the handler refuses it when its turn comes. The library still does the
// rest: bodies, answers, connections that stay open, the end of the program.
//
// A front never has to find the end of a chunked body: such a connection is
// closed after the answer, and so is one with a request that was malformed. So
// the two can never disagree about where the next request begins.
type front struct {
	net.Conn
	all *fronts
	turn

	in      []byte // has arrived and was not given to the library
	scanned int    // how much of it cannot be the end of a head
	out     []byte // a head for the library
	body    int64  // how much of the body is still to come
	open    bool   // no other head comes: all that arrives is given as it is

	mu      sync.Mutex
	asked   time.Time // the read deadline of the library
	arrives time.Time // when the first byte of a request came that is not here yet
	early   bool      // its head came while the request before was worked on
}

// The headers of a front. The sheet cannot name such a header either.
const (
	targetHeader = "!target"
	refuseHeader = "!refuse"
)

const (
	maxHead    = 64 << 10  // of the headers together
	maxLines   = 2048      // of the headers
	maxArrival = 128 << 10 // of the whole head; what comes later is not looked at
)

// Read gives the library the next bytes. The library also calls it in a goroutine
// of its own, to see whether the client has gone. Nobody recovers there: a panic
// would end the program, so it ends only the connection.
func (f *front) Read(p []byte) (n int, err error) {
	defer func() {
		if x := recover(); x != nil {
			f.all.log.Printf("internal: %v\n%s", x, debug.Stack())
			_ = f.Conn.Close()
			n, err = 0, net.ErrClosed
		}
	}()
	return f.read(p)
}

func (f *front) read(p []byte) (int, error) {
	if len(p) == 0 {
		return 0, nil
	}
	if len(f.out) == 0 && f.body == 0 && !f.open {
		if err := f.readHead(); err != nil {
			return 0, err
		}
	}
	if len(f.out) > 0 {
		n := copy(p, f.out)
		f.out = f.out[n:]
		return n, nil
	}
	if !f.open && int64(len(p)) > f.body {
		p = p[:f.body]
	}
	var n int
	var err error
	if len(f.in) > 0 {
		n = copy(p, f.in)
		f.in = f.in[n:]
	} else {
		n, err = f.Conn.Read(p)
	}
	if !f.open {
		if f.body -= int64(n); f.body == 0 {
			f.arriving(false)
		}
	}
	return n, err
}

// readHead waits for a whole head. The library can interrupt it, when an answer
// is ready and it stops looking whether the client has gone; then it goes on
// with what is there.
func (f *front) readHead() error {
	for {
		if f.scanned == 0 { // empty lines before a request
			for bytes.HasPrefix(f.in, []byte("\n")) || bytes.HasPrefix(f.in, []byte("\r\n")) {
				f.in = f.in[bytes.IndexByte(f.in, '\n')+1:]
			}
		}
		f.arriving(len(f.in) > 0)
		end := -1
		if !bytes.Equal(f.in, []byte("\r")) { // perhaps one more of them
			end = f.endOfHead()
		}
		if end >= 0 || len(f.in) >= maxArrival {
			whole := end >= 0
			if !whole {
				end = len(f.in)
			}
			h := judge(string(f.in[:end]), whole)
			f.in, f.scanned = bytes.Clone(f.in[end:]), 0
			f.out, f.body, f.open = h.text, h.body, h.last
			if f.body == 0 && !f.open {
				f.arriving(false)
			}
			return f.comes()
		}
		if cap(f.in)-len(f.in) < 1024 {
			f.in = append(make([]byte, 0, 2*len(f.in)+4096), f.in...)
		}
		n, err := f.Conn.Read(f.in[len(f.in):cap(f.in)])
		f.in = f.in[:len(f.in)+n]
		if n == 0 && err != nil {
			return err
		}
	}
}

// endOfHead looks for the first empty line and gives the place after it, or -1.
func (f *front) endOfHead() int {
	for i := f.scanned; ; {
		j := bytes.IndexByte(f.in[i:], '\n')
		if j < 0 {
			f.scanned = len(f.in)
			return -1
		}
		i += j + 1
		switch rest := f.in[i:]; {
		case bytes.HasPrefix(rest, []byte("\n")):
			return i + 1
		case bytes.HasPrefix(rest, []byte("\r\n")):
			return i + 2
		case len(rest) == 0 || len(rest) == 1 && rest[0] == '\r':
			f.scanned = i - 1 // one byte more has to come
			return -1
		}
	}
}

// comes says that a head is whole. From here on the connection is not closed for
// another one, until a handler has the request.
func (f *front) comes() error {
	var early bool
	if !f.all.turn(f, func(t *turn) { t.ready, early = true, t.serving }) {
		return net.ErrClosed
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	f.early = early
	return nil
}

// begins says that a handler has the request, and ends that it has let go. If
// the head came while the call before was worked on, the body has waited for the
// engine: the time for it to arrive begins now.
func (f *front) begins() {
	f.all.turn(f, func(t *turn) { t.ready, t.serving = false, true })
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.early && !f.arrives.IsZero() {
		f.arrives = time.Now()
		_ = f.setDeadline()
	}
	f.early = false
}

func (f *front) ends() {
	f.all.turn(f, func(t *turn) { t.serving, t.working = false, false })
}

// works says whether the engine works on a request, of which it needs nothing
// more. It gives false if the connection was closed before for another one.
func (f *front) works(on bool) bool {
	return f.all.turn(f, func(t *turn) { t.working = on })
}

// Write can last until the client takes what was written before.
func (f *front) Write(p []byte) (int, error) {
	if !f.all.turn(f, func(t *turn) { t.writing = true }) {
		return 0, net.ErrClosed
	}
	defer f.all.turn(f, func(t *turn) { t.writing = false })
	return f.Conn.Write(p)
}

// arriving starts or stops the time in which a request has to arrive (§1.4). It
// begins with its first byte, not with the connection.
func (f *front) arriving(on bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch {
	case on == !f.arrives.IsZero():
		return
	case on:
		f.arrives = time.Now()
	default:
		f.arrives = time.Time{}
	}
	_ = f.setDeadline() // a connection that is broken fails at the next read
}

func (f *front) SetReadDeadline(t time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.asked = t
	return f.setDeadline()
}

func (f *front) setDeadline() error {
	t := f.asked
	if !f.arrives.IsZero() {
		if end := f.arrives.Add(arriveIn); t.IsZero() || end.Before(t) {
			t = end
		}
	}
	return f.Conn.SetReadDeadline(t)
}

// CloseWrite says to the client that nothing more comes. The library asks for it
// too, where it closes with a part of the body unread.
func (f *front) CloseWrite() error {
	if c, ok := f.Conn.(interface{ CloseWrite() error }); ok {
		return c.CloseWrite()
	}
	return errors.ErrUnsupported
}

// Close ends the connection. If the client may still be sending, it first ends
// only the direction to the client and reads on for a moment: a connection that
// is closed with something unread takes the answer away from the client.
func (f *front) Close() error {
	defer f.all.leave(f)
	if !f.all.stopping.Load() && (f.open || f.body > 0 || len(f.in) > 0) && f.CloseWrite() == nil {
		buf := make([]byte, 16<<10)
		end := time.Now().Add(lingerFor)
		for n := 0; n < drain && time.Now().Before(end); {
			_ = f.Conn.SetReadDeadline(time.Now().Add(quietFor))
			k, err := f.Conn.Read(buf)
			if err != nil {
				break
			}
			n += k
		}
	}
	return f.Conn.Close()
}

// head is what a front gives the library for the head of a request.
type head struct {
	text []byte
	body int64 // its Content-Length
	last bool  // the connection ends after it
}

// judge reads the head of a request, strictly where two programs could read it
// in two ways. whole is false if its end did not come within the limit.
func judge(text string, whole bool) head {
	lines := strings.Split(text, "\n")
	for i, l := range lines {
		lines[i] = strings.TrimSuffix(l, "\r")
	}
	method, rest, _ := strings.Cut(lines[0], " ")
	target, version, _ := strings.Cut(rest, " ")
	good := whole && len(text)-len(target) <= maxHead && isToken(method) && target != "" && isText(target, false) &&
		len(version) == 8 && strings.HasPrefix(version, "HTTP/1.") && version[7] >= '0' && version[7] <= '9'
	old := version == "HTTP/1.0"
	if target = originForm(target); target == "" {
		good = false
	}

	clock := strings.ToLower(clockHeader)
	var hosts, lengths, encodings, clocks, connections, others []string
	if len(lines) > maxLines+3 { // with the first and two empty ones
		good = false
	}
	for _, l := range unfold(lines[1:]) {
		name, val, colon := strings.Cut(l, ":")
		if !colon || !isToken(name) {
			good = false
			continue
		}
		val = strings.Trim(val, " \t")
		legal := isText(val, true)
		good = good && legal
		switch strings.ToLower(name) {
		case "host":
			hosts = append(hosts, val)
		case "content-length":
			lengths = append(lengths, val)
		case "transfer-encoding":
			encodings = append(encodings, val)
		case clock:
			if !legal || len(val) > 100 {
				val = "?" // no time either
			}
			if len(clocks) < 2 { // two are as wrong as many
				clocks = append(clocks, clockHeader+": "+val)
			}
		case "expect":
			// The norm knows no refusal for an expectation: others are not heard.
			if strings.EqualFold(val, "100-continue") {
				others = append(others, "Expect: 100-continue")
			}
		case "connection":
			connections = append(connections, "Connection: "+val)
		case "trailer", targetHeader, refuseHeader:
		default:
			if good { // else nobody asks for it
				others = append(others, name+": "+val)
			}
		}
	}
	if len(hosts) > 1 || len(hosts) == 0 && !old || len(hosts) == 1 && !isHost(hosts[0]) {
		good = false
	}
	length, ok := contentLength(lengths)
	chunked := len(encodings) > 0
	if !ok || chunked && (old || len(encodings) > 1 || !strings.EqualFold(encodings[0], "chunked")) {
		good = false
	}

	h := head{last: true}
	if !good {
		h.text = write("GET / HTTP/1.1", append(clocks, refuseHeader+": bad_request", "Connection: close"))
		return h
	}
	all := append(append(others, clocks...), targetHeader+": "+target[:min(len(target), maxTarget+1)])
	switch {
	case chunked:
		all = append(all, "Transfer-Encoding: chunked", "Connection: close")
	case length > maxBody: // it is refused without being read
		all = append(all, "Content-Length: "+strconv.FormatInt(length, 10), "Connection: close")
	default:
		h.body, h.last = length, false
		all = append(all, connections...) // otherwise the client has no say in it
		if lengths != nil {
			all = append(all, "Content-Length: "+strconv.FormatInt(length, 10))
		}
	}
	line := method + " / HTTP/1.1"
	if old {
		line = method + " / HTTP/1.0"
	}
	h.text = write(line, all)
	return h
}

func write(line string, headers []string) []byte {
	var b bytes.Buffer
	b.WriteString(line + "\r\nHost: engine\r\n")
	for _, h := range headers {
		b.WriteString(h + "\r\n")
	}
	b.WriteString("\r\n")
	return b.Bytes()
}

// unfold puts a line that begins with white space at the end of the one before,
// as old programs wrote long headers. The first cannot be one: it stays, and has
// no legal name.
func unfold(lines []string) []string {
	var out []string
	folded := func(i int) bool {
		return i < len(lines) && lines[i] != "" && (lines[i][0] == ' ' || lines[i][0] == '\t')
	}
	for i := 0; i < len(lines); i++ {
		if lines[i] == "" {
			continue // the end of the head
		}
		if !folded(i + 1) {
			out = append(out, lines[i])
			continue
		}
		var long strings.Builder
		long.WriteString(lines[i])
		for ; folded(i + 1); i++ {
			long.WriteString(" " + strings.Trim(lines[i+1], " \t"))
		}
		out = append(out, long.String())
	}
	return out
}

// originForm gives the path and the query of a target. A client can also send
// the whole address, as to a proxy. It is empty if that is malformed.
func originForm(target string) string {
	for _, scheme := range []string{"http://", "https://"} {
		if len(target) < len(scheme) || !strings.EqualFold(target[:len(scheme)], scheme) {
			continue
		}
		rest := target[len(scheme):]
		end := strings.IndexAny(rest, "/?")
		if end < 0 {
			end = len(rest)
		}
		if !isHost(rest[:end]) || end == 0 {
			return ""
		}
		if rest = rest[end:]; !strings.HasPrefix(rest, "/") {
			rest = "/" + rest
		}
		return rest
	}
	return target
}

// contentLength reads the values of Content-Length: digits, always the same ones.
// A length that no computer could send is still a length.
func contentLength(all []string) (int64, bool) {
	if len(all) == 0 {
		return 0, true
	}
	for _, text := range all {
		if text == "" || strings.Trim(text, "0123456789") != "" || text != all[0] {
			return 0, false
		}
	}
	n, err := strconv.ParseInt(all[0], 10, 64)
	if err != nil {
		n = 1 << 62
	}
	return min(n, 1<<62), true
}

// isToken is the rule of HTTP for methods and names of headers.
func isToken(s string) bool {
	for i := range len(s) {
		if !isAlnum(s[i]) && strings.IndexByte("!#$%&'*+-.^_`|~", s[i]) < 0 {
			return false
		}
	}
	return s != ""
}

// isText says whether a text has no control characters, and no white space if
// blanks is false.
func isText(s string, blanks bool) bool {
	for i := range len(s) {
		c := s[i]
		if (c <= ' ' || c == 0x7f) && !(blanks && (c == ' ' || c == '\t')) {
			return false
		}
	}
	return true
}

// isHost says whether a text can be the name of a host with its port. It can be
// empty.
func isHost(s string) bool {
	for i := range len(s) {
		if !isAlnum(s[i]) && strings.IndexByte("-._~%!$&'()*+,;=:[]", s[i]) < 0 {
			return false
		}
	}
	return true
}

func isAlnum(c byte) bool {
	return c >= '0' && c <= '9' || c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z'
}
