package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"engine/internal/jsonx"
)

const bikes = "testdata/bikes.json"

// ends waits for the end of the program and compares its exit code.
func (s *server) ends(code int, within time.Duration) {
	s.t.Helper()
	select {
	case <-s.exited:
		if got := s.cmd.ProcessState.ExitCode(); got != code {
			s.t.Errorf("exit code %d, not %d: %s", got, code, s.stderr)
		}
	case <-time.After(within):
		s.t.Errorf("still running after %s", within)
	}
}

// inDatabase runs a statement on the database of a test.
func inDatabase(t *testing.T, db, sql string) {
	t.Helper()
	c, err := pgx.Connect(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(context.Background())
	if _, err := c.Exec(context.Background(), sql); err != nil {
		t.Fatal(err)
	}
}

func TestRestart(t *testing.T) {
	a := start(t, bikes)
	a.must(adminKey, "POST", "/bikes", `{"plate":"A"}`)
	if code := a.stop(); code != 0 {
		t.Errorf("SIGTERM: exit code %d", code)
	}

	// The same sheet with another order of keys and white space.
	text, err := os.ReadFile(bikes)
	if err != nil {
		t.Fatal(err)
	}
	var j map[string]any
	if err := json.Unmarshal(text, &j); err != nil {
		t.Fatal(err)
	}
	sorted, _ := json.MarshalIndent(j, "", "   ")
	b := launch(t, writeSheet(t, string(sorted)), a.db)
	b.ready()
	b.want(409, "", adminKey, "POST", "/bikes", `{"plate":"A"}`)
	b.want(201, "", adminKey, "POST", "/bikes", `{"plate":"B"}`)
	_ = b.cmd.Process.Signal(syscall.SIGINT)
	b.ends(0, 5*time.Second)

	j["name"] = "another"
	other, _ := json.Marshal(j)
	launch(t, writeSheet(t, string(other)), a.db).ends(3, 10*time.Second)

	c := launch(t, bikes, a.db)
	c.ready()
	c.want(409, "", adminKey, "POST", "/bikes", `{"plate":"B"}`)
}

// TestOldDatabase starts on the tables of version 1.0 of this engine, which had
// one column less.
func TestOldDatabase(t *testing.T) {
	a := start(t, bikes)
	key := str(a.must(adminKey, "POST", "/members", `{"name":"m"}`), "key")
	a.must(adminKey, "POST", "/models", `{"name":"road","level":6}`)
	ride := a.must(key, "POST", "/rides", `{"model":1,"from":"2027-03-02T10:00:00Z","to":"2027-03-02T11:00:00Z"}`)
	unlock := func(s *server, code string) string {
		_, x := s.do(key, "POST", "/rides/1/unlock", `{"code":"`+code+`"}`)
		return str(x, "error")
	}
	for range 5 {
		unlock(a, "x")
	}
	a.stop()
	inDatabase(t, a.db, "ALTER TABLE engine.wrong_try DROP COLUMN last")
	b, c := launch(t, bikes, a.db), launch(t, bikes, a.db)
	b.ready()
	c.ready()
	if got := unlock(b, str(ride, "code")); got != "code_locked" {
		t.Errorf("the lock of before: %s", got)
	}
	b.stop()
	c.stop()

	// The other version of the norm is another sheet.
	text, err := os.ReadFile(bikes)
	if err != nil {
		t.Fatal(err)
	}
	newer := strings.Replace(string(text), `"norm": 1,`, `"norm": "1.1",`, 1)
	launch(t, writeSheet(t, newer), a.db).ends(3, 10*time.Second)
}

func TestForeignSchema(t *testing.T) {
	for _, sql := range []string{"CREATE SCHEMA engine", "CREATE SCHEMA engine; CREATE TABLE engine.sheet (x int)"} {
		db := newDatabase(t)
		inDatabase(t, db, sql)
		launch(t, bikes, db).ends(3, 10*time.Second)
	}
}

// TestTwoStartAtOnce starts two programs on one empty database.
func TestTwoStartAtOnce(t *testing.T) {
	db := newDatabase(t)
	a, b := launch(t, bikes, db), launch(t, bikes, db)
	a.ready()
	b.ready()
	a.must(adminKey, "POST", "/bikes", `{"plate":"A"}`)
	b.want(409, "", adminKey, "POST", "/bikes", `{"plate":"A"}`)
}

func TestEnvironment(t *testing.T) {
	db := newDatabase(t)
	for name, env := range map[string][]string{
		"no key": {"ADMIN_KEY="}, "short key": {"ADMIN_KEY=123456789012345"}, "key with a space": {"ADMIN_KEY=1234567890 1234567890"},
		"clock": {"ENGINE_TEST_CLOCK=1"}, "port": {"PORT=0"}, "sign": {"PORT=+8119"}, "no database": {"DATABASE_URL="}, "bad database": {"DATABASE_URL=mysql://x"},
	} {
		s := launch(t, bikes, db, env...)
		s.ends(2, 10*time.Second)
		for line := range strings.Lines(s.stderr.String()) {
			var f struct{ Load string }
			if json.Unmarshal([]byte(line), &f) != nil || f.Load != "sheet_env" {
				t.Errorf("%s: %s", name, line)
			}
		}
	}
	for code, file := range map[string]string{"sheet_file": "testdata/none.json", "sheet_json": writeSheet(t, `{"norm":1,"norm":1}`), "sheet_shape": writeSheet(t, `{}`)} {
		s := launch(t, file, db)
		s.ends(2, 10*time.Second)
		if !strings.HasPrefix(s.stderr.String(), `{"load":"`+code+`"`) {
			t.Errorf("%s: %s", code, s.stderr)
		}
	}
	// None of them has touched the database.
	inDatabase(t, db, "CREATE SCHEMA engine")
}

func TestNoDatabase(t *testing.T) {
	const nowhere = "postgres://postgres@127.0.0.1:1/x"
	s := launch(t, bikes, nowhere)
	time.Sleep(300 * time.Millisecond)
	if code := s.stop(); code != 0 {
		t.Errorf("a signal while it connects: exit code %d", code)
	}
	if testing.Short() {
		t.Skip("the rest takes 30 seconds")
	}
	began := time.Now()
	launch(t, bikes, nowhere).ends(4, 40*time.Second)
	if d := time.Since(began); d < 25*time.Second {
		t.Errorf("it gave up after %s", d)
	}
}

// TestStopWaits sends the signal while a call waits for a lock.
func TestStopWaits(t *testing.T) {
	s := start(t, bikes)
	ctx := context.Background()
	c, err := pgx.Connect(ctx, s.db)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	tx, err := c.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, "LOCK TABLE engine.gate IN EXCLUSIVE MODE"); err != nil {
		t.Fatal(err)
	}
	done := make(chan int, 1)
	go func() {
		status, _, _ := s.send(request{as: adminKey, method: "POST", path: "/bikes", body: `{"plate":"A"}`})
		done <- status
	}()
	time.Sleep(300 * time.Millisecond)
	_ = s.cmd.Process.Signal(syscall.SIGTERM)
	time.Sleep(300 * time.Millisecond)
	if _, err := net.Dial("tcp", strings.TrimPrefix(s.base, "http://")); err == nil {
		t.Error("it still accepts connections")
	}
	_ = tx.Rollback(ctx)
	if status := <-done; status != 201 {
		t.Errorf("the call in progress got %d", status)
	}
	s.ends(0, 5*time.Second)
}

// TestBusy keeps the lock for longer than a call may last.
func TestBusy(t *testing.T) {
	if testing.Short() {
		t.Skip("takes 10 seconds")
	}
	s := start(t, bikes)
	ctx := context.Background()
	c, err := pgx.Connect(ctx, s.db)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close(ctx)
	if _, err := c.Exec(ctx, "BEGIN; LOCK TABLE engine.gate IN EXCLUSIVE MODE"); err != nil {
		t.Fatal(err)
	}
	began := time.Now()
	status, answer, err := s.send(request{as: adminKey, method: "POST", path: "/bikes", body: `{"plate":"A"}`})
	if d := time.Since(began); err != nil || status != 503 || str(answer, "error") != "busy" || d > 11*time.Second {
		t.Errorf("%d %s %v after %s", status, jsonx.Append(nil, answer), err, d)
	}
	if status, _, _ := s.send(request{method: "GET", path: "/models"}); status != 200 {
		t.Errorf("a View that waits for nobody: %d", status)
	}
	if _, err := c.Exec(ctx, "ROLLBACK"); err != nil {
		t.Fatal(err)
	}
	s.want(201, "", adminKey, "POST", "/bikes", `{"plate":"A"}`)
}

// raw sends bytes as they are and reads one answer.
func (s *server) raw(text string) (int, string) {
	s.t.Helper()
	c, err := net.Dial("tcp", strings.TrimPrefix(s.base, "http://"))
	if err != nil {
		s.t.Fatal(err)
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(5 * time.Second))
	if _, err := io.WriteString(c, text); err != nil {
		s.t.Fatal(err)
	}
	r, err := http.ReadResponse(bufio.NewReader(c), nil)
	if err != nil {
		s.t.Errorf("%.60q: %v", text, err)
		return 0, ""
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(r.Body)
	j, err := jsonx.Parse(b)
	if err != nil || r.Header.Get("Content-Type") != "application/json; charset=utf-8" {
		s.t.Errorf("%.60q: %s %q", text, r.Header.Get("Content-Type"), b)
	}
	return r.StatusCode, str(j, "error")
}

func TestTransport(t *testing.T) {
	s := start(t, bikes)
	for _, c := range []struct {
		text   string
		status int
		code   string
	}{
		{"GET /models HTTP/1.1\r\nHost: x\r\n\r\n", 200, "null"},
		{"GET /models HTTP/1.1\r\n\r\n", 400, "bad_request"},
		{"nonsense\r\n\r\n", 400, "bad_request"},
		{"GET /models HTTP/1.1\r\nHost: x\r\nbad header\r\n\r\n", 400, "bad_request"},
		{"GET /mod%zz HTTP/1.1\r\nHost: x\r\n\r\n", 400, "bad_request"},
		{"GET /mod%ff HTTP/1.1\r\nHost: x\r\n\r\n", 400, "bad_request"},
		{"GET /mod%00 HTTP/1.1\r\nHost: x\r\n\r\n", 400, "bad_request"},
		{"GET /mode%6Cs HTTP/1.1\r\nHost: x\r\n\r\n", 200, "null"},
		{"GET /models/ HTTP/1.1\r\nHost: x\r\n\r\n", 404, "no_route"},
		{"GET //models HTTP/1.1\r\nHost: x\r\n\r\n", 404, "no_route"},
		{"GET /models/../models HTTP/1.1\r\nHost: x\r\n\r\n", 404, "no_route"},
		{"GET /MODELS HTTP/1.1\r\nHost: x\r\n\r\n", 404, "no_route"},
		{"PATCH /models HTTP/1.1\r\nHost: x\r\n\r\n", 405, "no_method"},
		{"POST /health HTTP/1.1\r\nHost: x\r\n\r\n", 405, "no_method"},
		{"GET /models?" + strings.Repeat("a", 8192) + " HTTP/1.1\r\nHost: x\r\n\r\n", 400, "bad_request"},
		{"GET /models HTTP/1.1\r\nHost: x\r\nX-Engine-Now: 2027\r\n\r\n", 400, "bad_clock"},
		{"POST /orders HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n2\r\n{}\r\n0\r\n\r\n", 400, "bad_input"},
	} {
		if status, code := s.raw(c.text); status != c.status || code != c.code {
			t.Errorf("%.60q: %d %s, not %d %s", c.text, status, code, c.status, c.code)
		}
	}

	normal := start(t, bikes, "ENGINE_TEST_CLOCK=")
	if status, a, _ := normal.send(request{now: noon, method: "GET", path: "/models"}); str(a, "error") != "test_clock_off" {
		t.Errorf("the test clock in normal mode: %d %s", status, jsonx.Append(nil, a))
	}
}

// TestHugeBody sends bodies that are too large, many at once, and looks at the
// memory that the program took at most.
func TestHugeBody(t *testing.T) {
	s := start(t, bikes)
	just := `{"plate":"` + strings.Repeat("a", 1<<20-13) + `"}`
	if len(just) != 1<<20-1 {
		t.Fatal(len(just))
	}
	s.want(400, "", adminKey, "POST", "/bikes", just)
	same(t, "huge bodies", together(12, func(int) (int, any) {
		return s.do(adminKey, "POST", "/bikes", strings.Repeat("[", 20<<20))
	}), "map[413 too_large:12]")
	deep := strings.Repeat("[", 1<<20)
	numbers := `{"plate":[` + strings.Repeat("1,", 1<<19-10) + `1]}`
	long := `{"n":1` + strings.Repeat("0", 1<<20-20) + `}`
	exponent := `{"n":1e999999999}`
	member := str(s.must(adminKey, "POST", "/members", `{"name":"m"}`), "key")
	same(t, "odd bodies", together(12, func(i int) (int, any) {
		if i%4 > 1 {
			return s.do(member, "POST", "/members/1/spend", []string{long, exponent}[i%2])
		}
		return s.do(adminKey, "POST", "/bikes", []string{deep, numbers}[i%4])
	}), "map[400 bad_input:9 400 bad_json:3]")
	status, err := os.ReadFile(fmt.Sprintf("/proc/%d/status", s.cmd.Process.Pid))
	if err != nil {
		t.Skip(err)
	}
	for line := range strings.Lines(string(status)) {
		var kB int
		if n, _ := fmt.Sscanf(line, "VmHWM: %d kB", &kB); n == 1 {
			t.Logf("at most %d MB", kB/1024)
			if kB > 400*1024 {
				t.Errorf("the program took %d MB", kB/1024)
			}
		}
	}
}

// TestSlowBody never finishes its body: the connection ends and nothing stays.
func TestSlowBody(t *testing.T) {
	if testing.Short() {
		t.Skip("takes 10 seconds")
	}
	s := start(t, bikes)
	c, err := net.Dial("tcp", strings.TrimPrefix(s.base, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	_, _ = io.WriteString(c, "POST /bikes HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\n\r\n{")
	_ = c.SetReadDeadline(time.Now().Add(15 * time.Second))
	if b, err := io.ReadAll(c); err != nil {
		t.Errorf("%q %v", b, err)
	}
	s.want(200, `[]`, "", "GET", "/models", "")
}
