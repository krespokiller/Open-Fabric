# engine (Go)

One static binary that reads an order sheet and serves the HTTP API of that business, with its data in PostgreSQL 16, as `../norm11/norm.md` says (version 1.1). A sheet of version 1.0 (`"norm": 1`) is answered as before, and a database made by version 1.0 of this engine is taken over: one of its internal tables gets one column more.

## Build and run

```sh
CGO_ENABLED=0 GOMAXPROCS=2 nice -n 19 go build -p 1 -trimpath -ldflags "-s -w" -o engine .

DATABASE_URL=postgres://user@host/db ORDER_FILE=order.json PORT=8080 ADMIN_KEY=… ./engine
```

The variable of the back office key has the name that `actor.admin_key` gives. `ENGINE_TEST_CLOCK=on` lets calls send `X-Engine-Now`. Exit codes: 0 stopped by a signal, 2 sheet or environment refused (one line of JSON for each fault), 3 the schema `engine` belongs to another sheet or program, 4 no database within 30 seconds, 1 the port cannot be opened.

`DATABASE_URL` can name a superuser or an ordinary role that may create schemas (and the trusted extension `btree_gist`, if the sheet has stretches that must not overlap). A superuser is exempt from row security, so then the engine makes the role `go_engine_reader`, without login, and reads under it what a caller names or gets. Roles belong to the whole server, so this one stays when the database is dropped. The pool has 8 connections; `pool_max_conns` in the URL changes that.

## Tests

```sh
./examples.sh                                             # the 40 calls of ../norm11/examples
CGO_ENABLED=0 GOMAXPROCS=2 nice -n 19 go test -p 1 ./...         # all, about 2 minutes
CGO_ENABLED=0 GOMAXPROCS=2 nice -n 19 go test -p 1 -short ./...  # without the four that wait 10 to 30 seconds
nice -n 19 node ../gauge/run.mjs --suite public --port 8110 --engine $PWD/engine
```

`TestRaces` sometimes takes two minutes instead of two seconds. Its second half switches the queue of write calls off; then equal upserts can wait for each other at `COMMIT`, PostgreSQL ends one such pair in a second, and the test sends every `busy` again. With the queue, as the program always runs, write calls cannot meet there.

`TEST_DATABASE_URL` names a PostgreSQL where the tests may create databases (`go_test_…`, `go_unit_…`, dropped at the end); the default is the one of this work place. They use the ports 8101 to 8119. Keep `CGO_ENABLED=0`: with cgo, the Go tool runs `gcc -o /dev/null`, and as root that can replace the device by a file.

| Tests | What they look at |
| --- | --- |
| `harness_test.go` | the examples of the norm, against the program as a black box |
| `eleven_test.go` | version 1.1: each new refusal and limit, shapes for callers who see different things, repeated answers after the rights have changed, items added by many calls at once, the lock with the clock of the call, the largest answer |
| `process_test.go` | restart on existing data, also on the tables of version 1.0, foreign schema, exit codes, signals, malformed HTTP, huge and slow bodies, `busy` |
| `access_test.go` | data and keys of others, repeat keys of others, SQL in the texts of calls and of the sheet, order of texts |
| `race_test.go` | calls that meet: with two processes, and with the queue of write calls switched off |
| `internal/plan/load_test.go`, `load11_test.go` | about 200 sheets that must be refused, each with its code, among them old sheets with parts of 1.1; 700 sheets broken at random that must not stop the program |
| `transport_test.go`, `internal/web/front_test.go` | step 0 with raw sockets: about 100 requests that the HTTP library would refuse, answer or change, each also with a wrong, a right and a forbidden test clock; pipelines, slow clients, floods of connections and of large bodies; 20 000 heads broken at random; a panic where the library reads in the background |
| `internal/engine/narrow_test.go` | 700 random filters: PostgreSQL against the evaluator in Go |
| `internal/{value,jsonx,expr}` | arithmetic, calendar and clock changes, JSON, grammar |

## Map

A sheet goes from the left to the right once, at the start; a call goes through the last two.

`sheet` → `plan` → `pg` (tables) → `web` → `engine`

| Package | Does |
| --- | --- |
| `main.go` | environment, start, exit codes |
| `internal/sheet` | reads the file, checks it against the embedded `norm.schema.json`, gives Go types |
| `internal/expr` | the grammar of expressions |
| `internal/plan` | resolves names and types and gives all other load errors. The result, `Plan`, has no names left to look up: a call never meets a fault of the sheet |
| `internal/value` | the types of the norm: exact numbers (`big.Rat`), days, instants, durations, time zones |
| `internal/jsonx` | strict JSON that keeps numbers as text and the order of keys |
| `internal/pg` | connection, tables with their constraints, row security, filters in SQL |
| `internal/engine` | one call from beginning to end |
| `internal/web` | HTTP: `front.go` reads the heads of requests, `places.go` shares out connections and large bodies, `web.go` does step 0, limits and routes |

In `internal/engine`: `engine.go` (transaction, retries, timed moves first), `act.go` (steps 1 to 15 of an action), `view.go` (Views), `store.go` (what every write of a record does), `eval.go` and `calc.go` (expressions, calculations, rates), `items.go` (lists of values, items made by the engine), `answer.go` and `related.go` (answers), `keep.go` (intervals, units, stock), `money.go` (balances, receivables), and one file for each other mechanism.

## Seven decisions

**One evaluator.** Expressions are worked out in Go only. `pg.Narrow` turns a filter into SQL that lets through at least the right rows, and says whether it is exact; if it is not, the engine applies the whole filter again. So SQL makes things fast and never decides what an expression means.

**Checked twice.** The engine checks each rule in the order of the norm, to give the right refusal. The tables say the same with constraints (unique, exclusion, foreign keys, checks, row security), for calls that meet and for faults of the engine.

**One queue for writes.** A write call locks `engine.gate` before its first read and waits for nothing else after, so write calls cannot deadlock with each other. Views never wait for it. The level is SERIALIZABLE, and the results are right without the queue too (`race_test.go`): the queue only avoids running calls again. The price: writes of one business go one at a time.

**An answer is built level by level.** `build` takes a shape and all records that stand in its place, not one record. So a `$records` asks PostgreSQL for all its parents at once (`related.go`): two queries for a level, or one, whatever the number of rows, and references and lists of a level are read in the same way. If filter, reach and order can be said in SQL, PostgreSQL also takes the first `max` of each parent; otherwise the engine reads all candidates and chooses. Two levels with 10 000 records took 0.03 to 0.11 seconds here (`TestManyRecords`, with 100 × 99, 5 000 × 1 and 1 × 9 999 records).

**The library never judges a request.** `net/http` refuses some requests before a handler runs, in its own order and words. `front.go` stands between the socket and the library, reads each head whole, and gives the library a plain one that says what was found; the handler then refuses in the order of the norm. Bodies, answers, open connections and the end of the program are still the work of the library. A connection with a chunked body or a malformed request is closed after its answer, so that the front and the library cannot disagree about where the next request begins.

**Places** (`places.go`). At most 1 000 connections are open. When they are, a new one gets the place of the one for which the engine has waited longest: for a head, for the rest of a body, or for the client to take his answer. One whose request is whole and not answered yet is never closed for another, nor one whose wait began less than half a second ago; then the new one waits. The first 16 KB of a body need no place. For more, the engine first looks who calls: a caller with a right to the route gets one of 64 places, at most 8 of them for one key and 32 for all without a key; who gets none in 5 seconds is told `busy`. From any other caller the rest is counted and not kept, and then he is refused in the order of the norm.

**Names and values.** A name of the sheet reaches SQL only through `quote`, a text of the sheet only through `text`, a value of a call only as a parameter.

## Dependencies

| Module | Reason |
| --- | --- |
| `github.com/jackc/pgx/v5` | the PostgreSQL driver |
| `pgpassfile`, `pgservicefile`, `puddle`, `golang.org/x/sync`, `golang.org/x/text` | needed by pgx |

Everything else is the standard library. The time zones are inside the binary (`time/tzdata`).

## Not done

- Nothing of the norm is left out on purpose. Where the norm can be read in two ways, `doubts.md` has the reading.
- The limits of "Places" keep the service from who opens or sends too much, not from who asks too much: there is no limit on calls for each address. Callers without a key share 32 places for large bodies, so one of them can take these from the others where an action is open to `public`. An engine open to the internet needs a proxy in front, also for TLS.
- Speed was measured only for `$records`. A sort by a live field or through a reference, `latest_per`, and filters that SQL cannot say exactly read all candidate rows into memory, also under a `$records` with `max`. A live field, a rule of Visibility or a `where` that reads a Tally, a Balance or an account costs a query for each row.
- Answers of repeat keys whose `keep` has passed, and old lines of the history, are never deleted.
