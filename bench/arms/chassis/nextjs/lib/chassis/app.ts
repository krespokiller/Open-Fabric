import type { ReadableStream } from 'node:stream/web';
import type { Pool } from 'pg';
import { boot, makeDb, preparePool, transaction, type Db, type Isolation, Turns, type Step } from './db';
import { Fail, fail, toFail, type Constraints } from './fail';
import { f, Invalid, type Clean, type Field, type Shape } from './fields';
import { once } from './once';

type Someone = { id: string | number } | null;

export interface AppOptions<User extends Someone> {
  pool: Pool;
  /** The steps that build the database, in order. Add at the end; never change one that has run. */
  schema: readonly Step[];
  /** Who sends the request, or null. Without it every route must say `public: true`. Two people never have the same `id`, also if they come from two tables. */
  authenticate?: (request: Request, db: Db) => Promise<User | null>;
  /** What to answer when a constraint, by its name, refuses a write. */
  constraints?: Constraints;
  /** Changes the shape, the codes or the statuses of every error. */
  onFail?: (failure: Fail) => Response;
}

export interface Context<User, Params, Query, Body> {
  request: Request;
  db: Db;
  user: User;
  params: Params;
  query: Query;
  body: Body;
  /** Runs when the data are safe, after the answer. For what is outside the database: an email, a call. */
  afterCommit: (work: () => unknown) => void;
}

export interface RouteOptions<User, Public extends boolean, Params extends Shape, Query extends Shape, Body extends Shape | Field<any> | undefined> {
  /** Open to anybody. */
  public?: Public;
  /** False: a 403. It does not go with `public`. */
  allow?: Public extends true ? never : (user: NonNullable<User>) => boolean;
  params?: Params;
  query?: Query;
  body?: Body;
  /** 1 MB unless you say otherwise, also for what the handler reads from `request`. */
  maxBodyBytes?: number;
  /** By default the header Idempotency-Key is obeyed when it comes. */
  idempotency?: 'required' | 'off';
  /**
   * Whose the key is, when it is not `user`: the API key of a partner, for example. Only the owner gets the stored answer again.
   * With nobody (no user, or null here) a repeated key is a 409: the work is not done twice, and the answer is given to no one.
   */
  keyOwner?: (caller: { request: Request; user: Public extends true ? User | null : User }) => string | null;
  /** By default 'serializable'; a GET starts as read only. False: each query by itself. */
  transaction?: Isolation | false;
  handler: (context: Context<Public extends true ? User | null : User, Clean<Params>, Clean<Query>, Clean<Body>>) => Response | Promise<Response>;
}

const defaultOnFail = ({ status, code, message, fields }: Fail) => Response.json({ error: { code, message, fields } }, { status });

export function createApp<User extends Someone = null>(options: AppOptions<User>) {
  const { pool, schema, authenticate, constraints = {}, onFail = defaultOnFail } = options;
  preparePool(pool);
  const shared = { pool, constraints, all: new Turns(), route: new Turns() };

  let booted: Promise<void> | undefined;
  const ready = () => (booted ??= boot(pool, schema).catch((error) => {
    booted = undefined; // the next request tries again
    throw error;
  }));

  function route<Public extends boolean = false, Params extends Shape = {}, Query extends Shape = {}, Body extends Shape | Field<any> | undefined = undefined>(
    spec: RouteOptions<User, Public, Params, Query, Body> & ([User] extends [null] ? { public: true } : {}),
  ) {
    if (spec.transaction === false && spec.idempotency === 'required') {
      throw new Error("idempotency needs the transaction: remove `transaction: false`, or call `once` inside app.transaction");
    }
    if (!spec.public && !authenticate) throw new Error('createApp has no `authenticate`, so nobody can be told apart: write `public: true` in the route, or add it');
    if (spec.public && spec.allow) throw new Error('`public: true` opens the route to everybody and `allow` would close it only to some: take one of the two away');
    const own = { ...shared, route: new Turns() };
    return async (request: Request, context?: { params: Promise<any> }): Promise<Response> => {
      const { pathname, search, searchParams } = new URL(request.url);
      try {
        const reading = request.method === 'GET' || request.method === 'HEAD';
        const raw = reading ? Buffer.alloc(0) : await readBody(request, spec.maxBodyBytes ?? 1024 * 1024);
        const copy = () => new Request(request.url, { method: request.method, headers: request.headers, body: raw?.length ? raw : null });
        await ready();
        const user = authenticate ? await authenticate(raw ? copy() : request, makeDb(pool)[0]).catch(nobodyIf404) : null;
        if (!user && !spec.public) fail(401, 'unauthenticated', 'Say who you are.');
        if (user && spec.allow && !(spec.allow as (user: User) => boolean)(user)) fail(403, 'forbidden', 'You may not do this.');
        if (!raw) fail(413, 'body_too_large', `The body may have at most ${spec.maxBodyBytes ?? 1024 * 1024} bytes.`);

        const params = spec.params ? readParams(spec.params, (await context?.params) ?? {}) : {};
        const query = check(f.object(spec.query ?? {}), fromUrl(searchParams), true);
        const key = reading || spec.idempotency === 'off' ? null : request.headers.get('idempotency-key');
        if (spec.idempotency === 'required' && !key) fail(400, 'idempotency_key_required', 'Send the header Idempotency-Key.');
        // To ignore the key would be to do twice what the caller believes is done once.
        if (key && spec.transaction === false) fail(400, 'idempotency_key_refused', 'This address does not take an Idempotency-Key.');
        const body = spec.body ? check(isField(spec.body) ? spec.body : f.object(spec.body), parseJson(raw.toString('utf8'))) : undefined;

        let later: (() => unknown)[] = [];
        const handle = async (db: Db) => {
          later = []; // it may be the second time
          const run = async () => spec.handler({ request: copy(), db, user, params, query, body, afterCommit: (work: () => unknown) => later.push(work) } as any);
          if (!key) return run();
          const owner = spec.keyOwner ? spec.keyOwner({ request: copy(), user } as any) : user && `user ${user.id}`;
          const content = Buffer.concat([Buffer.from(`${search}\n${spec.keyOwner ? '' : looks(user)}\n`), raw]);
          return once(db, JSON.stringify([owner, request.method, pathname]), key, content, run, owner !== null);
        };
        const response = spec.transaction === false
          ? await handle(makeDb(pool)[0])
          : await transaction(own, spec.transaction ?? (reading ? 'read only' : 'serializable'), handle);

        for (const work of later) {
          void Promise.resolve().then(work).catch((error) => console.error(`afterCommit of ${request.method} ${pathname}:`, error));
        }
        const answer = new Response(response.body, response);
        if (!answer.headers.has('cache-control')) answer.headers.set('cache-control', 'no-store');
        return answer;
      } catch (error) {
        return onFail(toFail(error, constraints, `${request.method} ${pathname}`));
      }
    };
  }

  return {
    route,
    /** A transaction of your own, for scripts and for routes with `transaction: false`. Never inside another one. */
    transaction: async <T>(work: (db: Db) => Promise<T>, isolation: Isolation = 'serializable'): Promise<T> => {
      await ready();
      return transaction(shared, isolation, work);
    },
  };
}

/** An `authenticate` that uses oneOr404 means nobody. */
function nobodyIf404(error: unknown): null {
  if (error instanceof Fail && error.status === 404) return null;
  throw error;
}

/** Tells apart two people with the same id, from two tables. Without numbers and dates: a balance changes, and the person is the same. */
const looks = (user: Someone) =>
  JSON.stringify(Object.entries(user ?? {}).map(([name, value]) => [name, /string|boolean/.test(typeof value) ? value : null]));

const isField = (body: Shape | Field<any>): body is Field<any> => typeof body.read === 'function';

function check<T>(field: Field<T>, value: unknown, inUrl = false): T {
  try {
    return field.read(value, inUrl);
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    const [[name, message]] = Object.entries(error.fields);
    fail(400, 'invalid_input', `${name || 'The body'} ${message}.`, error.fields);
  }
}

function readParams(shape: Shape, given: Record<string, unknown>) {
  const missing = Object.keys(shape).find((name) => !(name in given));
  if (missing) throw new Error(`params.${missing} is not in the path. The folders of this route give: ${Object.keys(given).join(', ') || 'nothing'}. The name must be that of the [folder].`);
  try {
    return f.object(shape).read(given, true);
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    fail(404, 'not_found', 'Not found.'); // an id that cannot exist is an id that does not exist
  }
}

const fromUrl = (search: URLSearchParams) =>
  Object.fromEntries([...new Set(search.keys())].map((name) => {
    const all = search.getAll(name);
    return [name, all.length > 1 ? all : all[0]];
  }));

function parseJson(raw: string): unknown {
  try {
    return raw.trim() === '' ? {} : JSON.parse(raw);
  } catch {
    fail(400, 'invalid_json', 'The body is not valid JSON.');
  }
}

/** The body, or null if it is too long. It is read to the end all the same: a body left half read hangs the next request of the connection. */
async function readBody(request: Request, max: number): Promise<Buffer<ArrayBuffer> | null> {
  let chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body as ReadableStream<Uint8Array> | null) ?? []) {
    size += chunk.length;
    if (size > max) chunks = [];
    else chunks.push(chunk);
  }
  return size > max ? null : Buffer.concat(chunks);
}
