// Command engine serves the HTTP API of the business that an order sheet
// describes. See README.md.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"

	"github.com/jackc/pgx/v5/pgxpool"

	"engine/internal/engine"
	"engine/internal/pg"
	"engine/internal/plan"
	"engine/internal/sheet"
	"engine/internal/web"
)

// The exit codes of §1.
const (
	exitSheet    = 2
	exitOther    = 3
	exitDatabase = 4
)

func main() {
	log.SetFlags(0)
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	code, err := run(ctx)
	stop()
	if err != nil {
		log.Print(err)
	}
	os.Exit(code)
}

func run(ctx context.Context) (int, error) {
	path := os.Getenv("ORDER_FILE")
	if path == "" {
		path = "./order.json"
	}
	s, text, faults := sheet.Read(path)
	if faults != nil {
		return exitSheet, printFaults(faults)
	}
	env := readEnv(s)
	p, faults := plan.Build(s, env.faults)
	if faults != nil {
		return exitSheet, printFaults(faults)
	}

	pool, err := pg.Open(ctx, env.database)
	if err != nil {
		return stopped(ctx, exitDatabase), err
	}
	defer pool.Close()
	switchRole, err := pg.Prepare(ctx, pool, p, text)
	if err != nil {
		if errors.Is(err, pg.ErrOther) {
			return exitOther, err
		}
		return stopped(ctx, exitDatabase), err
	}

	l, err := net.Listen("tcp", ":"+strconv.Itoa(env.port))
	if err != nil {
		return 1, err
	}
	logger := log.New(os.Stderr, "", log.LstdFlags|log.LUTC)
	srv := &web.Server{
		Engine:    engine.New(p, pool, switchRole, env.adminKey, logger),
		Plan:      p,
		TestClock: env.testClock,
		Healthy:   func(ctx context.Context) error { _, err := pool.Exec(ctx, "SELECT 1"); return err },
		Log:       logger,
	}
	if err := srv.Serve(ctx, l); err != nil {
		return 1, err
	}
	return 0, nil
}

// stopped gives code 0 if the start was ended by a signal.
func stopped(ctx context.Context, code int) int {
	if ctx.Err() != nil {
		return 0
	}
	return code
}

// printFaults writes a line of JSON for each fault (§6.2).
func printFaults(faults []sheet.Fault) error {
	for _, f := range faults {
		line, err := json.Marshal(f)
		if err != nil {
			return err
		}
		fmt.Fprintln(os.Stderr, string(line))
	}
	return nil
}

// environment is what §1.1 takes from the environment. A variable that is
// missing or malformed becomes a fault.
type environment struct {
	database  *pgxpool.Config
	port      int
	adminKey  string
	testClock bool
	faults    []sheet.Fault
}

func readEnv(s *sheet.Sheet) *environment {
	e := &environment{port: 8080}
	fault := func(at, name, why string) {
		e.faults = append(e.faults, sheet.Fault{Load: "sheet_env", At: at, Why: name + ": " + why})
	}
	var err error
	if e.database, err = pg.Config(os.Getenv("DATABASE_URL")); err != nil {
		fault("", "DATABASE_URL", err.Error())
	}
	if text := os.Getenv("PORT"); text != "" {
		e.port, err = strconv.Atoi(text)
		if err != nil || e.port < 1 || e.port > 65535 || strings.TrimLeft(text, "0123456789") != "" {
			fault("", "PORT", "not a port")
		}
	}
	switch os.Getenv("ENGINE_TEST_CLOCK") {
	case "":
	case "on":
		e.testClock = true
	default:
		fault("", "ENGINE_TEST_CLOCK", "neither `on` nor empty")
	}
	if s.Actor != nil {
		e.adminKey = os.Getenv(s.Actor.AdminKey)
		if n := len(e.adminKey); n < 16 || n > 200 || strings.ContainsFunc(e.adminKey, func(r rune) bool { return r < '!' || r > '~' }) {
			fault("/actor/admin_key", s.Actor.AdminKey, "not 16 to 200 characters from ! to ~")
		}
	}
	return e
}
