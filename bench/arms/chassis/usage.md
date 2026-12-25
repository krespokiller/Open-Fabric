# How to use the chassis

`lib/chassis/` is a library: import from `@/lib/chassis`, and do not edit it. Names, routes, tables, answers and rules are yours.

**1. `lib/app.ts`, once.**

```ts
import { bearer, createApp, hashToken } from '@/lib/chassis';
import { pool } from '@/lib/db';

export const app = createApp({
  pool,
  // Each step runs once per database, on the first request. Never change one: add new steps at the end.
  schema: [
    `create table users (id uuid primary key default gen_random_uuid(), role text not null, token_hash text unique);
     create table boats (id uuid primary key default gen_random_uuid(), owner_id uuid not null references users,
       name text not null constraint boats_name_once unique, seats integer not null, sold integer not null default 0);`,
    // async (db) => { ... }   a step with a hash, or with anything from process.env
  ],
  // Who is it? null: nobody. The `id` is unique also between two tables of users ('staff-1').
  // Without `authenticate`, every route says `public: true`.
  authenticate: async (request, db) => {
    const token = bearer(request);
    if (!token) return null;
    return (await db.first<{ id: string; role: string }>`
      select id, role from users where token_hash = ${hashToken(token)}`) ?? null;
  },
  constraints: { boats_name_once: [409, 'name_taken', 'That name is taken.'] },
  // onFail: ({ status, code, message, fields }) => Response.json({ ... }, { status }),   other shape, codes or statuses
});
```

**2. A route, complete.** `app/boats/[id]/seats/route.ts`

```ts
import { app } from '@/lib/app';
import { f, fail } from '@/lib/chassis';

export const POST = app.route({
  allow: (user) => user.role === 'skipper',         // otherwise 403
  params: { id: f.uuid() },                          // the name of the folder; malformed: 404
  body: { seats: f.int({ min: 1, max: 20 }), note: f.optional(f.text({ max: 200 })) }, // malformed: 400
  handler: async ({ db, user, params, body, afterCommit }) => {
    const boat = await db.oneOr404<{ seats: number; sold: number }>`
      select seats, sold from boats where id = ${params.id} and owner_id = ${user.id}`;
    if (boat.sold + body.seats > boat.seats) fail(409, 'full', 'There are not so many seats.');
    const sold = await db.first<{ sold: number }>`
      update boats set sold = sold + ${body.seats} where id = ${params.id} returning sold`;
    afterCommit(() => console.log('here an email would go out'));
    return Response.json(sold, { status: 201 });
  },
});
```

**What you no longer write:** transactions, locks, retries, 401, parsing, `Idempotency-Key`, catching errors.

**What is still yours:** `and owner_id = ${user.id}` in every query, naming the columns that go out, limit and order of lists, the rules.

## Know this

- The handler is one transaction. **`fail()` or any exception undoes everything; returning an answer keeps what was written**, also an error answer (to count failed attempts, return it).
- **The handler can run more than once.** Change nothing outside the database in it: use `afterCommit`, and there `app.transaction`, because `db` is closed.
- Several lines: `for (const item of items) { await ... }`, not `forEach` nor `Promise.all`.
- Only `db`, never `pool` nor `app.transaction`, inside a handler. Do not catch database errors: `on conflict do nothing returning`, a name in `constraints`, or `savepoint`.
- Slow work (a password, an outside service, a report over 10 s) goes with `transaction: false`.
- `public: true` opens a route to everybody; there `user` may be null, and `allow` does not apply.
- `db.rows` all, `db.first` one or undefined, `db.oneOr404`, `db.run` how many it touched. Say the type of the row.
- `${}` is always a value: never inside quotes, never a column. For SQL use `sql`: `${city ? sql`and city = ${city}` : sql``}`, `order by ${byName ? sql`name` : sql`price`}`. To change only what came: `note = ${body.note === undefined ? sql`note` : body.note}`. If PostgreSQL cannot tell its type: `${value}::text`. JSON: `${JSON.stringify(value)}`.
- `bigint`, `numeric`, `sum` and `count` are numbers; `date` is `'2025-12-31'`, `time` is `'09:30'`; `timestamptz` is a `Date`.

## Fields

`f.text({ min, max, trim })`, `int`, `number({ min, max, decimals })`, `bool`, `oneOf('a', 'b')`, `email`, `uuid`, `date`, `time`, `instant`, `list(field, { min, max })`, `object({})`, `matching(/^\d{5}$/, 'must be five digits')`. `optional(field, value)` may be missing, `nullable(field)` may be null, `text({ min: 0 })` may be empty. Your own: `f.custom((value) => ... or invalid('must be ...'))`. The same in `params`, `query` and `body`. Undeclared fields are ignored. By default a text has at most 10,000 characters, a list 100 items, a body 1 MB (`maxBodyBytes`).

## Helpers

- `hashPassword`, `verifyPassword(password, hash | undefined)`, `newToken()` gives `token` (for the client) and `hash` (for the table), `sameSecret(given, process.env.KEY)`.
- `percentOf(cents, 21)`, `localDay(date, zone)`, `localTime(date, zone)`, `instantAt(day, '09:00', zone)`, `addDays(day, 1)`. `contains(text)` for `ilike`.

## Stepping past a piece

| Not wanted | Instead |
| --- | --- |
| The transaction | `transaction: false`, and `app.transaction(async (db) => ...)` around what goes together |
| Its isolation (many at once on one table) | `transaction: 'read committed'`, and lock yourself: `for update` |
| The key | `idempotency: 'off'` or `'required'`. By hand: `app.transaction((db) => once(db, 'gateway', event.id, '', work))` |
| The key belongs to `user` | `keyOwner: ({ request }) => ...`, the API key of a partner. `() => 'guests'`: whoever has the key gets the answer. With no owner, a repeated key is a 409 |
| JSON body | leave out `body` and read `request` (catch what is malformed) |
| `authenticate` | `public: true`, and look in the handler |
| The queries | `db.client.query(text, values)` |
| HTML for unknown addresses | `app/[...rest]/route.ts` with a `fail(404, ...)` for each method |
| All of it | an ordinary Next.js route |
