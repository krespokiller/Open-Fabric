package main

import (
	"context"
	"fmt"
	"io"
	"log"
	"net"
	"os"
	"testing"
	"time"

	"engine/internal/engine"
	"engine/internal/pg"
	"engine/internal/plan"
	"engine/internal/sheet"
	"engine/internal/web"
)

// startWithoutGate runs an engine inside the test that lets write calls meet, so
// that only the level SERIALIZABLE and the constraints keep the data right.
func startWithoutGate(t *testing.T, file string) *server {
	t.Helper()
	db := newDatabase(t)
	s, text, faults := sheet.Read(file)
	if faults != nil {
		t.Fatal(faults)
	}
	p, faults := plan.Build(s, nil)
	if faults != nil {
		t.Fatal(faults)
	}
	config, err := pg.Config(db)
	if err != nil {
		t.Fatal(err)
	}
	ctx, stop := context.WithCancel(context.Background())
	pool, err := pg.Open(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	role, err := pg.Prepare(ctx, pool, p, text)
	if err != nil {
		t.Fatal(err)
	}
	quiet := log.New(io.Discard, "", 0)
	if testing.Verbose() {
		quiet = log.New(os.Stderr, "", 0)
	}
	e := engine.New(p, pool, role, adminKey, quiet)
	e.NoGate = true
	port := freePort()
	l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		t.Fatal(err)
	}
	srv := &web.Server{Engine: e, Plan: p, TestClock: true, Healthy: func(context.Context) error { return nil }, Log: quiet}
	ended := make(chan struct{})
	go func() { _ = srv.Serve(ctx, l); close(ended) }()
	t.Cleanup(func() { stop(); <-ended; pool.Close() })
	return &server{t: t, base: fmt.Sprintf("http://127.0.0.1:%d", port), db: db, stderr: &lockedBuffer{}, saved: map[string]any{}, keyHeader: "Authorization", keyPrefix: "Bearer "}
}

func TestRaces(t *testing.T) {
	t.Run("two processes", func(t *testing.T) {
		a := start(t, "testdata/bikes.json")
		b := launch(t, "testdata/bikes.json", a.db)
		b.ready()
		races(t, a, b)
	})
	t.Run("without the gate", func(t *testing.T) {
		s := startWithoutGate(t, "testdata/bikes.json")
		races(t, s, s)
	})
}

func races(t *testing.T, a, b *server) {
	began := time.Now()
	either := func(i int) *server {
		if i%2 == 0 {
			return a
		}
		return b
	}
	var keys, ids []string
	for i := range 8 {
		m := a.must(adminKey, "POST", "/members", fmt.Sprintf(`{"name":"m%d"}`, i))
		keys, ids = append(keys, str(m, "key")), append(ids, str(m, "id"))
	}
	model := str(a.must(adminKey, "POST", "/models", `{"name":"road","level":7}`), "id")
	other := str(a.must(adminKey, "POST", "/models", `{"name":"city","level":100}`), "id")

	// Unique key: one of many equal plates.
	same(t, "bikes", together(10, func(i int) (int, any) {
		return either(i).do(adminKey, "POST", "/bikes", `{"plate":"A"}`)
	}), "map[201:1 409 duplicate:9]")
	same(t, "upserts", together(10, func(i int) (int, any) {
		return either(i).do(adminKey, "PUT", "/names/B", "")
	}), "map[200:10]")

	// Stock: orders of two in opposite order of the models, which could deadlock.
	same(t, "orders", together(12, func(i int) (int, any) {
		lines := fmt.Sprintf(`{"model":%s,"qty":1},{"model":%s,"qty":2}`, model, other)
		if i%3 == 0 {
			lines = fmt.Sprintf(`{"model":%s,"qty":2},{"model":%s,"qty":1}`, other, model)
		}
		return either(i).do("", "POST", "/orders", `{"lines":[`+lines+`]}`)
	}), "map[201:7 409 out_of_stock:5]")
	models := a.must("", "GET", "/models", "")
	if str(models, "0.level") != "86" || str(models, "1.level") != "0" {
		t.Errorf("the levels are %s and %s", str(models, "0.level"), str(models, "1.level"))
	}
	orders := a.must(adminKey, "GET", "/orders", "").([]any)
	for i := range orders {
		if str(orders, fmt.Sprint(i)+".no") != fmt.Sprint(i+1) {
			t.Errorf("order %d has the number %s", i+1, str(orders, fmt.Sprint(i)+".no"))
		}
	}

	// Balance: 10 credits, spent by 3.
	same(t, "spending", together(8, func(i int) (int, any) {
		return either(i).do(keys[0], "POST", "/members/"+ids[0]+"/spend", `{"n":3}`)
	}), "map[200:3 409 below_floor:5]")
	if m := a.must(keys[0], "GET", "/members", ""); str(m, "0.credit") != "1" {
		t.Errorf("the credit is %s", str(m, "0.credit"))
	}

	// Interval with a capacity of 3; two bikes, so the third ride has none.
	rides := together(8, func(i int) (int, any) {
		return either(i).do(keys[i], "POST", "/rides", fmt.Sprintf(`{"model":%s,"from":"2027-03-02T10:00:00Z","to":"2027-03-02T11:00:00Z"}`, model))
	})
	same(t, "rides", rides, "map[201:3 409 no_room:5]")
	bikes := map[string]int{}
	ride, owner := "", ""
	for _, k := range keys {
		list := a.must(k, "GET", "/rides", "").([]any)
		if len(list) == 0 {
			continue
		}
		bikes[str(list, "0.bike")]++
		ride, owner = str(list, "0.id"), k
	}
	same(t, "bikes given out", bikes, "map[A:1 B:1 null:1]")

	// Secret code: of many wrong tries exactly five count.
	same(t, "wrong codes", together(12, func(i int) (int, any) {
		return either(i).do(owner, "POST", "/rides/"+ride+"/unlock", `{"code":"none"}`)
	}), "map[409 code_locked:7 409 wrong_code:5]")

	// Tally limit of 4 with a Waiting list; then places become free.
	spots := make([]string, 8) // by person; empty for who waits
	same(t, "spots", together(8, func(i int) (int, any) {
		status, answer := either(i).do(keys[i], "POST", "/spots", `{"day":"2027-04-01"}`)
		if status == 201 {
			spots[i] = str(answer, "id")
		}
		return status, answer
	}), "map[201:4 202:4]")
	var leavers []int
	for i, id := range spots {
		if id != "" && len(leavers) < 2 {
			leavers = append(leavers, i)
		}
	}
	same(t, "leaving", together(len(leavers), func(i int) (int, any) {
		who := leavers[i]
		return either(i).do(keys[who], "POST", "/spots/"+spots[who]+"/leave", "")
	}), "map[200:2]")
	states := map[string]int{}
	queue := a.must(adminKey, "GET", "/queue", "").([]any)
	for i := range queue {
		states[str(queue, fmt.Sprint(i)+".state")]++
	}
	same(t, "queue", states, "map[given:2 waiting:2]")

	// Repeat key: one runs, the others get its answer.
	answers := map[string]int{}
	list := make([]string, 10)
	same(t, "repeated", together(10, func(i int) (int, any) {
		for {
			status, answer, err := either(i).send(request{now: noon, method: "POST", path: "/orders", headers: map[string]string{"Idempotency-Key": "k"},
				body: fmt.Sprintf(`{"lines":[{"model":%s,"qty":1}]}`, other)})
			if err != nil || status != 503 {
				list[i] = str(answer, "id")
				return status, answer
			}
		}
	}), "map[201:10]")
	for _, id := range list {
		answers[id]++
	}
	if len(answers) != 1 {
		t.Errorf("a repeated call made %d orders", len(answers))
	}
	t.Logf("%.1f s", time.Since(began).Seconds())
}
