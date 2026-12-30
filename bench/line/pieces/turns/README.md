# Turns

Two people press at the same time. Both read that one place is left, both are told yes, and there was one. It is seen by nobody until the day that it costs money, and it comes back in every new address, because each one has to remember to lock the right row.

Here it is solved once: **everything that writes goes through `turn`, and turns go one by one.** What is read inside a turn is still so when it is written. A turn takes some thousandths of a second, so one business does not notice the queue.

```ts
import { pool } from '@/lib/db';
import { tables, turn } from '@/turns/turns';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null); // what is slow, before the turn
  await tables(pool, SCHEMA);
  return turn(pool, async (db) => {
    const { rows } = await db.query('SELECT count(*)::int AS taken FROM seats WHERE trip = $1', [body.trip]);
    if (rows[0].taken >= 10) return problem(409, 'full'); // a refusal: nothing written in this turn stays
    await db.query('INSERT INTO seats (trip, person) VALUES ($1, $2)', [body.trip, body.person]);
    return Response.json({ ok: true }, { status: 201 });
  });
}
```

- **Read and decide inside, with `db`.** What was read outside, or with `pool`, may have changed. That goes too for who is calling, if they can be blocked, and for what happens by itself when its time comes.
- No `FOR UPDATE`, no `BEGIN` and no locks: they are not needed.
- A function that asks for a turn inside another turn joins it.
- If it throws or answers 400 or more, nothing is written. **What has to stay written although it is refused** goes in `stay((db) => db.query(...))`: a wrong code that counts, somebody who tried what they may not. Written with `db` as the rest, it disappears with the refusal, and a limit of five tries never arrives.
- Nothing slow inside: no calls to other services.
- What only looks, a list or a balance, does not need a turn.

## In a server that is already written

`node line/turns.mjs --project DIR` puts `pool.ts` where the server makes its pool: whoever takes a connection of its own waits for its turn. It is not in the line by default: in 24 servers it gave back 3 tests ([E79](../../../../experiments/E79-turns-that-a-program-puts-in/README.md)). Before using it, look for these, which were reproduced:

- A connection that is never given back, or that is kept to listen: every later write waits for ever.
- A turn that calls its own server, or that waits for something that another request is preparing: both wait for ever.
- Two connections asked for at the same time by one request: the second goes without a turn.
- A connection given back twice: an error that nobody receives.
- A `statement_timeout`: it also counts the wait for a turn of another process.

It does not cover what reads and then writes with `pool.query`, nor `connect` with a function.
