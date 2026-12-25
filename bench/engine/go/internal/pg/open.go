package pg

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"engine/internal/plan"
)

// The two ways in which a start can fail (§1.2).
var (
	ErrConnect = errors.New("the database does not answer")
	ErrOther   = errors.New("the schema `engine` belongs to another sheet or program")
)

const (
	madeBy      = "engine/go norm 1"
	startLock   = 0x656e67696e65 // "engine"
	connectTime = 30 * time.Second
	maxConns    = 8
)

// Config reads DATABASE_URL.
func Config(url string) (*pgxpool.Config, error) {
	if !strings.HasPrefix(url, "postgres://") && !strings.HasPrefix(url, "postgresql://") {
		return nil, errors.New("not a postgres:// URL")
	}
	c, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, errors.New("not a legal postgres:// URL") // the error of pgx can show the password
	}
	if !strings.Contains(url, "pool_max_conns=") {
		c.MaxConns = maxConns
	}
	// Nothing that the engine relies on may come from the settings of the server.
	for k, v := range map[string]string{"standard_conforming_strings": "on", "search_path": "pg_catalog", "timezone": "UTC", "client_encoding": "UTF8"} {
		c.ConnConfig.RuntimeParams[k] = v
	}
	return c, nil
}

// Open connects, trying for up to 30 seconds.
func Open(ctx context.Context, c *pgxpool.Config) (*pgxpool.Pool, error) {
	ctx, cancel := context.WithTimeout(ctx, connectTime)
	defer cancel()
	pool, err := pgxpool.NewWithConfig(ctx, c)
	if err != nil {
		return nil, ErrConnect
	}
	for {
		once, stop := context.WithTimeout(ctx, 5*time.Second)
		err := pool.Ping(once)
		stop()
		if err == nil {
			return pool, nil
		}
		select {
		case <-ctx.Done():
			pool.Close()
			return nil, fmt.Errorf("%w: %v", ErrConnect, err)
		case <-time.After(250 * time.Millisecond):
		}
	}
}

// Prepare creates the schema for a plan, or checks that the one that is there
// was made by this program for the same sheet. switchRole says whether the role
// of DATABASE_URL is exempt from row security, so that the engine has to change
// to Reader for what a caller sees.
func Prepare(ctx context.Context, pool *pgxpool.Pool, p *plan.Plan, sheet string) (switchRole bool, err error) {
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock($1)", int64(startLock)); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx, "SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user").Scan(&switchRole); err != nil {
			return err
		}
		var there, ours bool
		if err := tx.QueryRow(ctx, "SELECT to_regnamespace('engine') IS NOT NULL, to_regclass('engine.meta') IS NOT NULL").Scan(&there, &ours); err != nil {
			return err
		}
		if there {
			if err := sameSheet(ctx, tx, ours, sheet); err != nil {
				return err
			}
			return renew(ctx, tx)
		}
		return create(ctx, tx, p, sheet, switchRole)
	})
	return switchRole, err
}

func sameSheet(ctx context.Context, tx pgx.Tx, ours bool, sheet string) error {
	if !ours {
		return ErrOther
	}
	var same bool
	err := tx.QueryRow(ctx, "SELECT made_by = $1 AND sheet = $2 FROM engine.meta", madeBy, sheet).Scan(&same)
	var pgErr *pgconn.PgError
	if errors.Is(err, pgx.ErrNoRows) || errors.As(err, &pgErr) || err == nil && !same {
		return ErrOther
	}
	return err
}

// renew gives a schema that version 1.0 of this engine has made what the internal
// tables have got since. The tables of the business are the same.
func renew(ctx context.Context, tx pgx.Tx) error {
	var has bool
	err := tx.QueryRow(ctx, "SELECT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'engine.wrong_try'::regclass AND attname = 'last')").Scan(&has)
	if err != nil || has { // ALTER TABLE would wait for every open transaction, also with nothing to do
		return err
	}
	_, err = tx.Exec(ctx, "ALTER TABLE engine.wrong_try ADD COLUMN last timestamptz")
	return err
}

func create(ctx context.Context, tx pgx.Tx, p *plan.Plan, sheet string, withRole bool) error {
	run := func(sql string) error {
		// The simple protocol takes several statements in one text.
		if _, err := tx.Conn().PgConn().Exec(ctx, sql).ReadAll(); err != nil {
			return fmt.Errorf("%w in: %s", err, sql)
		}
		return nil
	}
	if err := run("CREATE SCHEMA engine"); err != nil {
		return err
	}
	// The name is fixed: a language tag, whose letters the schema of the norm limits, and nothing else.
	collation := fmt.Sprintf("CREATE COLLATION engine.sorting (provider = icu, locale = %s, deterministic = false)", text(p.Language+"-u-ks-level2"))
	if err := run("SAVEPOINT language; " + collation); err != nil {
		// A server with icu_validation_level = error refuses a language that ICU does not know.
		if err := run("ROLLBACK TO language; CREATE COLLATION engine.sorting (provider = icu, locale = 'und-u-ks-level2', deterministic = false)"); err != nil {
			return err
		}
	}
	for _, sql := range DDL(p) {
		if err := run(sql); err != nil {
			return err
		}
	}
	if withRole {
		// The role belongs to the whole server, so another database can have made it, even at this moment.
		err := run(`DO $$ BEGIN CREATE ROLE ` + Reader + ` NOLOGIN; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;
			GRANT USAGE ON SCHEMA engine TO ` + Reader + `; GRANT SELECT ON ALL TABLES IN SCHEMA engine TO ` + Reader)
		if err != nil {
			return err
		}
		for _, secret := range []string{"actor_key", "answer", "history", "meta"} {
			if err := run("REVOKE ALL ON engine." + secret + " FROM " + Reader); err != nil {
				return err
			}
		}
	}
	_, err := tx.Exec(ctx, "INSERT INTO engine.meta (made_by, sheet) VALUES ($1, $2)", madeBy, sheet)
	return err
}
