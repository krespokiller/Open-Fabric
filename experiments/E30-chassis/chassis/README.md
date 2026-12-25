# The chassis: what it is, what was decided, what is in doubt

| File | What |
| --- | --- |
| `list.md` | The one list, ordered, with what was left out |
| `page.md` | The page of advice, without code (599 words) |
| `lib/` | The library, to copy at `lib/chassis/` |
| `usage.md` | How to use it (929 words) |
| `example/` | La Colmena, an invented cooperative of beekeepers: 8 route files |
| `test/` | `test/run.sh` runs everything |

## Tests

`test/run.sh` (about 30 s after the first install; `PG_ADMIN_URL` for another PostgreSQL). It checks that the misuses of
`test/misuse.ts` do not compile, runs 53 tests of the library against PostgreSQL, builds the example with Next.js without a
database, and runs 2 long tests by HTTP on port 8210, with a restart in the middle. It creates databases `chs_*` and drops them.

`test/repairs.test.ts` has one test or more for each critical and serious fault of `inspection/report.md`. Its 16 tests fail on the library
and the `usage.md` that the inspector received, and pass on these.

## Lines

746 in 8 files, 585 without blanks and comments. No dependency beyond next, pg and Node.

## Decisions

1. **Every request is a serializable transaction that is run again when it loses.** The alternative is to trust that the agent
   sees each race and locks the right row. Price: the handler can run twice, so nothing outside the database may be done in it.
2. **Who loses waits in the queue of its route, in this process, without holding a connection.** After three losses the newcomers of that
   route wait; only after nine do the writers of the other routes wait too, and the reads never. So a report or another route is not stopped by a fight.
   Measured with the probes of the inspector: 60 fighting over a row during a report of 9 s, worst wait of another route 9.3 s before, under 0.1 s now.
   Without the last measure, 0.5 to 9% of 503 when several routes fight over one table; with it, none. Without the first, the same in a single route.
   Closing the door of the route only spares the others, and no test defends it.
   What does not change: 60 *different* customers with a handler of 100 ms still go one by one (6.2 s), because PostgreSQL sees clashes
   by pages and tables. The cure is in words: slow work outside the transaction, or `read committed` with `for update`.
3. **A GET starts as read only**, and if it writes it is run again as serializable. Nobody has to say it, and no race is lost in silence.
4. **Returning keeps, throwing undoes**, also when what is returned is an error. One rule without exceptions, and a brief that says
   "at the fifth wrong attempt it is locked" can be written. The `db` is closed when the handler ends; queries still running are a 500 that names the missing `await`.
5. **A key belongs to somebody.** Without an owner, a repeated key is a 409 and no answer is stored. The two alternatives are worse: to ignore the key
   does twice what the caller believes is done once, and to give the answer is the leak that the inspector found. With a user, the texts and booleans of `user`
   are compared too, so two people with the same id do not mix. Numbers and dates are not: a balance changes, and the person is the same.
6. **Own validation and not zod.** Zod is well known to the agents, but it does not know of NUL characters, of the size of an
   `integer`, of numbers in an address nor of dates that do not exist, and would need changing `package.json`.
7. **Fields not declared are ignored**, not refused. They never get in, and a client that sends one too many is not broken.
8. **The unknown and the malformed id are both 404.** A brief that wants a 400 gives `f.text()` in `params` and checks in the handler.
9. **`numeric` is a JavaScript number.** Right to send out; for sums of money the page says whole cents. A whole number too large for JavaScript is an error, not a wrong number.
10. **The pool is that of the skeleton**, passed as an argument. What it lacks (limits, UTC) is added to it, unless it already says otherwise.
11. **The schema is a list of steps**, each run once and stored as a digest. A changed step is refused with an explanation, in place of being ignored as `create table if not exists` does.
12. **The body is always read to its end**, up to the limit in memory and the rest dropped: a body left half read hangs the next request of the connection for 6 s.

## Where the inspector was not followed

- **S2, "give up with a 503 after a short wait".** The lock that stopped everybody no longer exists, so there is nothing to give up. After 15 s of losing there is a 503.
- **S9, a line in `usage.md` and an explanation**: yes. **C1, refuse `'required'` without a user**: no, because with an owner it is right, and without one the 409 is safe.
- **M5** (a fraction of the server's own in an `integer` column is a 400), **M7** (a malformed body that the handler reads by itself is a 500), **M15** (pages by moment lose rows):
  open. The first is in the log, the second in `usage.md`; for the third, page by id.
- **Messages of the fields in another language, or a code per field**: open. `onFail` receives English sentences. It would need a table of messages.

## Doubts

- **Line 1 is not guaranteed.** Forgetting `and owner_id = ...` compiles. Row level security would do it, at the price said in `list.md`.
- **Two processes.** The queues are of each process. With two processes and 50 requests each fighting over one row without a pause, 5 of 3,000 ended in 503; none was lost or done twice.
- If a text of `user` changes between the request and its repetition (a plan that goes from `free` to `paid`), the repetition is a 422 and not the first answer. Leave it out of `authenticate`, or use `keyOwner`.
- Two people with the same id whose `user` differs only in a number or a date are not told apart.
- Ten handlers that wait for an outside service with the transaction open still leave the others without a connection, up to 15 s; then the pool recovers by itself.
- The answers of requests with a key are stored for 30 days and deleted only on starting.
- `node-postgres` 8 warns once in the log if queries are sent with `Promise.all`; version 9 will refuse.
- `afterCommit` is lost if the process stops in that instant, also in an orderly stop.
- If the connection dies during the `COMMIT`, the answer is a 503 and the data may be saved. Only a key makes the repetition safe.
- The limits of the connections travel in the parameter `options`, which some connection poolers refuse. A pool with its own `options` is left as it is.

## What it does not protect from

A wrong rule. Ownership forgotten. Columns that should not go out. Lists without a limit. Repetition without a key and without a constraint.
Many attempts on the login. A column `timestamp` without zone. Money in `real`. A secret written in the code. A column name given as a value in `order by`.
Whatever is done with `pool` in place of `db`. An address that is not of the chassis: HTML in the 404, an empty 405.
