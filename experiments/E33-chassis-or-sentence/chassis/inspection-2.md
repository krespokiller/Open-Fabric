# Inspection of the second version of the chassis

**0 critical, 6 serious, 17 minor. Not as it is.** The two critical faults of the first inspection are still repaired. The sealing is well built, but what it takes as "the caller's secret" is often
no secret, or something that changes between a request and its repetition. Three of the serious faults are new; two are a promise only half kept; one was there before.

**First version** here means the folder `chassis` as it is today, that is, after its author repaired the faults of the first report.

**How to repeat it.** From this folder: `npm ci` in `svc/`, then `./run.sh <probe>`; with `LIB=v1` before it, the same probe on the first version. For `probes/server.mjs` and `probes/real.mjs`
(the production server of Next.js, ports 18432, 18433 and 18440) also `npx next build` in `svc/`. The outputs are in `*.log`, and those of the first version in `*.v1.log`.
Times are from a machine with other work: read them as proportions.

## Serious

### S1. A UUID that the service itself stores opens the answer, from a copy of the database
Any key with the form of a UUID is the whole secret. But an `Idempotency-Key` is very often the id of the booking or of the cart, made by the client and written in the table. A thief with the copy tries
the UUIDs that are in it: **opened at the first try**, with the IBAN and the door code of the answer. A number dressed as UUID (`00000000-0000-4000-8000-000000000017`) counts as random too: 18 tries.
`usage.md` presents a UUID as the best key and does not warn. The first version kept everything in clear, so this is better than before, but it is not what `page.md` and the README promise.
*Repeat:* `run.sh crypto`, 1 and 1b. *First version:* worse, in clear.
*Smallest repair:* put the credential in also with a UUID, and lose the repetition after a new login; or say in `usage.md` that a key which is also stored protects nothing.

### S2. The credential stays out of the seal, and nobody is told
The library notes what `authenticate` reads with `request.headers.get`. In these ordinary cases the token of the caller does not go in, and the answer opens with a guessable key and what is in the tables:

| Code | Opened from the copy |
| --- | --- |
| `keyOwner: ({ user }) => user.org`, key `order-73512` | in 0.1 s; the UUID of the organisation counts as "a long token", so not even the slowness is left |
| `authenticate` with `Object.fromEntries(request.headers)`, session in `x-session` | in 0.2 s |
| the token in the address, `?token=` | in 0.2 s |

With the bearer token of the example the thief learns the key but does not open the answer (control 6).
*Repeat:* `run.sh crypto`, 2, 3 and 3b. *First version:* worse, in clear.
*Smallest repair:* if nothing secret was seen, do not store the answer (a repetition is a 409, as without an owner) and say so in the log; with `keyOwner`, keep also what `authenticate` read.

### S3. An honest repetition is a 409 when any header that was read has changed
What `authenticate` reads goes in **whole**, secret or not. With a key that is not a UUID, the repetition gives 409 and not the first answer if:
- the session is in a cookie and another cookie changes (`sid=…; _ga=1.2`, then `_ga=1.3`): the usual thing in a browser;
- `authenticate` also reads `x-request-id`, or `x-forwarded-for` and the telephone changes network;
- the client writes `bearer` and then `Bearer`.

The client whose answer was lost, the case for which keys exist, is told of an error and does not know what happened to its order. The work is not done twice.
*Repeat:* `run.sh repeat`, A, B, C. *First version:* no, all gave the first answer. **New.**
*Smallest repair:* let `authenticate` say what the credential is (a field of the user, or a function in `createApp`), instead of deducing it.

### S4. A signature checked over `request.bytes()` or `request.body` sees an empty body
`usage.md` says that `authenticate` "can still `await request.text()`". Five methods are replaced; `bytes()` and `body` are not. They compile, and give **nothing**. So:
- a correct call gets **401**, without a line in the log that explains it;
- the signature of an empty body opens the door to **any body**: `{"paid": 999999}` accepted.

The first makes it unlikely that the second reaches production, so I do not call it critical.
*Repeat:* `run.sh repeat`, E; and on Next.js, `real.log`, "signature". *First version:* no, both worked. **New.**
*Smallest repair:* replace `bytes` too, and make `body` throw with an explanation.

### S5. A cheap request costs 170 ms of processor, also from a stranger
The slow derivation runs before the handler. On a `public` route with `keyOwner: ({ request }) => request.headers.get('x-api-key')`, which is the example of `usage.md`, whoever invents an `x-api-key` sets it off, and gets the 401 afterwards.
60 connections for 4 s: about 130 requests cost some 21 s of processor and **a login of somebody else took 3.3 to 4 s** in two runs (normally 0.2), because they share the four threads of Node. Other routes were not slowed. In the first version the same flood was answered at
2,700 to 4,700 per second, at about 1 ms each. Nothing limits how many wait.
It is not only for attackers: an honest user with the cookie `sid=…; theme=dark` and keys `order-n` pays it in each request, because a cookie with a `;` never counts as a long token.
*Repeat:* `run.sh cpu`. *First version:* no. **New.**
*Smallest repair:* a limit of derivations at once, with a 503; and look for the long token inside the cookie.

### S6. An answer of 500 or more that is returned forgets the key and keeps the writes
"Returning keeps what was written", but the key is deleted if the status is 500 or more. A handler that notes the charge and returns a 502 because the post failed: the same key repeated, **two charges**.
A 5xx is just what clients repeat.
*Repeat:* `run.sh repeat`, G. *First version:* the same.
*Smallest repair:* if the answer is 5xx, undo everything; or keep the key when there were writes.

## Minor

| # | What | Repeat | First version |
| --- | --- | --- | --- |
| M1 | A long header that is no secret (`x-tenant` with a UUID) turns off the slowness: key and PIN of 4 digits found in 0.1 s | crypto 4 | worse, in clear |
| M2 | `once(db, 'gateway', 'evt_48213', '', work)` without a secret: opened in 0.1 s. `usage.md` warns when the id is "written elsewhere", not when it can be guessed | crypto 5 | worse, in clear |
| M3 | Digests without salt: the id of the row tells which guessable key a user used; that of a step gives away a password in its text, at 1,000 guesses in 5 ms, although the table holds it with bcrypt | crypto 6, steps | the same |
| M4 | `keyOwner: … ?? ''`: all who send nothing are one owner, and get each other's answer | repeat D | the same |
| M5 | `db.page` fails by the data, and only then: `by: ['day']` works with 50 rows on a day and is a 500 with 51; one null turns page 2 into a 500 for everybody. It is better than losing rows, but the agent sees it only in production | pages | no `db.page` |
| M6 | `db.page` cannot start from the index (`is not false` prevents it): near the end of 300,000 rows, 33 to 37 ms against 1 ms by hand. Reading the whole list costs the square of its length | pages | — |
| M7 | A `size` that comes from the caller with `f.int()`: 0, -1 and -5 are a 500, and that of -1 says "two rows are equal" | pages | — |
| M8 | The cursor shows the column of the order although the answer leaves it out (a margin, a score). The README says that it holds only what the caller has seen | pages | — |
| M9 | Two different rows whose texts join to the same (`a` + `b,c` and `a,b` + `c`): 500, "two rows are equal" | pages | — |
| M10 | Queries that `db.rows` takes and `db.page` does not: two columns called `id`, a `;` or a comment at the end. The error is that of PostgreSQL, without a hint | pages | — |
| M11 | A GET with `for update`, `nextval` or a "last seen" is now a 500. It is on purpose, in `usage.md` and with a good hint in the log; the answer itself says nothing | repeat F | worked |
| M12 | `onFail` that gives `Response.redirect` (to the login): with a body of more than 64 KB the route throws, because the headers cannot be changed | repeat I | worked |
| M13 | `app.health` says 200 while a table of the service is missing and its routes give 500 (the README says so). With the pool taken it takes 10 s to say 503, and 20 s if the network swallows everything: a probe usually waits less | purge, real | no `app.health` |
| M14 | The purge is all or nothing: if it does not fit in 10 s it is undone and starts again each hour, without advancing. Reproduced with a shorter limit: by the measured speed, it would need some millions of old rows | purge | only on starting |
| M15 | A mistyped table in one route makes the next request go through the start again, each time | steps | no |
| M16 | Who sends a very large body may see a cut and no 413: 1 of 12 at 10 MB, and the one of 80 MB. Known to the author | real, server | no, it read everything |
| M17 | `usage.md` has 1,112 words; `request.md` allows 900 | — | 929 |

## What held
- **The encryption.** AES-256-GCM, a new random nonce in each write, a key bound to owner, method, path and `Idempotency-Key`; the body and the query are compared inside the box. The table shows no secret in clear. What fails is what goes in as secret (S1, S2).
- **Answers between callers.** Luis with Ana's UUID gets his own order. Partners, guests and two tables of users: 409. Only M4 crosses.
- **Twice.** 40 at once in two copies, with both kinds of key: one row, one answer. After a new token **and** a restart, a UUID gives the first answer, `k-7` a 409, and no order is done twice.
- **Bodies.** 200 half sent with the same key: 0 connections in use, and another request with that key goes through in 0.2 s. 50 without credentials: all get their 401 without finishing. The next request of the connection no longer waits 6 s.
- **Refusals.** No order refused left writes: with `Promise.all`, 0 of 20.
- **Health.** Says no without a database, when it goes away and when the network swallows everything, and recovers alone each time.
- **Purge.** 200,000 old answers gone in 0.25 s with two copies at once; the slowest batch of requests took 38 ms.
- **Pages.** Nine orders, up and down, 2,000 rows with ties: none lost nor repeated. While others inserted and deleted, 5,000 old rows with ties: none lost nor repeated (`pages2`).
- **What was slow.** A report of 9 s no longer stops the others (19 ms, before 9.3 s), and the pool comes back after ten calls without an answer. 60 different customers still go one by one (6.2 s), as the README says.

## Tests run again
- The author's: 64 of 64 of the library and 3 of 3 by HTTP, on a copy with other names and port.
- My probes of the first time, all of them, on the new library: the 2 critical faults do not come back; of the 12 serious, none comes back as it was.
- New: `crypto`, `repeat`, `cpu`, `pages`, `pages2`, `purge`, `steps` and `real`; `repeat`, `cpu` and `steps` also on the first version.

Changes to my old probes: `authenticate` added where the library now demands it, two cases that no longer compile taken out, and other ports.

## Suspicions, without proof
- While copies of the two versions run together, the start of the new one deletes the table of the old, whose requests with a key would fail until it is replaced. Going back to the first version forgets which keys were used.
- A list by a moment (`at default now()`) read to its end can miss a row whose transaction began earlier and ended later. No cursor avoids it, but `usage.md` could say it.
- A client that sends one byte a minute keeps its socket up to 5 minutes (the author says so).

## If only a few things are repaired
S4 and S6 are a few lines each. S3, S2 and half of S5 have one cause: deducing the credential from the headers that were read. If the application says which it is, all three improve together.
