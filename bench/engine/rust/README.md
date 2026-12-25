# engine

One program that runs the server of a small business from its order sheet, as `norm/` says. It knows nothing of any business: everything that is particular comes from the sheet.

## Build and run

Rust 1.85 or later, PostgreSQL 16 with ICU.

```sh
cargo build --release
DATABASE_URL=postgres://user@host/db ORDER_FILE=order.json OFFICE_KEY=… target/release/engine
```

The environment is that of §1.1 of the norm. One variable is added: `ENGINE_POOL`, how many calls work at once and so how many connections are open (default 10, plus one for `/health`).

| Exit code | Meaning |
| --- | --- |
| 0 | stopped by SIGTERM or SIGINT |
| 1 | the port is taken, or the system refuses something |
| 2 | a fault in the sheet or the environment, one JSON line for each on standard error |
| 3 | the database belongs to another sheet or another program |
| 4 | no connection in 30 seconds, or the schema could not be made |

The user of the database must own it or be able to create the schema `engine`. If this user is exempt from row security (a superuser, for example), it must also be able to create the role `engine_visitor_rs`, under which the queries of callers run.

## Tests

```sh
cargo test                        # needs a PostgreSQL and psql
node scripts/examples.mjs         # the calls of norm/examples, with the release build
```

`TEST_DATABASE_URL` (default `postgres://postgres@127.0.0.1:55433/postgres`) names a server on which the tests can make and drop databases, `TEST_PORT` (8131, and the one after it) the ports of `tests/process.rs`; `PG_ADMIN` and `ENGINE_PORT` do the same for the script.

- in each module: numbers, time, JSON, schema, expressions, routes;
- `src/load_tests.rs`: one small sound sheet, and each fault made in it;
- `src/call_tests.rs`: whole calls against PostgreSQL, several of them with many callers at once;
- `tests/process.rs`: the program itself, its exit codes, signals, a second start, limits of a request.

## How a call goes

1. `http` reads the request, `route` finds the Action or View. Everything after that runs on one thread, with one connection and plain code from top to bottom.
2. `call` opens a SERIALIZABLE transaction. If a move of the clock is due, it ends the transaction, makes these moves in the order of their instants, each in its own transaction, and begins again.
3. `call::steps` goes through the steps of §8.1. What is written goes through `effect`, which is STORE of §8.2.
4. A refusal undoes what was written, by a savepoint, but the transaction is still committed: only so does PostgreSQL confirm that what the refusal was based on was true at one moment.
5. If PostgreSQL reports that another call was faster, the call runs again from the start, now alone (`engine.gate` is locked), so that the second try gets through.

What PostgreSQL guarantees by itself: types, limits and lengths (`CHECK`), references (deferred), Unique keys and Interval bookings of one place and Assignments (exclusion constraints), numbers without holes and one place in a waiting list (unique indexes), stock not below 0, reach of a caller (row security), and one possible order of all calls (SERIALIZABLE). The engine checks all of it too, before writing, because a refusal needs its reason. A broken constraint is therefore never an answer, only a sign that somebody was faster.

**Locks.** The first statement of every writing transaction locks `engine.gate`, shared at the first try and exclusive after a conflict. Nothing else is locked by hand. Inside a call, levels are changed in order of the id of the item. A deadlock that is still possible at the first try is resolved by PostgreSQL and the call runs again alone.

**Filters.** An expression of the sheet is always worked out by `run::eval`, in exact fractions. `sql` turns the part of a filter that PostgreSQL can decide into a condition that is true for every record that the filter lets through, and perhaps for more; the engine then looks at the whole filter. Only where the two are known to be the same does PostgreSQL count and add alone.

**Names of the sheet** become SQL only in `sql::column` (quoted) and `sql::literal` (escaped); tables have the name of a type checked by the schema of the norm. All values of a call are parameters.

## Map of the code

| Place | Holds |
| --- | --- |
| `main.rs` | environment, start, signals, exit codes |
| `http.rs`, `route.rs` | connections, limits, test clock; path and query to an Action or View |
| `json.rs`, `num.rs`, `time.rs`, `value.rs` | JSON as the norm wants it, exact numbers, days and instants, typed values |
| `schema.rs` | `norm.schema.json` against the sheet |
| `load/` | the sheet to the checked model, or to its faults: `names` (second group of §6.2), `types`, `pieces` (what stands in expressions), `actions`, `effects`, `views` |
| `model.rs` | the checked sheet: every name an index, every expression checked |
| `expr/` | grammar, types and names, checked tree |
| `ddl.rs`, `sql.rs`, `db.rs` | the schema `engine`; filters and columns in SQL; connections, transactions, meaning of errors |
| `call/` | one call: `input` (steps 4 and 5), `act` (5 to 14), `answer`, `view`, `repeat`, `timed`, `waiting` |
| `effect/` | what a call writes: `rules`, `row`, `booking` (Interval, Assignment), `stock`, `ledger` (Balance, Receivable), `series`, `follow`, `last` (Unique keys and Tally limits at the end) |
| `run/` | what a call reads and works out: `eval`, `select`, `calendar`, `rate` (Calculation, Rate table), `money` (Balance, cover of charges) |
| `refusal.rs`, `secret.rs` | reasons and their answers; keys, codes, digests |

Tables, besides one for each type: `sheet`, `gate`, `history`, `repeat_keys`, `code_tries`, `move_counts`, `stock_claims`, `series_made`, `balance_N`, `payment_N`. Columns whose name ends in `$` and a number, or in `$`, belong to the engine; no name of a sheet can have a `$`.

## Dependencies

| Crate | Reason |
| --- | --- |
| `tokio` | runtime of the HTTP server and the driver, signals, timers |
| `hyper`, `hyper-util`, `http-body-util` | HTTP/1.1. No framework: a route here comes from the sheet, not from code |
| `tokio-postgres`, `bytes`, `futures-util` | the PostgreSQL driver, the buffer type of its interface, three messages sent together |
| `num-bigint`, `num-rational`, `num-integer`, `num-traits` | exact fractions of any size (§3.4) |
| `jiff` | time zones, with the IANA data inside the program so that every machine gives the same answer |
| `sha2`, `getrandom` | digests of keys; random bytes |
| `regex` | the patterns of the schema of the norm |

`serde` is not used. The norm needs of JSON what `serde_json` does not give together: the digits of a number as they were sent, repeated keys refused at any depth, U+0000 and lone surrogates refused, a depth of 32. The parser is 200 lines with its own tests. The schema is checked by 200 more, for the keywords that the norm uses; a test fails if the norm gets another one.

There is no `unsafe` in this code (`forbid`).

## Not done

- No TLS to PostgreSQL: the database is on the same machine or in a private network. No HTTPS either, as in the norm; put a proxy in front, which can also limit how many connections one client opens.
- No limit of connections of its own. A silent one is closed after 10 seconds and a request holds at most 1 MiB.
- `history` and `repeat_keys` grow without end; the norm gives no rule for deleting them.
- Views with a filter that PostgreSQL cannot decide read all the records in reach. The answer is right, but slow with very many.
- A clock behind the real one is not noticed: the engine trusts the clock of the machine.

`doubts.md` lists the readings taken where the norm leaves something open.
