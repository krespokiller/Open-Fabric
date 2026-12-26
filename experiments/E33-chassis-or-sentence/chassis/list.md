# The list

What goes wrong in a small server written in a hurry, ordered by how often it happens times what it costs. The order
is my judgment, not a measurement. The number of a line is the same here, in `page.md` and at the start of the name of each test.

"Chassis" says who takes care: **alone** (the agent does nothing), **helps** (there is a tool, and the agent must use it),
**page** (only advice).

| # | What goes wrong | Why it is here | Chassis |
| --- | --- | --- | --- |
| 1 | Ana reads or changes what is Luis's, by changing an id in the address or in the body | The most common hole in APIs, invisible in the happy path, and the one that costs customers | helps: `user` in every handler, `oneOr404`; a malformed id is a 404 alone. The condition of ownership is written by the agent |
| 2 | Two requests look, both see room, both write | Every business has something limited. It never shows when testing by hand | alone: serializable transaction, run again when it loses. A GET only reads: one that writes is refused with what to do |
| 3 | It breaks after the first of three writes | Data that nobody can explain, found weeks later | alone: one transaction per request, closed when it ends; a hidden database error or a missing `await` never becomes a 200 |
| 4 | The client repeats: a double click, a lost answer, a webhook | Networks do it every day; it charges twice | alone when the header `Idempotency-Key` comes and there is a user; a stored answer goes only to its owner, and is deleted after 30 days. If the handler made or hashed a secret with the library, it is sealed with the key, or not kept. Without an owner a repetition is a 409. `keyOwner` and `once` for other cases. A repetition without a key is for the rules and the constraints |
| 5 | A body that is not what was expected | The most frequent of all, but it costs a 500 and not money, unless an extra field sets a price or a role | alone, once the fields are declared |
| 6 | A route left open, passwords or tokens in clear, a login that tells who has an account | Rare per route, very costly | alone: closed by default, and open only where it says `public: true`; 401 and 403 before the body is read. helps: passwords, tokens |
| 7 | Cents lost in binary fractions; `"10" + 5` because PostgreSQL gives sums as text | Constant in code in a hurry; small amounts, large arguments | alone: sums are numbers. helps: `percentOf` |
| 8 | "Today" is that of London, a date moves one day, 02:30 on the night the clocks change | Fails some hours a day or two days a year, so nobody sees it when testing | alone: dates as text, UTC in every connection. helps: `localDay`, `instantAt` |
| 9 | The tables are not there; a restart sows twice; two copies start together; the database comes later | It happens at every delivery, and it stops everything | alone: numbered steps under a lock, each kept or undone by itself, tried again until they succeed. helps: `app.health` says no meanwhile |
| 10 | SQL glued with text; `%` in a search | Catastrophic, and today less frequent | alone: glued text does not compile. helps: `contains` |
| 11 | The database refuses (repeated, in use) and the caller sees a 500 | Frequent, moderate | alone a 409; helps: `constraints` gives it its name |
| 12 | Errors of five shapes, or with the query inside; or a 500 that left no trace | Frequent; costs hours to who uses the API and to who repairs | alone; `onFail` changes the shape |
| 13 | PostgreSQL restarts and the process dies with it; a connection that is never given back; waiting for ever | Rare, and it takes down everything. With node-postgres an unheard `error` event ends the process | alone, also when the handler waits for somebody else |
| 14 | `select *` sends the password hash; a list with everything; an order that changes between pages | Frequent; a leak in the worst case | helps: `db.page`, which refuses an order that would lose rows, and says when there is more. page: the columns. alone only `no-store` |
| 15 | An email for something that was then undone; a slow service with a lock held | Only some briefs have an outside world | helps: `afterCommit`, `transaction: false` |
| 16 | A body of 500 MB, or one that never ends | Rare | alone: reading stops at the limit, and who sends slowly holds no connection nor lock; 1 MB (also for what the handler reads by itself), 10,000 characters, 100 items |

## Left out, and why

- **What a brief says by itself**: routes, names, statuses of its own rules, roles, prices, states, page sizes, rounding rule.
- **A limit of attempts on the login.** It changes what is seen from outside (a 429 that no brief announces), and in memory it does not survive line 9. The slow hash softens it; it belongs to the proxy, or to the brief.
- **CORS, HTTPS, compression, security headers for browsers.** Of the proxy or of whoever has a browser as client.
- **Cookies and CSRF.** The chassis reads the `Authorization` header or whatever `authenticate` wants. With cookies, the agent must set `HttpOnly`, `Secure` and `SameSite`.
- **Sessions, users, login ready made.** Each brief has its own; there are only the pieces that are done badly (hash, token, comparison).
- **The format of the pages.** It is of the brief. `db.page` gives rows and a cursor, and the agent names them; a brief with `page=3` or a total writes its own SQL.
- **Detecting columns that should not go out.** It would have to guess by the name; it would fail in both directions.
- **Row level security of PostgreSQL** for line 1. It is the only real guarantee, but it needs another database role and policies per table, and a policy that is missing gives an empty list without explanation. See the doubts in `README.md`.
- **A queue of outgoing messages that survives a crash.** For a small business, a table and a sentence are enough when the brief needs it.
- **Metrics, traces, log levels, cache, feature flags.** Nobody asked.
- **Deleting for real or marking as deleted, audit trail, privacy periods.** Rules of the business.
