import { createApiKey } from './auth';
import { pool } from './db';
import type { Fields } from './http';
import { email, text } from './validate';

export async function createCustomer(fields: Fields) {
  const { apiKey, hash } = createApiKey();
  const { rows } = await pool.query(
    'INSERT INTO customers (email, name, api_key_hash) VALUES ($1, $2, $3) RETURNING id, email, name',
    [email(fields, 'email'), text(fields, 'name', 200), hash],
  );
  return { ...rows[0], api_key: apiKey };
}
