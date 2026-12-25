import { createHash } from 'node:crypto';
import { inTransaction, type Db } from './db';
import { fail } from './fail';

const digest = (...parts: (string | Uint8Array)[]) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(`${part.length} `).update(part);
  return hash.digest('hex');
};

/**
 * Does `work` once for each `key` within a `scope` (whose the key is, and for what); the second time gives the answer of the first.
 * The key is stored in the same transaction as the work: both stay or neither does. Two at the same moment: the second waits for
 * the first. The same key with another `content` is refused. With `replay` false the second is refused too, and no answer is stored.
 */
export async function once(
  db: Db, scope: string, key: string, content: string | Uint8Array, work: () => Promise<Response>, replay = true,
): Promise<Response> {
  if (!inTransaction.has(db)) throw new Error('once needs the db of a transaction: app.transaction((db) => once(db, ...))');
  const [id, what] = [digest(scope, key), digest(content)];
  if (await db.run`insert into chassis_answers (id, content) values (${id}, ${what}) on conflict do nothing`) {
    const response = await work();
    const copy = response.clone();
    const body = replay ? Buffer.from(await copy.arrayBuffer()) : null;
    const headers = replay ? JSON.stringify([...copy.headers]) : null;
    await (response.status >= 500 // an answer of "not now" is not for ever
      ? db.run`delete from chassis_answers where id = ${id}`
      : db.run`update chassis_answers set status = ${copy.status}, headers = ${headers}, body = ${body} where id = ${id}`
    ).catch((error) => {
      if (error.code !== '25P02') throw error; // a query of the work had failed: there is nothing to remember
    });
    return response;
  }
  if (!replay) fail(409, 'idempotency_key_used', 'A request with this Idempotency-Key was already answered.');
  const kept = await db.oneOr404<{ content: string; status: number; headers: [string, string][]; body: Buffer<ArrayBuffer> }>`
    select content, status, headers, body from chassis_answers where id = ${id}`;
  if (kept.content !== what) fail(422, 'idempotency_key_reused', 'This Idempotency-Key was used for something else, or by somebody else. Use a new one.');
  return new Response(kept.body.length > 0 ? kept.body : null, { status: kept.status, headers: kept.headers });
}
