# The chassis: what it is, what was decided, what is in doubt

| File | What |
| --- | --- |
| `list.md` | The one list, ordered, with what was left out |
| `page.md` | The page of advice, without code (600 words at most) |
| `lib/` | The library, to copy at `lib/chassis/` |
| `usage.md` | How to use it (1000 words) |
| `example/` | La Colmena, an invented cooperative of beekeepers: 8 route files |
| `test/` | `test/run.sh` runs everything |

## Tests

`test/run.sh` (about 30 s after the first install; `PG_ADMIN_URL` for another PostgreSQL). It checks that the misuses of
`test/misuse.ts` do not compile, runs 74 tests of the library against PostgreSQL, builds the example with Next.js without a
database, and runs 3 long tests by HTTP on port 18430, with a restart in the middle. It creates databases `chs_*` and drops them.

`test/repairs.test.ts` has one test or more for each critical and serious fault of `inspection/report.md`. Its 16 tests fail on the library
and the `usage.md` that the inspector received, and pass on these.

`test/second.test.ts` (21 tests) and one of the HTTP tests are for the six faults of the first version, for `inspection2/report.md` (S1 to S6) and for `inspection2/report-2.md` (R1 to R4, and parts of others).
Six of the 21 fail on the library that the third look received. Old tests were changed where the behaviour was, on purpose: a GET that writes, a body over the limit read to its end, and what is kept when there is a secret.

## Lines

800 in 8 files, 645 without blanks and comments (the first version: 746 and 585). No dependency beyond next, pg and Node.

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
3. **A GET only reads.** If it writes it is a 500 at the first try, and the log says to give `transaction: 'serializable'`. The first version ran it again
   without a word, so the handler ran twice; and to make every GET serializable would make the reads wait for the writes.
4. **Returning keeps, throwing undoes**, also when what is returned is an error, so a brief that says "at the fifth wrong attempt it is locked" can be written.
   One exception: an answer of 500 or more undoes too, because the caller will repeat it; `afterCommit` does not run, and the log says it. The `db` is closed when the handler ends; queries still running are a 500 that names the missing `await`.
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
12. **The body is read after the 401, the 403, the address and the announced length, and before any transaction.** What stays unread closes the connection
    (`connection: close`), because it would hang the next request of the same one. Price: a client that goes on sending tens of MB may see a cut and
    not the 413 (1 or 2 in 10 at 30 MB with `fetch`, 1 in 12 at 5 MB without credentials). HTTP/1.1 has no better way that also stops reading.
13. **A kept answer is stored as it is, unless the handler made, hashed or checked a secret** with `newToken`, `hashToken`, `hashPassword`, `verifyPassword` or `sameSecret`; those of `authenticate` do not count.
    Then the whole answer is sealed (AES-256-GCM) with the `Idempotency-Key`, which is not stored, if it is a random UUID that no query of the handler carries. With any other key neither the answer nor a digest of the content
    is kept, and the repetition is a 409 that says that the thing was made and its secret shown once. Nobody looks for the secret inside the answer: it may be there with hyphens, in capitals or in base64.
    Price: with a key like `order-1`, the repetition of any request that hashes something is a 409, also if its answer was harmless.
    Two other ways were tried: to seal with the headers that `authenticate` looked at (often no secret, and they change), and to look for the exact text. A setting would do more, but somebody has to create it and keep it.
14. **The answers of the first version are emptied on the first start**, and only that they were done is kept: their repetition is a 409. The table is the same, so copies of both versions can run together.
15. **Old answers are deleted by a request, at most once an hour in each process**, apart from its transaction, by 10,000 until there are none. Two copies of the service skip the rows of each other. No timer that keeps the process alive.
16. **`db.page` goes on from the last row, not from a number**, so rows that arrive in between move nothing. It refuses, with an explanation, an order with ties or nulls:
    both lose rows in silence. The cursor is not signed: it shows the columns of the order, also if the answer leaves them out. Two equal rows are refused on any page, so it shows in the first trial.

## Where the inspector was not followed

- **S2, "give up with a 503 after a short wait".** The lock that stopped everybody no longer exists, so there is nothing to give up. After 15 s of losing there is a 503.
- **S9, a line in `usage.md` and an explanation**: yes. **C1, refuse `'required'` without a user**: no, because with an owner it is right, and without one the 409 is safe.
- **M5** (a fraction of the server's own in an `integer` column is a 400), **M7** (a malformed body that the handler reads by itself is a 500):
  open. The first is in the log, the second in `usage.md` ("catch what is malformed"). **M15** (pages by moment lose rows) is repaired by `db.page`.
- **Messages of the fields in another language, or a code per field**: open. `onFail` receives English sentences. It would need a table of messages.

## Doubts

- **Line 1 is not guaranteed.** Forgetting `and owner_id = ...` compiles. Row level security would do it, at the price said in `list.md`.
- **Two processes.** The queues are of each process. With two processes and 50 requests each fighting over one row without a pause, 5 of 3,000 ended in 503; none was lost or done twice.
- If a text of `user` changes between the request and its repetition (a plan that goes from `free` to `paid`), the repetition is a 422 and not the first answer. Leave it out of `authenticate`, or use `keyOwner`.
- Two people with the same id whose `user` differs only in a number or a date are not told apart.
- Ten handlers that wait for an outside service with the transaction open still leave the others without a connection, up to 15 s; then the pool recovers by itself.
- With a key like `order-1`, the repetition of a request that gives out a token is a 409.
- `db.page` cannot start from the index: some 35 ms per page near the end of 300,000 rows. A null in the order shows only on the page that has it.
- `transaction: false` and an `Idempotency-Key` do not go together by themselves: the slow part cannot be undone. The refusal is a 400, and the log says what to write.
- `once` by hand must be what `app.transaction` returns: a 5xx taken out in a variable is kept.
- `authenticate` that reads the body lets a stranger fill the memory up to `maxBodyBytes`.
- `app.health` with the pool taken needs 10 s to say no, and 20 s on a network that swallows everything. A probe that waits less takes it for a no as well.
- A mistyped table in one route makes each request after it look at the steps again. It is slower, and correct.
- `connection: close` belongs to HTTP/1.1; a proxy in front may read the whole body before passing it on, and then the refusal saves nothing. The proxy needs its own limit.
- Who sends slowly holds a socket and at most the limit in memory, until Node cuts it (5 minutes). A flood of them is for the proxy.
- `app.health` proves that the steps of the schema are there, not that somebody has not altered a table by hand.
- `node-postgres` 8 warns once in the log if queries are sent with `Promise.all`; version 9 will refuse.
- `afterCommit` is lost if the process stops in that instant, also in an orderly stop.
- If the connection dies during the `COMMIT`, the answer is a 503 and the data may be saved. Only a key makes the repetition safe.
- The limits of the connections travel in the parameter `options`, which some connection poolers refuse. A pool with its own `options` is left as it is.

## What it does not protect from

Of the kept answers, against a copy of the database: private data of a handler that uses none of those functions (an IBAN, a code that the service makes by itself) are in clear for 30 days; so is the credential of the caller, if the answer repeats it;
a key that is stored by another request, in `afterCommit`, in `authenticate`, inside an object, or in a log, opens the answer that it seals; a private number or password in the body can be guessed from the digest, if the handler does not pass it
through the library (PostgreSQL hashes it) and the key can be guessed; what the first version left in backups and in the log of PostgreSQL. And what the tables of the service keep in clear.

A wrong rule. Ownership forgotten. Columns that should not go out. A long list without `db.page`. Repetition without a key and without a constraint.
Many attempts on the login. A column `timestamp` without zone. Money in `real`. A secret written in the code. A column name given as a value in `order by`.
Whatever is done with `pool` in place of `db`. An address that is not of the chassis: HTML in the 404, an empty 405.
