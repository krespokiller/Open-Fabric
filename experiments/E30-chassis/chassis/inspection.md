# Inspection of the chassis

**Verdict: not yet.** Two faults are critical: a stored answer given to another caller, and writes that stay after a refusal. Both come from code
that `usage.md` leads to or that any hurried agent writes. Once the critical ones are repaired and the serious ones repaired or written in `usage.md`, I would let it be used.
`lib/` was not touched (`lib.md5`).

**How it was tested.** `probes/` holds services of my own. `run.sh tx|keys|values|rest|load|load2` calls the routes directly, against a real PostgreSQL.
`probes/server.mjs` and `probes/server2.mjs` use the real production server of Next.js, one and two processes, ports 8220 and 8221. The outputs are in `*.log`.
In `svc/`, run `npm ci` before any probe, and also `npx next build` before the two of the server.
The author's 38 tests pass here, on a copy with other port and database names.
Loads were at most 10 s, at low priority (S9 took 15 s and S3 45 s, nearly all of it waiting), on a machine with other work: read the times as proportions.

"Same without it" marks what ordinary code would also do. It is here because the library says that it takes care of it, or could cheaply.

## Critical

### C1. With an `Idempotency-Key`, the answer of one caller is given to another
The key belongs to `user?.id`. Without a user, everybody shares the same drawer.
- **Way out of `usage.md`, "`authenticate` → `public: true`, and look in the handler".** Partner acme asks for its balance. Then globex, with the same key, and then
  **somebody without any API key**, get `{"partner":"acme","secret_balance":1000}`. The handler that checks the key is never run. (`server.log` F2, `keys.log` F2)
- **Guests.** A second guest with the same key and the same body gets the booking and the token of the first, and has no booking of their own. (`keys.log` F)
- **Two kinds of users with serial ids.** Staff 1 gets the statement of client 1. The README knows it; `usage.md`, the only thing the agent reads, does not say it. (`keys.log` G)

It needs the same key, path and body. With random keys that is improbable; with keys such as `1`, an order number or a date, or a key that leaks, it is not. Many POST have an empty body.

**Repair:** without a user do not obey the header (and refuse `'required'` there), or let the route say whose the key is: `idempotency: (request) => owner`.
In `usage.md`: "two tables of users: make the ids different, `client-1`". Not tried.

### C2. A request that is refused leaves writes behind: `Promise.all` and `forEach(async)`
```ts
await Promise.all(body.items.map(async ({ product_id, qty }) => {
  const p = await db.first`select stock ...`;
  if (!p || p.stock < qty) fail(409, 'no_stock', '...');
  await db.run`update products set stock = stock - ${qty} ...`;
}));
```
The first line of the order is sold out: answer **409**, and the stock of the other two **goes down anyway**, 20 times out of 20 (`tx.log` A; `server.log` A on Next.js).
The same with a product that does not exist (404). If the line that fails is the last one, nothing stays, so a test by hand may not see it (`keys.log` A).
With `forEach(async)` and nobody waiting, the answer is even a **200** for a sold out line (`server2.log`).

Why: `fail` ends the handler, `ROLLBACK` is sent, and the other branches go on, with the same `db`, now outside any transaction. A hand-written transaction has the same hole,
but line 3 of the list says "alone", and there is a test called "Promise.all inside a handler works".

**Repair, tried:** the `db` is closed when the work ends, and says why. `repair-A-B.diff`, about 8 lines: 0 of 20, and it also repairs the worst part of S1.
It does not cover `db.client`. With it, loose promises become unhandled rejections: Next.js logs them and lives.

## Serious

### S1. `db` inside `afterCommit` writes in the transaction of somebody else
`afterCommit(async () => { await send(); await db.run`update orders set emailed = true ...` })` compiles and works when tested alone. Among 30 other requests that end in 409,
**0 of 10 marks were kept**, without a line in the log. If that query fails, an **innocent request gets a 500** (`tx.log` B, B2).
**Repair:** that of C2, and a sentence in `usage.md`: inside `afterCommit` use `app.transaction` (tried, it works: `rest.log` BF).

### S2. One slow handler, or a clash, stops everybody
Who loses once waits in one queue for the whole service (`RETRY`), holding a connection. Who loses five times waits for all, and all the new ones wait behind (`ALL`), reads included.

| Case | Default | `read committed` |
| --- | --- | --- |
| 60 **different** customers, each their own order, handler of 100 ms | 6.2 s, one by one | 0.65 s |
| The same, 100,000 orders and an index, handler of 5 ms | 0.46 s | 0.06 s |
| A report of 4 s while 60 fight over a row: worst wait of `select 1` in another route | **4.1 s** | 0.33 s |
| The same with a report of 9 s | **9.3 s**, and one 503 | not measured |

(`load.log`, `load2.log`; `read committed` guarantees less, so it is a measure of the price and not a replacement.) From about 100 at once at 100 ms each, the wait for a connection (10 s) would end in 503: calculated, not measured.
Removing the queue `RETRY` does not cure it (tried: 8.5 and 6.3 s).
- A **repeated value** runs the handler three times: registering a taken name takes 473 ms and not 166, and 20 at once keep the others waiting 3.9 s.
- 40 logins at once keep the others waiting 1.4 s, because the slow hash holds the connection; with `transaction: false`, 15 ms.

**Repair:** give up `ALL` with a 503 after a short wait (today that lock is asked for outside the transaction, without a limit); do not run again a 23505 whose constraint is in `constraints`.
In `usage.md`: hash before the transaction, reports with `transaction: false`, and `read committed` with `for update` where it is busy.

### S3. Ten calls without an answer leave the service dead
Ten handlers wait for an outside service that does not answer. All the other requests get 503 after 10 s. PostgreSQL cuts the ten connections at 30 s, **but the pool does not get them back**: 35 s later still 503,
10 taken, 0 free (`load2.log` 5). It lasts as long as the call: with `fetch`, 5 minutes by default according to its documentation, not measured. List, line 13: "alone".
**Repair:** in `withClient`, stop waiting for `work` when the connection dies (a race with the `error` event).

### S4. The same key with another query is taken as the same request
`POST /pay?account=A` and then `?account=B`, same key and body: the second gets "paid to A", and B is not paid (`keys.log` H). `page.md`, 4: "with other content it is refused".
**Repair:** add `search` to the content that is compared.

### S5. With the key, an upload is stored broken, with a 200
The body becomes UTF-8 text. A photo of 50,000 bytes arrives as 99,994 (`server.log` I). Without the key it is right, so it is not seen in a test.
Binary answers break too: a repeated one comes back changed, and a PDF with a zero byte is a **400 and everything is undone** (`keys.log` J).
**Repair:** keep the bytes (`Buffer`, and `bytea` in the table).

### S6. `once` outside a transaction kills the event for ever
`usage.md` sends whoever uses `transaction: false` to `once`, and does not say that it goes inside `app.transaction`. With the `db` of the handler it compiles: the first attempt fails, the key stays taken,
and **every repetition is a 500** (`tx.log` C). A webhook is lost.
**Repair:** `once` refuses a `db` that is not in a transaction; and one example in `usage.md`.

### S7. The pattern of `usage.md` for PATCH cannot empty a field
`note = ${body.note ?? sql`note`}` with `f.optional(f.nullable(...))` and `{"note": null}`: **200, and the old value stays** (`values.log` P). Removing a date, a phone or an assignee is ordinary.
**Repair:** in `usage.md`, `${body.note === undefined ? sql`note` : body.note}`.

### S8. `allow` that allows everybody
- `public: true, allow: (u) => u.role === 'admin'`: **nobody 200**, client 403, boss 200 (`values.log` U).
- `createApp` without `authenticate`: every route is open, and `allow: () => false` answers 200 (U2). A forgotten line opens the service in silence, against line 6, "closed by default".

**Repair:** `public` and `allow` together do not compile; without `authenticate`, a route needs `public: true`.

### S9. `app.transaction` inside a handler
It compiles, and only a comment in `lib/` forbids it. What the inner one writes stays when the outer one fails; 12 at once: **twelve 503 after 10 s** (`tx.log` D).
One such call among 30 that fight over a row: about half of the 31 requests got a 503 (14 and 16 in two runs), after 15 s (`rest.log` BI).
**Repair:** an `AsyncLocalStorage` that refuses it with an explanation, and a line in `usage.md`.

### S10. Outside the transaction there is no UTC and no limit of waiting
In `transaction: false`, in `authenticate` and in the steps of the schema, on a database whose zone is not UTC: the same moment `::date` gives 2026-01-02 and not 2026-01-01.
`statement_timeout` and `lock_timeout` are 0: an update behind a locked row was still waiting after 14 s (`values.log` W). If the network swallows the packets, any request waits without end (25 s seen, `load2.log` 6).
Lines 8 and 13 say "alone".
**Repair:** set them in the connection (`pool.options.options = '-c timezone=UTC -c statement_timeout=...'`) and `query_timeout`. Not tried.

### S11. A step with a value of the environment: the service does not come back
`` `insert into admins values ('${hashToken(process.env.ADMIN_TOKEN)}')` `` works until the day the secret is changed: from then on **every request is a 500** (`rest.log` BA). The same if a formatter moves a space.
The text of the step stays in `chassis_steps`, with whatever secret was put in it.
**Repair:** `usage.md`: "what depends on the environment goes in a step that is a function"; and do not compare spaces.

### S12. A GET that writes has no protection against races
Eight GET that insert "if there is none" leave **8 rows**; with POST, 1 (`rest.log` BD). A GET is `repeatable read`: only a comment in `lib/` says so, and line 2 says "alone".
**Repair:** open the GET as `read only`, so that a write gives a clear error, or say it in `usage.md`.

## Minor

| # | What | Proof | Smallest repair |
| --- | --- | --- | --- |
| M1 | `'%${q}%'` or `interval '${n} days'`: a mistake of the agent answers **503 "busy, try again"**, without a hint | values Q | leave 08P01 out of `/^08/`, and a hint |
| M2 | `order by ${sort}` is accepted and does not order | values R | `usage.md` |
| M3 | `f.matching(/…/g)`: the same good value gives 200, 400, 200, 400 | values S | refuse `g` and `y` |
| M4 | `f.time()` gives `18:00`, a `time` column gives `18:00:00`: `at < closes` is true at closing time | values T | convert the type 1083 to `HH:MM` |
| M5 | A server's own fraction in an `integer` column: 400 that blames the caller (it is in the log) | values Y | 500 for 22P02, or say it |
| M6 | `maxBodyBytes` is ignored in silence without `body`: 80 MB went in with a limit of 3 MB, 603 MB of memory | server O | apply it also to `request` |
| M7 | `request.json()` or `formData()` in the handler, with a broken body: 500. `usage.md` proposes that way | keys N | `SyntaxError` and that `TypeError` to 400, or say it |
| M8 | 401 or 413 (declared length) to a body of 5 MB: the next request on the connection waits 6 s. Same without it, but the README says it is cured; only the 413 without declared length is | server, server2 | read and drop, up to a limit |
| M9 | A **returned** 502 is remembered: the same key gives 502 for ever | keys L | do not keep 5xx |
| M10 | `transaction: false` ignores the key in silence: charged twice. `usage.md` says it only in passing | rest BG | 400, or a warning when the route is created |
| M11 | Forgetting `idempotency: 'off'` in a login leaves the token in clear, at least 30 days (they are deleted only on a start) | keys K | do not keep answers of public routes (goes with C1) |
| M12 | `db.client` gives sums as text and dates as `Date`: `count(*) + 1` is `"31"`. `array_agg` too | values X, Y | a line in `usage.md` |
| M13 | New enum value and its use in two new steps: passes on an empty database, 500 on the one in use | rest BB | one transaction per step |
| M14 | `once` with an identifier of 9,000 characters: 500 | keys M | store its hash |
| M15 | Pages by moment (`at < last`): a `Date` loses the microseconds, and 2 rows of 10 were never seen. Same without it | values Z | `usage.md`: page by id, or `at::text` |
| M16 | `authenticate` with `oneOr404`: an unknown token is a 404 and not a 401, also in public routes | values CC | turn a 404 there into nobody |
| M17 | `addDays('2026-02-30', 1)` gives 2026-03-03 without complaint | values AA | refuse it |
| M18 | An unknown address answers a page of HTML, a wrong method an empty 405, a malformed `%` a plain 500. Same without it. The way out for the first is only in the example | server | a line in `usage.md` |

## Ordinary requirements that are hard, or decided in silence

| The business wants | What happens | Way out | Does `usage.md` say it? |
| --- | --- | --- | --- |
| An empty optional field, `""` or `null`, as forms send it | 400; `?city=&page=` too | `min: 0`, `nullable` | `nullable` yes. That a text has at least 1 character, no |
| Messages of the fields in Spanish, or a code per field | `onFail` receives finished English sentences ("must be between 18 and 2147483647") | none, but to translate sentences | no |
| Guests, API keys or two tables of users, with keys | C1 | `once` with its own scope | no |
| A slow payment that is not repeated | the header is ignored (M10) and `once` is a trap (S6) | a state of one's own in the table | half |
| Import where the bad rows are reported and the good ones stay | the first refusal undoes everything | `savepoint` (tried, works), or `on conflict` | only `on conflict` |
| A query of more than 10 s | 503 "busy" | `set local statement_timeout` (tried, works) | no |
| Uploads | S5, M6 | `idempotency: 'off'` | no |
| An expired session on a public route | taken for a guest, in silence | look at the header | no |
| `f.matching` with more than 254 characters | 400 | third argument | no |
| Erasing the data of a customer | the answers with their data stay in `chassis_answers` | delete by hand | no |

## The list, line by line

| # | Holds? |
| --- | --- |
| 1 | Yes for what it promises (malformed id, 404). C1 opens it through the key |
| 2 | Yes in POST. Not in a GET that writes (S12). The price is S2 |
| 3 | Yes in a row of `await`; **no** with branches (C2) |
| 4 | Yes with a user and JSON, 20 at once in two processes. No: C1, S4, S5, S6 |
| 5 | Yes when declared. M7 when the agent reads the body |
| 6 | 401 and 403 first: yes. Closed by default: S8 |
| 7 | Yes, but for `db.client` and arrays (M12) |
| 8 | `instantAt` agrees with PostgreSQL in 157,257 half hours of 2026 in 9 zones. UTC only inside the transaction (S10) |
| 9 | Yes: empty database, two processes at once, restart. S11 and M13 |
| 10 | Yes. M1 and M2 are its natural misuses |
| 11 | Yes, with the handler run three times |
| 12 | Yes in its routes. Outside them, M18 |
| 13 | A connection that is cut: yes. Waits without end: no (S3, S10) |
| 14 | Yes (`no-store`) |
| 15 | Yes, once and after the commit. S1. Lost if the server is stopped, also in an orderly stop (`server.log`) |
| 16 | Only with `body` or with the key (M6) |

## What held
The example of `usage.md` compiles as it is and sells 7 of 7 seats to 50 at once in two processes. The same key 20 times in two processes does the work once, and after a restart the answer is the same.
No race was lost in POST. The pool is not duplicated between routes in Next.js. Bodies with `__proto__` or 400,000 brackets do no harm. `page.md` has 600 words and `usage.md` 825, within what was asked.

## Suspicions, without proof
- If the connection dies during `COMMIT`, the answer is "try again" and the data may be saved: without a key, twice.
- `authenticate` runs before the transaction: a user blocked in that instant still gets in.
- The locks are of the session: behind PgBouncer in transaction mode they would not work.
- A body without declared length that never ends is read for ever, because what is too long is read and dropped.
- `/health` of the skeleton does not use the library: with a broken step (S11) it would say that all is well.

## Order of repair
C1 and C2 first (C2 is written and tried). Then S1, S4, S5, S6 and S8, which are a few lines each. S7 and half of the rest are sentences in `usage.md`, which has 75 words left: the text will have to be tightened.
