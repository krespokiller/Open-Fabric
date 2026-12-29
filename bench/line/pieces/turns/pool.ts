// Whoever takes a connection of its own to write (`pool.connect()`) waits for its turn, and gives it back with `release()`.
// It is for a server that is already written: `node line/turns.mjs --project DIR` puts it in. Why it is needed: README.md
import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool } from 'pg';

type Turn = { held: boolean };
const mine = new AsyncLocalStorage<Turn>(); // the turn that this request already has: what it opens inside does not wait for itself
const NUMBER = 7205302; // the same for every process that uses this database
const done = Symbol.for('of.turns');
const proto = Pool.prototype as any;

if (!proto[done]) {
  proto[done] = true;
  const connect = proto.connect;
  let last: Promise<unknown> = Promise.resolve(); // in this process they queue here, so that those who wait hold no connection

  proto.connect = function (this: any, cb?: unknown) {
    // With a function it is `pool.query`: one single statement, which is alone by itself.
    if (cb || mine.getStore()?.held) return connect.call(this, cb);
    const turn: Turn = { held: true };
    mine.enterWith(turn);
    const before = last; let next!: () => void;
    last = new Promise<void>((go) => { next = go; });
    const leave = () => { if (turn.held) { turn.held = false; next(); } };
    return before.then(async () => {
      let client: any;
      try { client = await connect.call(this); } catch (e) { leave(); throw e; }
      const release = client.release;
      // The database keeps the turn too, for when there are several processes.
      try { await client.query('SELECT pg_advisory_lock($1)', [NUMBER]); } catch (e) { release.call(client, true); leave(); throw e; }
      client.release = (broken?: unknown) => {
        client.release = release;
        if (broken) { release.call(client, broken); leave(); return; } // the connection is closed, and with it the turn
        client.query('SELECT pg_advisory_unlock($1)', [NUMBER]).then(() => release.call(client), () => release.call(client, true)).finally(leave);
      };
      return client;
    });
  };
}
