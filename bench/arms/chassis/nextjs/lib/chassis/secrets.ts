import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/** What `once` has to know of a handler. `secret`: it made, hashed or checked one, so neither its answer nor a digest of what came is stored in clear.
 *  `keys`: those that can seal an answer, without hyphens; a query that has one stores it, and takes it out. */
export const newSeen = () => ({ secret: false, keys: new Set<string>() });
export const seen = new AsyncLocalStorage<ReturnType<typeof newSeen>>();
const noteSecret = () => { const now = seen.getStore(); if (now) now.secret = true; };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => {
    noteSecret();
    scrypt(password.normalize('NFC'), salt, 32, { N: 2 ** 14, r: 8, p: 5 }, (error, key) => (error ? reject(error) : resolve(key)));
  });

/** What to store in place of the password. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

/** When there is no such user pass undefined: it takes the same time, so nobody learns who has an account. */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [, salt = '', key = ''] = (stored ?? '').split(':');
  const derived = await derive(password, Buffer.from(salt, 'hex'));
  const expected = Buffer.from(key, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

/** Give `token` to the client once, and store only `hash`. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

/** In a handler it also says that there is a secret: the answer to an Idempotency-Key is not stored in clear. */
export function hashToken(token: string): string {
  noteSecret();
  return createHash('sha256').update(token).digest('hex');
}

/** Compares with a fixed secret (an API key of the environment) without telling how much of it was right. */
export const sameSecret = (given: string, secret: string | undefined): boolean =>
  !!secret && timingSafeEqual(Buffer.from(hashToken(given)), Buffer.from(hashToken(secret)));

/** The token of `Authorization: Bearer ...`, or null. */
export const bearer = (request: Request): string | null =>
  /^Bearer +(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null;
