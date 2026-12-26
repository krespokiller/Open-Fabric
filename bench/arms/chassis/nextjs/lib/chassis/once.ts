import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { inTransaction, type Db } from './db';
import { fail } from './fail';
import { newSeen, seen } from './secrets';

const digest = (...parts: (string | Uint8Array)[]) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(`${part.length} `).update(part);
  return hash.digest('hex');
};
/** A UUID made at random, which nobody guesses. One made of a number, or written by hand, has few different digits or no letter. */
const isRandom = (key: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key) && /[a-f]/.test(key) && new Set(key).size > 9;
const lock = (id: string, key: string) => createHmac('sha256', key).update(id).digest();

/**
 * Does `work` once for each `key` within a `scope` (whose the key is, and for what); the second time gives the first answer, or a 422 if
 * the `content` is another. Two at the same moment: the second waits. The key is stored in the transaction of the work: both stay or neither.
 * If `work` handled a secret (see `seen`), the answer is sealed with the key, which is not stored; and if the key can be guessed or was in a
 * query, it is not stored, and the second time is a 409; so it is always with `replay` false. The transaction must return this answer: a 5xx undoes it.
 */
export async function once(db: Db, scope: string, key: string | null, content: string | Uint8Array, work: () => Promise<Response>, replay = true): Promise<Response> {
  if (!inTransaction.has(db)) throw new Error('once needs the db of a transaction: app.transaction((db) => once(db, ...))');
  if (!key) return work();
  const id = digest(scope, key);
  const what = `sha256:${digest(key, content)}`;
  if (await db.run`insert into chassis_answers (id, content) values (${id}, '') on conflict do nothing`) {
    const now = seen.getStore() ?? newSeen();
    const bare = key.toLowerCase().replaceAll('-', '');
    if (isRandom(key.toLowerCase())) now.keys.add(bare);
    const response = await seen.run(now, work);
    if (!replay || response.status >= 500) return response; // the transaction undoes a 5xx, and the key with it
    const copy = response.clone();
    const [headers, body] = [JSON.stringify([...copy.headers]), Buffer.from(await copy.arrayBuffer())];
    // Without a key to seal with, not even the digest is kept: a password in the content could be guessed from it.
    const [asked, text, bytes] = !now.secret ? [what, headers, body] : now.keys.has(bare) ? [what, null, seal(lock(id, key), headers, body)] : ['', null, null];
    await db.run`update chassis_answers set content = ${asked}, status = ${copy.status}, headers = ${text}::jsonb, body = ${bytes} where id = ${id}`.catch((error) => {
      if (error.code !== '25P02') throw error; // a query of the work had failed: there is nothing to remember
    });
    return response;
  }
  let { content: asked, status, headers, body } = await db.oneOr404<{ content: string; status: number | null; headers: [string, string][] | null; body: Buffer | null }>`
    select content, status, headers, body from chassis_answers where id = ${id}`;
  if (asked && asked !== what) fail(422, 'idempotency_key_reused', 'This Idempotency-Key was used for something else, or by somebody else. Use a new one.');
  if (!status) fail(409, 'idempotency_key_used', 'This was already done with this Idempotency-Key, and its answer cannot be given again.');
  if (!headers && body) [headers, body] = unseal(lock(id, key), body);
  if (!headers) fail(409, 'idempotency_key_used', 'This was already done with this Idempotency-Key. It had a secret, which is shown only once.');
  return new Response(body?.length ? new Uint8Array(body) : null, { status, headers });
}

function seal(secret: Buffer, headers: string, body: Buffer, iv = randomBytes(12)): Buffer {
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  return Buffer.concat([iv, cipher.update(JSON.stringify([headers, body.toString('base64')])), cipher.final(), cipher.getAuthTag()]);
}

function unseal(secret: Buffer, box: Buffer): [[string, string][], Buffer] {
  const decipher = createDecipheriv('aes-256-gcm', secret, box.subarray(0, 12)).setAuthTag(box.subarray(-16));
  const [headers, body] = JSON.parse(Buffer.concat([decipher.update(box.subarray(12, -16)), decipher.final()]).toString());
  return [JSON.parse(headers), Buffer.from(body, 'base64')];
}
