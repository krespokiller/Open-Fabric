// Each line under a @ts-expect-error is a mistake that must not compile. tsc fails if one of them does.
import { createApp, f, fail, sql, type Db } from '@/lib/chassis';
import { app } from '@/lib/app';
import { pool } from '@/lib/db';

export async function queries(db: Db, name: string, maybe: string | undefined) {
  // @ts-expect-error text glued by hand
  await db.rows('select * from t where name = ' + name);
  // @ts-expect-error a value that may be undefined
  await db.rows`select ${maybe}`;
  // @ts-expect-error a promise without await
  await db.rows`select ${db.first`select 1`}`;
  // @ts-expect-error an object: JSON.stringify it for a jsonb column
  await db.rows`select ${{ a: 1 }}`;
  const row = await db.first<{ n: number }>`select 1 as n`;
  // @ts-expect-error there may be no row
  row.n;
  const sure = row ?? fail(404, 'not_found', 'No.');
  sure.n.toFixed();
  // @ts-expect-error a row without a type gives nothing by itself
  (await db.oneOr404`select 1 as n`).n.toFixed();
  return sql`and ${name}`;
}

export const routes = [
  app.route({ public: true, handler: ({ user }) => {
    // @ts-expect-error in a public route there may be nobody
    return Response.json(user.id);
  } }),
  app.route({ body: { a: f.int(), b: f.optional(f.text()), c: f.oneOf('x', 'y'), d: f.optional(f.int(), 1) }, handler: ({ body, user }) => {
    const typed: { a: number; b: string | undefined; c: 'x' | 'y'; d: number } = body;
    user.id.trim();
    // @ts-expect-error not declared
    body.e;
    // @ts-expect-error may be missing
    body.b.length;
    return Response.json(typed);
  } }),
  app.route({ body: f.list(f.object({ n: f.int() })), handler: ({ body }) => Response.json(body[0].n.toFixed()) }),
  // @ts-expect-error the body was not declared
  app.route({ handler: ({ body }) => Response.json(body.a) }),
  // @ts-expect-error an answer is a Response
  app.route({ handler: () => ({ ok: true }) }),
  // @ts-expect-error a wrong option
  app.route({ idempotency: true, handler: () => Response.json(1) }),
];

// @ts-expect-error a user needs an id: the Idempotency-Key belongs to somebody
createApp({ pool, schema: [], authenticate: async () => ({ name: 'x' }) });
// Without `authenticate` there is no user, and every route has to say that it is open.
const open = createApp({ pool, schema: [] });
open.route({ public: true, handler: ({ user }) => Response.json(user satisfies null) });
// @ts-expect-error open without saying it
open.route({ handler: () => Response.json(1) });
// @ts-expect-error open to everybody, and closed to some
app.route({ public: true, allow: (user) => user.role === 'manager', handler: () => Response.json(1) });
app.route({ public: true, keyOwner: ({ user, request }) => user?.id ?? request.headers.get('x-api-key'), handler: () => Response.json(1) });

export async function pages(db: Db) {
  const { rows, next } = await db.page<{ id: number; name: string }>({ by: ['name', 'id'], after: undefined })`select id, name from t`;
  rows[0].name.trim();
  // @ts-expect-error there may be no more
  next.length;
  // @ts-expect-error an order by a column that is not in the row
  await db.page<{ id: number }>({ by: ['nme'] })`select id from t`;
}
