package main

import (
	"fmt"
	"strings"
	"sync"
	"testing"

	"engine/internal/jsonx"
)

const noon = "2027-03-01T12:00:00Z"

// do sends a call at noon, again while the engine says that it is busy.
func (s *server) do(as, method, path, body string) (int, any) {
	s.t.Helper()
	return s.doAt(noon, as, method, path, body)
}

func (s *server) doAt(now, as, method, path, body string) (int, any) {
	s.t.Helper()
	for {
		r := request{now: now, as: as, method: method, path: path}
		if body != "" {
			r.body = body
		}
		status, answer, err := s.send(r)
		if err != nil {
			s.t.Error(err)
			return 0, nil
		}
		if status != 503 {
			return status, answer
		}
	}
}

// must sends a call that has to be accepted.
func (s *server) must(as, method, path, body string) any {
	s.t.Helper()
	status, answer := s.do(as, method, path, body)
	if status >= 300 {
		s.t.Fatalf("%s %s: %d %s\n%s", method, path, status, jsonx.Append(nil, answer), s.stderr)
	}
	return answer
}

// want sends a call and compares status and answer.
func (s *server) want(status int, answer, as, method, path, body string) {
	s.t.Helper()
	got, a := s.do(as, method, path, body)
	if text := string(jsonx.Append(nil, a)); got != status || answer != "" && text != answer {
		s.t.Errorf("%s %s %s: %d %s, not %d %s", method, path, body, got, text, status, answer)
	}
}

func at(j any, path string) any {
	for _, p := range strings.Split(path, ".") {
		switch x := j.(type) {
		case *jsonx.Object:
			j, _ = x.Get(p)
		case []any:
			var i int
			_, _ = fmt.Sscan(p, &i)
			if i >= len(x) {
				return nil
			}
			j = x[i]
		default:
			return nil
		}
	}
	return j
}

func str(j any, path string) string {
	v := at(j, path)
	if s, ok := v.(string); ok {
		return s
	}
	return string(jsonx.Append(nil, v))
}

// together sends n calls at once and counts the answers by status and code.
func together(n int, call func(i int) (int, any)) map[string]int {
	var mu sync.Mutex
	var wg sync.WaitGroup
	counts := map[string]int{}
	for i := range n {
		wg.Go(func() {
			status, answer := call(i)
			key := fmt.Sprint(status)
			if status >= 400 {
				key += " " + str(answer, "error")
			}
			mu.Lock()
			counts[key]++
			mu.Unlock()
		})
	}
	wg.Wait()
	return counts
}

func same(t *testing.T, what string, got map[string]int, want string) {
	t.Helper()
	if fmt.Sprint(got) != want {
		t.Errorf("%s: %v, not %s", what, got, want)
	}
}
