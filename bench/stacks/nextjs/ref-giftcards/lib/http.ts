import { identify, type Caller, type Role } from './auth';
import { ready } from './db';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export const invalid = (message: string) => new ApiError(400, 'INVALID_REQUEST', message);
export const notFound = (what: string) => new ApiError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (code: string, message: string) => new ApiError(409, code, message);

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

type Params = Record<string, string>;
type Context = { params: Promise<Params> };
type Input = { req: Request; params: Params; caller: Caller };

// A route for the given roles: identifies the caller, then runs the handler.
export function endpoint(roles: Role[], handle: (input: Input) => Promise<Response>) {
  return open(async (req, params) => {
    const caller = await identify(req.headers.get('authorization'));
    if (!caller) throw new ApiError(401, 'UNAUTHORIZED', 'Send a valid key as Authorization: Bearer <key>');
    if (!roles.includes(caller.role)) throw new ApiError(403, 'FORBIDDEN', 'This key cannot do that');
    return handle({ req, params, caller });
  });
}

// A route that checks its caller by itself. Turns every error into a JSON answer.
export function open(handle: (req: Request, params: Params) => Promise<Response>) {
  return async (req: Request, context: Context) => {
    try {
      await ready();
      return await handle(req, await context.params);
    } catch (err) {
      return failure(err);
    }
  };
}

function failure(err: unknown) {
  if (err instanceof ApiError) {
    return json(
      { error: { code: err.code, message: err.message } },
      err.status,
      err.status === 503 ? { 'Retry-After': '2' } : {},
    );
  }
  console.error(err);
  const { code = '', message = '' } = (err ?? {}) as { code?: string; message?: string };
  // Database down, out of connections, stopped by a timeout or too contended: the caller can try again.
  const busy = /^(08|53|57|55P03|40|ECONN|ETIMEDOUT|EPIPE)/.test(code) || /timeout|Connection terminated/i.test(message);
  return busy
    ? json({ error: { code: 'BUSY', message: 'The service is busy, try again' } }, 503, { 'Retry-After': '2' })
    : json({ error: { code: 'INTERNAL', message: 'Unexpected error' } }, 500);
}

const MAX_BODY_BYTES = 64 * 1024;

// The exact bytes of the body, which are the ones a signature covers.
export async function rawBody(req: Request): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      throw new ApiError(413, 'TOO_LARGE', 'The body is too large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export type Fields = Record<string, unknown>;

export function parseObject(raw: Buffer): Fields {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw invalid('The body is not valid JSON');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid('The body must be a JSON object');
  return value as Fields;
}

export const body = async (req: Request) => parseObject(await rawBody(req));

export function idempotencyKey(req: Request): string {
  const key = req.headers.get('idempotency-key')?.trim();
  if (!key) throw invalid('Send an Idempotency-Key header');
  if (key.length > 255) throw invalid('Idempotency-Key is too long');
  return key;
}
