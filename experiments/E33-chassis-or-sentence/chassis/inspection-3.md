# Third look at the chassis: the version that repairs the six serious faults

**0 critical, 2 serious, 14 minor.** The six serious faults of `report.md` are repaired as they were described. The price of the simpler design: the library now protects only what it recognises as a secret, letter by letter.
**For a trial with small services: yes, with the warnings at the end.** Not yet for services that hand out codes or credentials to be read from a copy of the database.

**How to repeat it.** In `svc/`: `npm ci`. Then `./run.sh <probe>` (they are now in `probes-2/`; `PROBES=probes` runs those of before, and `LIB=v2` or `LIB=v1` the earlier libraries, copied in `v2/` and `v1/`). What `report.md` says is repeated with `PROBES=probes LIB=v2`.
For `node probes-2/server.mjs` and `node probes-2/real.mjs`, also `npx next build` in `svc/`. Outputs in `logs-2/`.
"New" means that the version of `report.md` did not have it.

## The six faults of before

| Fault | Now | Proof |
| --- | --- | --- |
| S1. A UUID that is stored opens the answer | Repaired when the handler passes it as an ordinary value: not kept, 409. Other ways remain (m2) | leak 20 to 24 |
| S2. The credential left out of the seal | The credential no longer takes part. Private data that are no secret of the library (an IBAN, a door code) are now **in clear for 30 days**: a decision that the README declares, and `usage.md` says "others are stored in clear" | leak 7 |
| S3. 409 to an honest repetition | Repaired: other cookies, `x-request-id`, change of network, `bearer`/`Bearer`, a new token and a restart all give the first answer | repeat A to C, real |
| S4. `request.bytes()` and `request.body` empty | Repaired, also on Next.js: the good signature 200, that of an empty body 401 | repeat E, real |
| S5. 170 ms to any stranger | Repaired: 3,300 to 4,800 requests per second at about 1 ms each, and the login of the others takes 0.27 s at most | cpu |
| S6. A 5xx forgets the key and keeps the writes | Repaired: 0 charges after two 502 | repeat G |

## Serious

### S1. A secret passed through `hashToken`, as `usage.md` asks, stays in clear if the answer shows it in another form. New
The library looks in the answer for the exact text that it hashed (and its JSON and `%xx` forms). These do as they are told and end **in clear** in `chassis_answers`, for 30 days and with any key:

| Ordinary case | |
| --- | --- |
| A gift card shown as `A1B2-C3D4-E5F6` and hashed without the hyphens | leak 4 |
| A code shown in capitals and hashed in small letters, so that it can be typed either way | leak 5 |
| The credential of a device given as `Basic base64(id:secret)` | leak 3 |
| A token hashed in `authenticate`, or before the handler, and repeated in the answer | leak 10, 12 |

`usage.md` says "Make secrets with `newToken`, or pass them through `hashToken`: others are stored in clear". Whoever reads it believes that these are safe: the table of the service holds only the hash, and the copy of the answer undoes it.
The version before sealed them. Links, cookies, nested texts, numbers and passwords made by the service are well covered (leak 0, 1, 2, 6, 8, 13).
*Smallest repair:* a sentence, "exactly as the answer shows them; if not, `idempotency: 'off'`". Better: let a route say that its answer has a secret, and then never keep it in clear.

### S2. The two pieces of advice of `usage.md` for slow work and for keys refuse each other. Not new
"Slow work (a password, an outside service): `transaction: false`." In that route **every request that brings an `Idempotency-Key` is a 400**. So the registration and the payment, the two for which clients send keys, stop working for those clients.
The way out of the table (`once` by hand) gives 400 too, because the header is refused before the handler, unless `idempotency: 'off'` is added; with it, it works. Neither `usage.md` nor the message ("This address does not take an Idempotency-Key") says so.
*Repeat:* `third`, SLOW1 to SLOW3.
*Smallest repair:* a complete example in `usage.md` of a slow route with a key: `transaction: false, idempotency: 'off'`, and `once` with the header inside `app.transaction`; and the same in the text of the error in the log.

## Minor

| # | What | Repeat | New? |
| --- | --- | --- | --- |
| m1 | A 5xx undoes also what somebody needed: an attempt refused by the bank, noted and answered with 502, leaves **no row, `afterCommit` does not run, and there is no line in the log**. `usage.md` says the first in bold; not the other two, nor the way out (`transaction: false`, or an answer below 500) | third 5XX1, 5XX2 | yes |
| m2 | The UUID that seals is found in the tables, and opens the answer, if it was stored in `afterCommit`, inside an object given to `db.client`, without hyphens, or by a register of requests written in `authenticate`. `usage.md` warns ("that you do not store") | leak 21 to 24 | in part |
| m3 | With a guessable key, the digest of the content gives away the password of the body (1,078 guesses in 2 ms) if PostgreSQL hashes it, or if a pepper is added before. With a client that writes `ñ` as `\u00f1`, as Python does, the fast digest is kept too. A password with spaces in a link made with `URLSearchParams` stays in clear | leak 31, 32; third PY | yes |
| m4 | A 409 to an honest repetition, because the text of the secret is by chance in the answer: password `eva2024` and email `eva2024@…`; a coupon passed through `hashToken`. Only with keys that are not a UUID | third 409b, 409c | yes |
| m5 | A route that changes a text of its own user (`free` to `paid`): the repetition is a 422 "used for something else". The README says so, `usage.md` does not | third 422 | no |
| m6 | With two copies of the service the purge stops itself: by the code, both choose the same rows, neither counts 10,000, and both wait an hour. 75,000 of 100,000 old answers were left in two rounds of three; with one copy, none in 0.7 s | purge2 | yes |
| m7 | `once` by hand, taking the status out of `app.transaction` in a variable in place of returning the answer: a 503 is then **kept** with half of its writes, and each repetition of the gateway is a 409 for ever | third 5XX4 | yes |
| m8 | `app.health` no longer counts the steps. An older backup put back under a running service: the route 500, health 200, until it is restarted | third HEALTH | yes |
| m9 | "`app/[...rest]/route.ts`, with `fail(404, ...)`" is read as `export const GET = () => fail(404, …)`: an **empty 500** for each unknown address on Next.js. With `app.route` but without `public: true`, a 401 | server, third DOC1 | yes |
| m10 | "Leave out `body` and read `request`": broken JSON is a 500. The warning has gone from `usage.md`, and the README still says that it is there | third DOC2 | the text, yes |
| m11 | If `authenticate` reads the body, strangers fill the memory up to `maxBodyBytes` each: 8 with 50 MB on a route for large files, 400 MB. With the limit of 1 MB it does not matter. `formData()` of something else in `authenticate` is a 500 | third AUTH2, AUTH3 | yes |
| m12 | `db.page`: far pages cost 30 ms against 1; a null is a 500 only on its page; a `;` at the end is an error without a hint | pages | no |
| m13 | Who sends a large body without credentials may see a cut and not the 401 already at 5 MB (1 of 12 with `fetch`, 2 of 6 without announced length). The README says none at 5 MB | real, server | no |
| m14 | The digest of a step still gives away a password written in its text; `usage.md` has 999 words, and `request.md` allows 900 | steps | no |

## `usage.md`, read as if it were the only page

**Right, and checked:** the example compiles as it is and sells 7 of 7 seats to 50 at once in two copies; the raw body for signatures; `null` in a PATCH; `savepoint`; health; the pages.

**Will be misread, by order of cost:**
1. `hashToken` as a protection of the answer (S1).
2. `transaction: false` for passwords and payments, without a word about the key (S2).
3. `fail(404, ...)` in `[...rest]`, without `app.route` nor `public: true` (m9).
4. "An answer below 500 keeps what was written": it does not say that `afterCommit` does not run either (m1).
5. "Leave out `body` and read `request`": without its warning (m10).
6. `once(db, 'gateway', event.id, '', work)`: nobody says what the `''` is (the content that is compared), that `work` gives a `Response`, nor that this must be what `app.transaction` returns (m7).

## What held
- 40 repetitions at once in two copies, with both kinds of key: one row and one answer. After a new token and a restart: the first answer. Luis with Ana's key: his own order. Partners and guests: 409.
- No refused order left writes: 0 of 20.
- 200 bodies half sent: no connection taken. Health recovers by itself after each fall.
- Pages in nine orders, and while others write: none lost nor repeated. Ties are now refused from the first page, so they show in the first trial.
- A report of 9 s stops nobody (46 ms). 60 different customers with a slow handler still go one by one (6.2 s), as the README says.

## Tests run again
- The author's: 70 of 70 of the library and 3 of 3 by HTTP, on a copy with other names and port.
- Mine: twelve of the earlier probes in process (`repeat`, `cpu`, `tx`, `keys`, `values`, `rest`, `purge`, `pages`, `pages2`, `steps`, `load`, `load2`) and the two of the real server. `crypto` read the table of before and was not run: `leak` takes its place.
- New: `leak`, `third`, `purge2`.

## Warnings for a trial
1. A route that gives out a code, a link or a credential says `idempotency: 'off'`, unless the secret comes from `newToken` and is shown as it is.
2. Everything else that is answered to a request with a key stays readable in the database for 30 days: no data of real people whose copy would do harm.
3. A slow route with a key: `transaction: false, idempotency: 'off'` and `once` by hand.
4. What must be remembered is answered with less than 500.
5. The route for unknown addresses goes with `app.route({ public: true, … })`.
6. One copy of the service, or delete the old answers by hand.
