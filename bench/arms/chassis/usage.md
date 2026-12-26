# How to use the chassis

Do not edit `lib/chassis/`.

**1. `lib/app.ts`**

```ts
import { bearer, createApp, hashToken } from '@/lib/chassis';
import { pool } from '@/lib/db';

export const app = createApp({
  pool,
  // Never change a step: add new ones at the end.
  schema: [
    `create table users (id uuid primary key default gen_random_uuid(), role text not null, token_hash text unique);
     create table boats (id uuid primary key default gen_random_uuid(), owner_id uuid not null references users,
       name text constraint boats_name_once unique, seats integer not null, sold integer not null default 0);`,
    // or async (db) => { ... }, for a hash or process.env
  ],
  // null: nobody. The `id` is unique also between two tables of users ('staff-1'). With `public: true`, `user` may be null.
  authenticate: async (request, db) => {
    const token = bearer(request);
    return token ? db.oneOr404<{ id: string; role: string }>`select id, role from users where token_hash = ${hashToken(token)}` : null;
  },
  constraints: { boats_name_once: [409, 'name_taken', 'That name is taken.'] },
  // onFail: ({ status, code, message, fields }) => Response.json({ ... }, { status }),   another shape
});
```

**2. A route.** `app/boats/[id]/seats/route.ts`

```ts
import { app } from '@/lib/app';
import { f, fail } from '@/lib/chassis'; // and once, sql

export const POST = app.route({
  allow: (user) => user.role === 'skipper',
  params: { id: f.uuid() },
  body: { seats: f.int({ min: 1, max: 20 }) },
  handler: async ({ db, user, params, body, afterCommit }) => {
    const boat = await db.oneOr404<{ seats: number; sold: number }>`
      select seats, sold from boats where id = ${params.id} and owner_id = ${user.id}`;
    if (boat.sold + body.seats > boat.seats) fail(409, 'full', 'No room.');
    const sold = await db.first<{ sold: number }>`
      update boats set sold = sold + ${body.seats} where id = ${params.id} returning sold`;
    afterCommit(() => console.log('an email'));
    return Response.json(sold, { status: 201 });
  },
});
```

**3. A slow route** (an outside service, a report over 10 s). Without `'off'` and `once`, it refuses an `Idempotency-Key`:

```ts
export const POST = app.route({
  transaction: false, idempotency: 'off', body: { cents: f.int({ min: 1 }) },
  handler: async ({ request, user, body }) => {
    const key = request.headers.get('idempotency-key');
    const { ref } = await gateway.pay(body.cents, key); // runs again at a repetition: give it the key
    return app.transaction((db) => once(db, `pay ${user.id}`, key, JSON.stringify(body), async () => { // for whom, key, content
      await db.run`insert into payments (user_id, ref) values (${user.id}, ${ref})`;
      return Response.json({ ref }, { status: 201 });
    }));
  },
});
```

**4. `app/health/route.ts`:** `export const GET = app.health;`

**Do not write** transactions, locks, retries, 401 nor parsing. **Yours:** `and owner_id = ${user.id}` in every query, the columns that go out, the order of lists.

## Know this

- The handler is one transaction. **`fail()`, an exception or a returned 5xx undoes everything, without `afterCommit`. Returning less than 500 keeps what was written**: return a 4xx to count failed attempts.
- **The handler can run more than once.** What is outside the database goes in `afterCommit`, with `app.transaction` and not `db`.
- **A GET only reads.** One that writes needs `transaction: 'serializable'`.
- Loop with `for (const item of items)`, not `forEach` nor `Promise.all`.
- Only `db`, never `pool` nor `app.transaction`, inside a handler. Do not catch database errors: `on conflict do nothing returning`, or a name in `constraints`.
- A password to store: `hashPassword` before the first query.
- To check a signature, `authenticate` reads the raw body: `await request.bytes()`.
- A repeated `Idempotency-Key` gets the first answer. Answers are stored in clear for 30 days. **Pass every code that you hand out through `hashToken`** (`newToken` and `hashPassword` do it): then the answer is sealed with the key, if that is a random UUID that you do not store, or the repetition is a 409.
- A list that grows goes in pages; `next` is the `after` of the next one, or null:
  ``const { rows, next } = await db.page<Boat>({ by: ['name', 'id'], after: query.after, size: 50 })`select id, name from boats` ``, with `query: { after: f.optional(f.text()) }`.
  `by`: columns of the select, never null, the last one unique; `next` shows them. Also `desc: true`. The whole list: `db.rows`. In another format, write the `limit`, and say when there is more.
- `${}` is always a value: never inside quotes, never a column. For those, `sql`: `${city ? sql`and city = ${city}` : sql``}`, `order by ${byName ? sql`name` : sql`price`}`. To change only what came: `note = ${body.note === undefined ? sql`note` : body.note}`. JSON: `${JSON.stringify(value)}`.
- `bigint`, `numeric`, `sum` and `count` are numbers; `date` is `'2025-12-31'`, `time` is `'09:30'`; `timestamptz` is a `Date`.

## Fields

`f.text({ min, max, trim })`, `int`, `number({ min, max, decimals })`, `bool`, `oneOf('a', 'b')`, `email`, `uuid`, `date`, `time`, `instant`, `list(field, { min, max })`, `object({})`, `matching(/^\d{5}$/, 'must be five digits')`. `optional(field, value)` may be missing, `nullable(field)` may be null, `text({ min: 0 })` may be empty. Your own: `f.custom((value) => ... or invalid('must be ...'))`. Undeclared fields are ignored. By default a text has at most 10,000 characters, a list 100 items, a body 1 MB (`maxBodyBytes`).

## Helpers

- `hashPassword`, `verifyPassword(password, hash | undefined)`, `newToken()` gives `token` (for the client) and `hash` (for the table), `sameSecret(given, process.env.KEY)`.
- `percentOf(cents, 21)`, `localDay(date, zone)`, `localTime(date, zone)`, `instantAt(day, '09:00', zone)`, `addDays(day, 1)`. `contains(text)` for `ilike`.

## Instead

| Not wanted | Instead |
| --- | --- |
| Serializable | `transaction: 'read committed'`, and lock yourself: `for update` |
| The key | `idempotency: 'off'` or `'required'`. For a webhook, `once` with `event.id` |
| The key belongs to `user` | `keyOwner: ({ request }) => ...`. With none, a repeated key is a 409 |
| JSON body | leave out `body` and read `request`, and catch what is malformed |
| The queries | `db.client.query(text, values)` |
| HTML for unknown addresses | `app/[...rest]/route.ts`: `GET = app.route({ public: true, handler: () => fail(404, 'not_found', 'No.') })`, and so each method |
