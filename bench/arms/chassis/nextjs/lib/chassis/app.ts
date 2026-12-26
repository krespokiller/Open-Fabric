import type { Pool } from 'pg';
import { boot, makeDb, preparePool, transaction, type Db, type Isolation, Turns, type Step } from './db';
import { Fail, fail, toFail, type Constraints } from './fail';
import { f, Invalid, type Clean, type Field, type Shape } from './fields';
import { once } from './once';
import { newSeen, seen } from './secrets';

type Someone = { id: string | number } | null;

export interface AppOptions<User extends Someone> {
  pool: Pool;
  schema: readonly Step[]; // the steps that build the database, in order: add at the end, and never change one that has run
  authenticate?: (request: Request, db: Db) => Promise<User | null>; // without it every route says `public: true`. Two people never have the same `id`, also from two tables
  constraints?: Constraints; // what to answer when a constraint, by its name, refuses a write
  onFail?: (failure: Fail) => Response; // changes the shape, the codes or the statuses of every error
}

export interface Context<User, Params, Query, Body> {
  request: Request; db: Db; user: User;
  params: Params; query: Query; body: Body;
  afterCommit: (work: () => unknown) => void; // runs when the data are safe, after the answer. For what is outside the database: an email, a call
}

export interface RouteOptions<User, Public extends boolean, Params extends Shape, Query extends Shape, Body extends Shape | Field<any> | undefined> {
  public?: Public; // open to anybody
  allow?: Public extends true ? never : (user: NonNullable<User>) => boolean; // false: a 403. It does not go with `public`
  params?: Params;
  query?: Query;
  body?: Body;
  maxBodyBytes?: number; // 1 MB unless you say otherwise, also for what is read from `request`
  idempotency?: 'required' | 'off'; // by default the header Idempotency-Key is obeyed when it comes
  /** Whose the key is, when it is not `user`: the API key of a partner, for example. Only the owner gets the first answer again. With nobody
   *  (no user, or null or '' here) a repeated key is a 409: the work is not done twice, and the answer is given to no one. */
  keyOwner?: (caller: { request: Request; user: Public extends true ? User | null : User }) => string | null;
  transaction?: Isolation | false; // by default 'serializable', and a GET only reads. False: each query by itself
  handler: (context: Context<Public extends true ? User | null : User, Clean<Params>, Clean<Query>, Clean<Body>>) => Response | Promise<Response>;
}

const KEY_BY_HAND = "with `transaction: false` write also `idempotency: 'off'`, and in the handler `return app.transaction((db) => once(db, 'pay ' + user.id, request.headers.get('idempotency-key'), JSON.stringify(body), async () => { ...; return Response.json(...); }))`";
const defaultOnFail = ({ status, code, message, fields }: Fail) => Response.json({ error: { code, message, fields } }, { status });

export function createApp<User extends Someone = null>({ pool, schema, authenticate, constraints = {}, onFail = defaultOnFail }: AppOptions<User>) {
  preparePool(pool);
  const shared = { pool, constraints, all: new Turns(), route: new Turns() };

  let booted: Promise<void> | undefined;
  let nextPurge = 0;
  const ready = async () => {
    await (booted ??= boot(pool, schema).catch((error) => {
      booted = undefined; // the next request tries again
      throw error;
    }));
    if (Date.now() < nextPurge) return;
    nextPurge = Date.now() + 3_600_000;
    pool.query("delete from chassis_answers where id in (select id from chassis_answers where created_at < now() - interval '30 days' limit 10000 for update skip locked)")
      .then(({ rowCount }) => { if (rowCount === 10_000) nextPurge = 0; }) // there are more: the next request goes on
      .catch((error) => console.error('old answers not deleted:', error.message));
  };

  function route<Public extends boolean = false, Params extends Shape = {}, Query extends Shape = {}, Body extends Shape | Field<any> | undefined = undefined>(
    spec: RouteOptions<User, Public, Params, Query, Body> & ([User] extends [null] ? { public: true } : {}),
  ) {
    if (spec.transaction === false && spec.idempotency === 'required') throw new Error(`idempotency needs the transaction: ${KEY_BY_HAND}`);
    if (!spec.public && !authenticate) throw new Error('createApp has no `authenticate`, so nobody can be told apart: write `public: true` in the route, or add it');
    if (spec.public && spec.allow) throw new Error('`public: true` opens the route to everybody and `allow` would close it only to some: take one of the two away');
    const own = { ...shared, route: new Turns() };
    return async (request: Request, context?: { params: Promise<any> }): Promise<Response> => {
      const { pathname, search, searchParams } = new URL(request.url);
      const max = spec.maxBodyBytes ?? 1024 * 1024;
      let raw: Promise<Buffer<ArrayBuffer>> | undefined;
      const read = () => (raw ??= readBody(request, max));
      // Each one who asks gets a whole request, whose body is read when somebody wants it.
      const copy = () => new Request(request.url, { method: request.method, headers: request.headers, duplex: 'half', body: request.body && new ReadableStream({
        async pull(controller) { controller.enqueue(new Uint8Array(await read())); controller.close(); },
      }, { highWaterMark: 0 }) } as RequestInit);
      try {
        const reading = request.method === 'GET' || request.method === 'HEAD';
        await ready();
        const user = authenticate ? await authenticate(copy(), makeDb(pool)[0]).catch(nobodyIf404) : null;
        if (!user && !spec.public) fail(401, 'unauthenticated', 'Say who you are.');
        if (user && spec.allow && !(spec.allow as (user: User) => boolean)(user)) fail(403, 'forbidden', 'You may not do this.');

        const params = spec.params ? readParams(spec.params, (await context?.params) ?? {}) : {};
        const query = check(f.object(spec.query ?? {}), fromUrl(searchParams), true);
        const key = reading || spec.idempotency === 'off' ? null : request.headers.get('idempotency-key');
        if (spec.idempotency === 'required' && !key) fail(400, 'idempotency_key_required', 'Send the header Idempotency-Key.');
        // To ignore the key would be to do twice what the caller believes is done once.
        if (key && spec.transaction === false) {
          console.error(`${request.method} ${pathname} refused an Idempotency-Key: ${KEY_BY_HAND}`);
          fail(400, 'idempotency_key_refused', 'This address does not take an Idempotency-Key. Send the request without it.');
        }
        // The body comes after all that can be refused without it, and before any transaction: who sends slowly holds nothing.
        const bytes = await read();
        const body = spec.body ? check(isField(spec.body) ? spec.body : f.object(spec.body), parseJson(bytes.toString('utf8'))) : undefined;
        const owner = spec.keyOwner ? spec.keyOwner({ request: copy(), user } as any) || null : user && `user ${user.id}`;

        let later: (() => unknown)[] = [];
        const handle = async (db: Db) => {
          later = []; // it may be the second time
          const run = async () => spec.handler({ request: copy(), db, user, params, query, body, afterCommit: (work: () => unknown) => later.push(work) } as any);
          if (!key) return run();
          const content = Buffer.concat([Buffer.from(`${search}\n${spec.keyOwner ? '' : looks(user)}\n`), bytes]);
          return once(db, JSON.stringify([owner, request.method, pathname]), key, content, run, owner !== null);
        };
        const response = spec.transaction === false
          ? await seen.run(newSeen(), () => handle(makeDb(pool)[0]))
          : await transaction(own, spec.transaction ?? (reading ? 'read only' : 'serializable'), handle);

        if (spec.transaction !== false && response.status >= 500) {
          later = [];
          console.error(`${request.method} ${pathname} answered ${response.status}: nothing that it wrote was kept, and its afterCommit does not run`);
        }
        for (const work of later) {
          void Promise.resolve().then(work).catch((error) => console.error(`afterCommit of ${request.method} ${pathname}:`, error));
        }
        const answer = new Response(response.body, response);
        if (!answer.headers.has('cache-control')) answer.headers.set('cache-control', 'no-store');
        return answer;
      } catch (error) {
        if (Object(error).code === '42P01') booted = undefined; // a table is gone: perhaps the database is another, still empty
        const failure = onFail(toFail(error, constraints, `${request.method} ${pathname}`));
        const answer = new Response(failure.body, failure);
        // What was not read would hang the next request of the connection. A little is no harm: Node reads it and drops it.
        const isLong = request.body && !(Number(request.headers.get('content-length') ?? Infinity) <= 64 * 1024);
        if (isLong && !(await raw?.catch(() => null))) answer.headers.set('connection', 'close');
        return answer;
      }
    };
  }

  return {
    route,
    /** For the address that says whether the service works: `export const GET = app.health`. Without a database or its tables, it is an error. */
    health: (route as Function)({ public: true, handler: async ({ db }: { db: Db }) => {
      if ((await db.run`select 1 from chassis_steps`) >= schema.length) return Response.json({ ok: true });
      booted = undefined; // an older database was put in its place: the next request does the steps that it lacks
      fail(503, 'busy', 'The tables are not all there yet.');
    } }) as (request: Request) => Promise<Response>,
    /** A transaction of your own, for scripts and for routes with `transaction: false`. Never inside another one. */
    transaction: async <T>(work: (db: Db) => Promise<T>, isolation: Isolation = 'serializable'): Promise<T> => {
      await ready();
      return transaction(shared, isolation, work);
    },
  };
}

/** An `authenticate` that uses oneOr404 means nobody. */
const nobodyIf404 = (error: unknown) => (error instanceof Fail && error.status === 404 ? null : Promise.reject(error));

/** Tells apart two people with the same id, from two tables. Without numbers and dates: a balance changes, and the person is the same. */
const looks = (user: Someone) =>
  JSON.stringify(Object.entries(user ?? {}).map(([name, value]) => [name, /string|boolean/.test(typeof value) ? value : null]));

const isField = (body: Shape | Field<any>): body is Field<any> => typeof body.read === 'function';

function check<T>(field: Field<T>, value: unknown, inUrl = false, inPath = false): T {
  try {
    return field.read(value, inUrl);
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    if (inPath) fail(404, 'not_found', 'Not found.'); // an id that cannot exist is an id that does not exist
    const [[name, message]] = Object.entries(error.fields);
    fail(400, 'invalid_input', `${name || 'The body'} ${message}.`, error.fields);
  }
}

function readParams(shape: Shape, given: Record<string, unknown>) {
  const missing = Object.keys(shape).find((name) => !(name in given));
  if (missing) throw new Error(`params.${missing} is not in the path. The folders of this route give: ${Object.keys(given).join(', ') || 'nothing'}. The name must be that of the [folder].`);
  return check(f.object(shape), given, true, true);
}

const fromUrl = (search: URLSearchParams) =>
  Object.fromEntries([...search.keys()].map((name) => [name, search.getAll(name).length > 1 ? search.getAll(name) : search.get(name)]));

function parseJson(raw: string): unknown {
  try {
    return raw.trim() === '' ? {} : JSON.parse(raw);
  } catch {
    fail(400, 'invalid_json', 'The body is not valid JSON.');
  }
}

/** The body. It stops at the limit, before reading anything if the length was announced. */
async function readBody(request: Request, max: number): Promise<Buffer<ArrayBuffer>> {
  const tooLong = () => fail(413, 'body_too_large', `The body may have at most ${max} bytes.`);
  if (Number(request.headers.get('content-length')) > max) tooLong();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const chunk of (request.body as AsyncIterable<Uint8Array> | null) ?? []) {
      if ((size += chunk.length) > max) tooLong();
      chunks.push(chunk);
    }
  } catch (error) {
    throw error instanceof Fail ? error : new Fail(400, 'body_incomplete', 'The body stopped half way.');
  }
  return Buffer.concat(chunks);
}
