import { createHash } from 'node:crypto';
import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '@/lib/db';

/** A 400 for the caller: invalid limit or cursor. */
export class PageError extends Error {
  readonly status = 400;
  toResponse(): Response {
    return Response.json({ error: this.message }, { status: this.status });
  }
}

export type PageRequest = { limit: number; cursor: string | null };
export type Page<Row> = { items: Row[]; nextCursor: string | null };

/** Reads ?limit= and ?cursor= from the URL. */
export function pageRequest(url: string, { defaultLimit = 20, maxLimit = 100 } = {}): PageRequest {
  const query = new URL(url).searchParams;
  const limit = query.get('limit') ?? String(defaultLimit);
  if (!/^[1-9]\d{0,8}$/.test(limit) || Number(limit) > maxLimit) {
    throw new PageError(`limit must be an integer from 1 to ${maxLimit}`);
  }
  return { limit: Number(limit), cursor: query.get('cursor') };
}

export type Sort = {
  /** Columns of the query result, none of them nullable. The last one must be unique, such as the id. */
  columns: { name: string; type: 'timestamptz' | 'date' | 'bigint' | 'integer' | 'numeric' | 'uuid' | 'text' }[];
  /** One direction for all the columns, so that one index can serve the page. */
  direction: 'asc' | 'desc';
};

/**
 * One page of a SELECT written without ORDER BY or LIMIT. The next page starts after the values of
 * the last row, not at a position: rows added or deleted meanwhile neither repeat nor hide others.
 * `sql` and `sort` are code: never build them from user input. Values go in `params`.
 */
export async function paginate<Row extends QueryResultRow>(
  options: { sql: string; params?: unknown[]; sort: Sort; page: PageRequest },
  client?: PoolClient,
): Promise<Page<Row>> {
  const { sql, params = [], sort, page } = options;
  const names = sort.columns.map(({ name }) => `q."${name.replaceAll('"', '""')}"`);
  const order = sort.direction === 'desc' ? 'DESC' : 'ASC';
  // Ties a cursor to its order: one from another list is refused instead of giving a strange page.
  const tag = createHash('sha256').update(JSON.stringify(sort)).digest('base64url').slice(0, 8);
  const after = page.cursor === null ? null : decode(page.cursor, tag, names.length);

  const values = [...params, page.limit + 1, ...(after ?? [])];
  const marks = sort.columns.map(({ type }, i) => `$${params.length + 2 + i}::${type}`);
  const where = after ? `WHERE (${names.join(', ')}) ${order === 'DESC' ? '<' : '>'} (${marks.join(', ')})` : '';
  // The position travels as text made by PostgreSQL: a JavaScript Date would lose the microseconds.
  const text = `SELECT q.*, ARRAY[${names.map((name) => `${name}::text`).join(', ')}] AS "__position"
    FROM (${sql}) q ${where}
    ORDER BY ${names.map((name) => `${name} ${order}`).join(', ')} LIMIT $${params.length + 1}`;

  let rows: (Row & { __position: (string | null)[] })[];
  try {
    ({ rows } = await (client ?? pool).query(text, values));
  } catch (error) {
    // Class 22 is "data exception": the cursor was altered and its values do not fit the types.
    if (after && String((error as { code?: string }).code).startsWith('22')) throw new PageError('Invalid cursor');
    throw error;
  }

  const more = rows.length > page.limit;
  const items = rows.slice(0, page.limit).map(({ __position, ...row }) => {
    if (__position.includes(null)) throw new Error('paginate: a sort column is null, and its rows would be lost');
    return row as unknown as Row;
  });
  const last = rows[page.limit - 1];
  return { items, nextCursor: more ? encode(tag, last.__position as string[]) : null };
}

function encode(tag: string, position: string[]): string {
  return Buffer.from(JSON.stringify([tag, ...position])).toString('base64url');
}

function decode(cursor: string, tag: string, length: number): string[] {
  try {
    const [found, ...position]: unknown[] = JSON.parse(Buffer.from(cursor, 'base64url').toString());
    if (found === tag && position.length === length && position.every((value) => typeof value === 'string')) {
      return position as string[];
    }
  } catch {
    // Not a cursor: same answer as an altered one.
  }
  throw new PageError('Invalid cursor');
}
