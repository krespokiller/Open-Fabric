package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"engine/internal/jsonx"
)

// The tests of this package run the program as a black box: its own process, its
// own database, calls over HTTP. TEST_DATABASE_URL names a PostgreSQL on which
// they may create databases with the prefix go_test_.

const adminKey = "the-key-of-the-back-office"

var (
	binary   string
	portMu   sync.Mutex
	nextPort = 8101
)

func serverURL() string {
	if u := os.Getenv("TEST_DATABASE_URL"); u != "" {
		return u
	}
	return "postgres://postgres@127.0.0.1:55433/postgres"
}

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "engine")
	if err != nil {
		panic(err)
	}
	binary = filepath.Join(dir, "engine")
	build := exec.Command("go", "build", "-p", "1", "-o", binary, ".")
	build.Env = append(os.Environ(), "CGO_ENABLED=0") // the binary that is shipped, and no C compiler run as root
	if out, err := build.CombinedOutput(); err != nil {
		panic(string(out))
	}
	code := m.Run()
	_ = os.RemoveAll(dir)
	os.Exit(code)
}

// server is a running engine.
type server struct {
	t      *testing.T
	base   string
	db     string // the URL of its database
	cmd    *exec.Cmd
	stderr *lockedBuffer
	exited chan struct{}
	saved  map[string]any

	keyHeader, keyPrefix string
}

type lockedBuffer struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (l *lockedBuffer) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.Write(p)
}

func (l *lockedBuffer) String() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.String()
}

// newDatabase makes an empty database that goes away with the test.
func newDatabase(t *testing.T) string {
	t.Helper()
	ctx := context.Background()
	c, err := pgx.Connect(ctx, serverURL())
	if err != nil {
		t.Skipf("no PostgreSQL for the tests: %v", err)
	}
	name := fmt.Sprintf("go_test_%d_%d", os.Getpid(), time.Now().UnixNano())
	if _, err := c.Exec(ctx, "CREATE DATABASE "+name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := c.Exec(ctx, "DROP DATABASE "+name+" WITH (FORCE)"); err != nil {
			t.Error(err)
		}
		_ = c.Close(ctx)
	})
	u := serverURL()
	return u[:strings.LastIndex(u, "/")+1] + name
}

func freePort() int {
	portMu.Lock()
	defer portMu.Unlock()
	p := nextPort
	if nextPort++; nextPort > 8119 {
		nextPort = 8101
	}
	return p
}

// launch starts the program and does not wait for it.
func launch(t *testing.T, sheetFile, db string, env ...string) *server {
	t.Helper()
	port := freePort()
	s := &server{t: t, base: fmt.Sprintf("http://127.0.0.1:%d", port), db: db, stderr: &lockedBuffer{}, exited: make(chan struct{}), saved: map[string]any{}, keyHeader: "Authorization", keyPrefix: "Bearer "}
	s.cmd = exec.Command(binary)
	s.cmd.Env = append([]string{"DATABASE_URL=" + db, fmt.Sprintf("PORT=%d", port), "ORDER_FILE=" + sheetFile, "ENGINE_TEST_CLOCK=on", "ADMIN_KEY=" + adminKey}, env...)
	s.cmd.Stderr = s.stderr
	if err := s.cmd.Start(); err != nil {
		t.Fatal(err)
	}
	go func() { _ = s.cmd.Wait(); close(s.exited) }()
	t.Cleanup(func() { s.stop() })
	return s
}

func (s *server) stop() int {
	_ = s.cmd.Process.Signal(syscall.SIGTERM)
	select {
	case <-s.exited:
	case <-time.After(12 * time.Second):
		_ = s.cmd.Process.Kill()
		<-s.exited
	}
	return s.cmd.ProcessState.ExitCode()
}

// start runs the program with a sheet until it answers.
func start(t *testing.T, sheetFile string, env ...string) *server {
	t.Helper()
	s := launch(t, sheetFile, newDatabase(t), env...)
	s.ready()
	return s
}

func (s *server) ready() {
	s.t.Helper()
	for end := time.Now().Add(20 * time.Second); time.Now().Before(end); time.Sleep(20 * time.Millisecond) {
		select {
		case <-s.exited:
			s.t.Fatalf("the engine has stopped with code %d: %s", s.cmd.ProcessState.ExitCode(), s.stderr)
		default:
		}
		if r, err := http.Get(s.base + "/health"); err == nil {
			_ = r.Body.Close()
			return
		}
	}
	s.t.Fatal("the engine does not answer")
}

// writeSheet keeps the text of a sheet in a file for a test.
func writeSheet(t *testing.T, text string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "order.json")
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}

// request is one HTTP call.
type request struct {
	now, as, method, path string
	headers               map[string]string
	body                  any // a string is sent as it is
}

func (s *server) send(r request) (int, any, error) {
	var body io.Reader
	switch b := r.body.(type) {
	case nil:
	case string:
		body = strings.NewReader(b)
	default:
		body = bytes.NewReader(jsonx.Append(nil, b))
	}
	q, err := http.NewRequest(r.method, s.base+r.path, body)
	if err != nil {
		return 0, nil, err
	}
	if r.now != "" {
		q.Header.Set("X-Engine-Now", r.now)
	}
	if r.as != "" {
		q.Header.Set(s.keyHeader, s.keyPrefix+r.as)
	}
	for k, v := range r.headers {
		q.Header.Set(k, v)
	}
	a, err := http.DefaultClient.Do(q)
	if err != nil {
		return 0, nil, err
	}
	defer a.Body.Close()
	data, err := io.ReadAll(a.Body)
	if err != nil {
		return 0, nil, err
	}
	if ct := a.Header.Get("Content-Type"); ct != "application/json; charset=utf-8" {
		return 0, nil, fmt.Errorf("Content-Type %q", ct)
	}
	j, err := jsonx.Parse(data)
	return a.StatusCode, j, err
}

// TestExamples sends the calls of ../norm11/examples and compares every answer.
func TestExamples(t *testing.T) {
	files, _ := filepath.Glob("../norm11/examples/*.calls.json")
	if len(files) == 0 {
		t.Skip("the examples of the norm are not here")
	}
	for _, file := range files {
		name := strings.TrimSuffix(filepath.Base(file), ".calls.json")
		t.Run(name, func(t *testing.T) { runCalls(t, strings.TrimSuffix(file, ".calls.json")+".sheet.json", file) })
	}
}

func runCalls(t *testing.T, sheetFile, callsFile string) {
	data, err := os.ReadFile(callsFile)
	if err != nil {
		t.Fatal(err)
	}
	var list struct {
		AdminKey string `json:"admin_key"`
		Calls    []struct {
			Now, As, Method, Path string
			Headers               map[string]string
			Status                int
			Body, Answer          json.RawMessage
		}
	}
	if err := json.Unmarshal(data, &list); err != nil {
		t.Fatal(err)
	}
	var sheet struct {
		Actor struct {
			AdminKey string  `json:"admin_key"`
			Header   string  `json:"header"`
			Prefix   *string `json:"prefix"`
		}
	}
	data, _ = os.ReadFile(sheetFile)
	_ = json.Unmarshal(data, &sheet)
	s := start(t, sheetFile, sheet.Actor.AdminKey+"="+list.AdminKey)
	if sheet.Actor.Header != "" {
		s.keyHeader = sheet.Actor.Header
	}
	if sheet.Actor.Prefix != nil {
		s.keyPrefix = *sheet.Actor.Prefix
	}
	for i, c := range list.Calls {
		r := request{now: c.Now, method: c.Method, path: s.fill(c.Path).(string), headers: c.Headers}
		switch c.As {
		case "":
		case "admin":
			r.as = list.AdminKey
		default:
			r.as, _ = s.saved[c.As].(string)
		}
		if c.Body != nil {
			body, _ := jsonx.Parse(c.Body)
			r.body = s.fillAll(body)
		}
		status, got, err := s.send(r)
		if err != nil {
			t.Fatalf("call %d: %v", i+1, err)
		}
		want, _ := jsonx.Parse(c.Answer)
		if status != c.Status || !s.same(want, got) {
			t.Errorf("call %d, %s %s:\n got %d %s\nwant %d %s\n%s", i+1, c.Method, c.Path, status, jsonx.Append(nil, got), c.Status, c.Answer, s.stderr)
		}
	}
	t.Logf("%d calls", len(list.Calls))
}

// fill puts the saved values into a text. A text that is only one name takes the
// value with its type.
func (s *server) fill(text string) any {
	for name, v := range s.saved {
		mark := "<" + name + ">"
		if text == mark {
			return v
		}
		plain, isText := v.(string)
		if !isText {
			plain = string(jsonx.Append(nil, v))
		}
		text = strings.ReplaceAll(text, mark, plain)
	}
	return text
}

func (s *server) fillAll(j any) any {
	switch j := j.(type) {
	case string:
		return s.fill(j)
	case []any:
		for i := range j {
			j[i] = s.fillAll(j[i])
		}
	case *jsonx.Object:
		for _, k := range j.Keys {
			v, _ := j.Get(k)
			j.Set(k, s.fillAll(v))
		}
	}
	return j
}

func (s *server) same(want, got any) bool {
	switch w := want.(type) {
	case *jsonx.Object:
		if name, ok := w.Get("$save"); ok {
			s.saved[name.(string)] = got
			return true
		}
		if name, ok := w.Get("$is"); ok {
			return jsonx.Canonical(s.saved[name.(string)]) == jsonx.Canonical(got)
		}
		g, ok := got.(*jsonx.Object)
		if !ok || len(g.Keys) != len(w.Keys) {
			return false
		}
		for _, k := range w.Keys {
			a, _ := w.Get(k)
			if b, there := g.Get(k); !there || !s.same(a, b) {
				return false
			}
		}
		return true
	case []any:
		g, ok := got.([]any)
		if !ok || len(g) != len(w) {
			return false
		}
		for i := range w {
			if !s.same(w[i], g[i]) {
				return false
			}
		}
		return true
	}
	return jsonx.Canonical(want) == jsonx.Canonical(got)
}
