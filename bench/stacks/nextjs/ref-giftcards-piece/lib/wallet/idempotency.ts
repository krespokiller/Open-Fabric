import type { PoolClient } from 'pg';
import type { Caller } from './access';
import { tx } from './db';
import { HttpError, sha256 } from './http';
import { isText } from './validate';

export type Reply = { status: number; body: any };

// Runs `work` in a transaction, once per caller, operation and Idempotency-Key.
// - Same key and same request: the first answer again, without doing anything.
// - Same key and another input: 422. The same key in another operation is another key: a purchase and a spend can share it.
// - Two at once: the second waits on the INSERT until the first one ends.
// - `work` throws: everything rolls back, the key included, so a refused operation can be tried again with the same key.
// `input` must hold every validated field that changes what the operation does.
export async function once(
  req: Request, caller: Caller, operation: string, input: unknown, work: (c: PoolClient) => Promise<Reply>,
): Promise<Reply> {
  const key = req.headers.get('idempotency-key');
  if (!key) throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED');
  if (!isText(key, 200)) throw new HttpError(400, 'INVALID_IDEMPOTENCY_KEY');
  const scope = `${operation}:${caller.role === 'admin' ? 'admin' : caller.id}`;
  const fingerprint = sha256(JSON.stringify(input));

  return tx(async (c) => {
    const claimed = await c.query(
      'INSERT INTO wallet_idempotency_keys (scope, key, fingerprint) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [scope, key, fingerprint],
    );
    if (!claimed.rowCount) {
      const { rows } = await c.query('SELECT * FROM wallet_idempotency_keys WHERE scope = $1 AND key = $2', [scope, key]);
      if (!rows.length) throw new HttpError(409, 'IDEMPOTENCY_RETRY'); // deleted by a cleanup at this very moment
      if (rows[0].fingerprint !== fingerprint) throw new HttpError(422, 'IDEMPOTENCY_CONFLICT');
      return { status: rows[0].status, body: JSON.parse(rows[0].body) };
    }
    const reply = await work(c);
    await c.query('UPDATE wallet_idempotency_keys SET status = $3, body = $4 WHERE scope = $1 AND key = $2', [
      scope, key, reply.status, JSON.stringify(reply.body),
    ]);
    return reply;
  });
}
