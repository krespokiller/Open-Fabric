/** An answer that is an error. Whatever the request had written is undone. */
export class Fail extends Error {
  status = 500;
  code = '';
  fields?: Record<string, string>;
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

/** Stops the request with an error. It throws by itself: `const row = found ?? fail(404, 'not_found', '...')`. */
export function fail(status: number, code: string, message: string, fields?: Record<string, string>): never {
  throw new Fail(status, code, message, fields);
}

export type Constraints = Readonly<Record<string, readonly [status: number, code: string, message: string]>>;
const HINTS: Record<string, string> = {
  '08P01': 'a ${value} inside quotes is text and not a value: write ilike ${contains(text)}, or ${days} * interval \'1 day\'',
  '25P03': 'the handler waited too long for something outside with its transaction open: give the route `transaction: false`',
  '23503': 'give this constraint its own answer in createApp({ constraints }), or check before writing',
  '23505': 'give this constraint its own answer in createApp({ constraints }), or use "on conflict"',
  '23514': 'give this constraint its own answer in createApp({ constraints }), or check before writing',
  '23P01': 'give this constraint its own answer in createApp({ constraints }), or check before writing',
  '42P01': 'the table is not in the schema given to createApp, or the step that creates it was added in the middle of the list',
  '25006': 'a GET only reads: if this one has to write or to lock, give the route `transaction: \'serializable\'`',
  '42702': 'two columns have this name: say of which table (t.id); inside db.page, give one of them another name',
  '42P08': 'say the type of the value: ${value}::text',
  '42P18': 'say the type of the value: ${value}::text',
};

/** Turns whatever was thrown into an answer, and writes to the log what was not foreseen. */
export function toFail(error: unknown, constraints: Constraints, where: string): Fail {
  if (error instanceof Fail) return error;
  const { code = '', constraint = '', message = '' } = Object(error) as Record<string, string | undefined>;
  if (Object.hasOwn(constraints, constraint)) return new Fail(...constraints[constraint]);

  const ref = crypto.randomUUID().slice(0, 8);
  const hint = HINTS[code] ? `\n  hint: ${HINTS[code]}` : '';
  console.error(`[${ref}] ${where} ${code} ${constraint}${hint}\n `, error instanceof Error ? error.stack : error, Object(error).cause ?? '');

  if (/^23(503|505|514|P01)$/.test(code)) return new Fail(409, 'conflict', 'This clashes with what is already stored.');
  if (/^22(001|003|007|008|021|P02|P05)$/.test(code)) return new Fail(400, 'invalid_input', 'A value cannot be stored.');
  if (/^(08(?!P01)|25P03|3D000|40|53|57|55P03|ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|EPIPE)/.test(code) || /timeout exceeded when trying to connect|Connection terminated|not queryable|Query read timeout/.test(message)) {
    return new Fail(503, 'busy', `The service is busy. Try again. (${ref})`);
  }
  return new Fail(500, 'internal', `Something broke on our side. (${ref})`);
}
