import { randomBytes } from 'node:crypto';
import { mayCreateCustomers } from './access';
import { pool } from './db';
import { HttpError, authenticate, json, readJson, route, sha256 } from './http';
import { textField } from './validate';

// The api key is shown only here: the database keeps its hash.
export const createCustomer = route(async (req) => {
  if (!mayCreateCustomers(await authenticate(req))) throw new HttpError(403, 'FORBIDDEN');
  const body = await readJson(req);
  const email = textField(body.email, 254, 'INVALID_EMAIL');
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new HttpError(422, 'INVALID_EMAIL');
  const name = textField(body.name, 200, 'INVALID_NAME');
  const apiKey = randomBytes(24).toString('hex');
  const { rows } = await pool.query(
    'INSERT INTO wallet_customers (email, name, api_key_hash) VALUES ($1, $2, $3) RETURNING id, email, name',
    [email, name, sha256(apiKey)],
  );
  return json({ ...rows[0], api_key: apiKey }, 201);
});
