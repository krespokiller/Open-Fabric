import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pool } from './db';

export type Role = 'admin' | 'courier';
export type Caller = { role: 'admin'; id: null } | { role: 'courier'; id: string };

const sha256 = (value: string) => createHash('sha256').update(value).digest();

// Only the hash is stored: whoever reads the database cannot act as a courier.
export function createApiKey() {
  const apiKey = randomBytes(32).toString('base64url');
  return { apiKey, hash: sha256(apiKey) };
}

export async function identify(authorization: string | null): Promise<Caller | null> {
  const key = /^Bearer +(.+)$/i.exec(authorization ?? '')?.[1];
  if (!key) return null;
  const hash = sha256(key);
  const adminKey = process.env.ADMIN_KEY;
  if (adminKey && timingSafeEqual(hash, sha256(adminKey))) return { role: 'admin', id: null };
  const { rows } = await pool.query('SELECT id FROM couriers WHERE api_key_hash = $1', [hash]);
  return rows[0] ? { role: 'courier', id: rows[0].id } : null;
}
