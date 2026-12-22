import type { QueryResultRow } from 'pg';
import { pool } from '@/lib/db';

export type Column<Row> = { header: string; value: (row: Row) => unknown };

/** One field: quoted when needed (RFC 4180) and harmless when a spreadsheet opens it. */
export function csvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') return String(value);
  let text =
    value instanceof Date ? value.toISOString() : typeof value === 'object' ? JSON.stringify(value) : String(value);
  // A spreadsheet runs text that starts like a formula; the apostrophe stops it. Leading spaces do not
  // protect. Plain negative numbers stay as they are: pg returns numeric and bigint as strings.
  if (/^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",;\r\n\t]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The rows of a query, read in batches with a cursor: the result is never whole in memory. */
export async function* queryRows<Row extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  batchSize = 500,
): AsyncGenerator<Row> {
  const client = await pool.connect();
  let failure: Error | undefined;
  // Without a listener, losing the connection between two batches would stop the process.
  const onError = (error: Error) => { failure = error; };
  client.on('error', onError);
  try {
    await client.query('BEGIN READ ONLY');
    // A stalled download gives its connection back after a minute.
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '60s'");
    await client.query(`DECLARE export_rows NO SCROLL CURSOR FOR ${sql}`, params);
    for (;;) {
      const { rows } = await client.query<Row>(`FETCH ${Math.trunc(batchSize)} FROM export_rows`);
      yield* rows;
      if (rows.length < batchSize) return;
    }
  } finally {
    // Also runs when the reader leaves early.
    await client.query('ROLLBACK').catch((error) => { failure ??= error; });
    client.off('error', onError);
    client.release(failure);
  }
}

/**
 * Streams the rows as a CSV download, at the speed of the reader. Nothing is read before the
 * response starts, so check permissions and parameters before calling it. If a row fails halfway,
 * the download is cut and the browser reports it as failed.
 */
export function csvResponse<Row>(
  filename: string,
  columns: Column<Row>[],
  rows: AsyncIterable<Row> | Iterable<Row>,
): Response {
  const line = (values: unknown[]) => `${values.map(csvField).join(',')}\r\n`;

  async function* chunks() {
    // The byte order mark tells Excel that the file is UTF-8.
    let text = `\uFEFF${line(columns.map((column) => column.header))}`;
    for await (const row of rows) {
      text += line(columns.map((column) => column.value(row)));
      if (text.length > 16_384) {
        yield text;
        text = '';
      }
    }
    if (text) yield text;
  }

  const source = chunks();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        const { done, value } = await source.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      },
      // The client left: close the cursor and release its connection.
      async cancel() {
        await source.return(undefined);
      },
    },
    { highWaterMark: 0 },
  );

  const ascii = filename.replace(/[^\w.-]/g, '_');
  const utf8 = encodeURIComponent(filename.toWellFormed()).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
