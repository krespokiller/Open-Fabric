/** Checks one value and gives it back clean, or calls `invalid`. It is an object because TypeScript infers nothing from generic functions that return functions. */
export interface Field<T> {
  read: (value: unknown, fromUrl?: boolean) => T;
}
export type Shape = Record<string, Field<any>>;
/** What comes out of a field, or of an object of fields. */
export type Clean<S> = S extends Field<infer T> ? T : { [K in keyof S]: S[K] extends Field<infer T> ? T : never };

export class Invalid extends Error {
  fields: Record<string, string>;
  constructor(fields: Record<string, string>) {
    super('invalid');
    this.fields = fields;
  }
}

/** To be called inside a field of your own: `invalid('must look like AB-123')`. */
export function invalid(message: string): never {
  throw new Invalid({ '': message });
}

function collect<T>(errors: Record<string, string>, key: string | number, check: () => T): T | undefined {
  try {
    return check();
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    for (const [inner, message] of Object.entries(error.fields)) errors[inner ? `${key}.${inner}` : `${key}`] = message;
  }
}

const finish = <T>(errors: Record<string, string>, value: T): T => {
  if (Object.keys(errors).length > 0) throw new Invalid(errors);
  return value;
};

/** Gives back only the fields of the shape: what the caller adds never gets in. */
function object<S extends Shape>(shape: S): Field<Clean<S>> {
  return custom((value, fromUrl) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) invalid('must be an object');
    const given = value as Record<string, unknown>;
    const errors: Record<string, string> = {};
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) {
      const present = Object.hasOwn(given, key);
      const result = collect(errors, key, () => shape[key].read(present ? given[key] : undefined, fromUrl));
      if (!present && errors[key]) errors[key] = 'is required';
      if (result !== undefined) clean[key] = result;
    }
    return finish(errors, clean as Clean<S>);
  });
}

function list<T>(item: Field<T>, { min = 0, max = 100 } = {}): Field<T[]> {
  return custom((value, fromUrl) => {
    const all = fromUrl && typeof value === 'string' ? [value] : value;
    if (!Array.isArray(all)) return invalid('must be a list');
    if (all.length < min || all.length > max) invalid(`must have between ${min} and ${max} items`);
    const errors: Record<string, string> = {};
    const clean = all.map((one, i) => collect(errors, i, () => item.read(one, fromUrl)));
    return finish(errors, clean as T[]);
  });
}

function text({ min = 1, max = 10_000, trim = true } = {}): Field<string> {
  return custom((value) => {
    if (typeof value !== 'string') return invalid('must be text');
    // PostgreSQL cannot store a NUL nor half of a surrogate pair.
    if (value.includes('\0') || !value.isWellFormed()) invalid('has characters that cannot be stored');
    const clean = trim ? value.trim() : value;
    if (clean.length < min || clean.length > max) invalid(`must have between ${min} and ${max} characters`);
    return clean;
  });
}

function number({ min = -1e15, max = 1e15, decimals }: { min?: number; max?: number; decimals?: number } = {}): Field<number> {
  return custom((value, fromUrl) => {
    const n = fromUrl && typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n)) return invalid('must be a number');
    if (n < min || n > max) invalid(`must be between ${min} and ${max}`);
    if (decimals !== undefined && Number(n.toFixed(decimals)) !== n) invalid(decimals ? `must have at most ${decimals} decimals` : 'must be a whole number');
    return n;
  });
}

/** A whole number that fits in a PostgreSQL `integer`. For a `bigint` column give a larger `max`. */
const int = ({ min = -2_147_483_648, max = 2_147_483_647 } = {}): Field<number> => number({ min, max, decimals: 0 });

const bool = (): Field<boolean> => custom((value, fromUrl) => {
  const b = fromUrl && (value === 'true' || value === 'false') ? value === 'true' : value;
  return typeof b === 'boolean' ? b : invalid('must be true or false');
});

const oneOf = <const T extends string>(...allowed: readonly T[]): Field<T> =>
  custom((value) => allowed.find((one) => one === value) ?? invalid(`must be one of: ${allowed.join(', ')}`));

/** Text with a form of its own: f.matching(/^[A-Z]{2}-\d{3}$/, 'must look like AB-123'). */
function matching(pattern: RegExp, message: string, max?: number): Field<string> {
  const base = text({ max });
  const form = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')); // with those, a RegExp remembers where it was
  return custom((value) => {
    const clean = base.read(value);
    return form.test(clean) ? clean : invalid(message);
  });
}

/** In lower case, so that one person is not two. */
const email = (): Field<string> =>
  custom((value) => matching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'must be an email address', 254).read(value).toLowerCase());

const uuid = (): Field<string> =>
  custom((value) => matching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, 'must be a UUID').read(value).toLowerCase());

/** A day of the calendar, as the text 'YYYY-MM-DD'. */
const date = (): Field<string> => custom((value) => {
  const day = matching(/^\d{4}-\d\d-\d\d$/, 'must be a date like 2025-12-31').read(value);
  const parsed = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day) ? day : invalid('is not a day of the calendar');
});

/** An hour of the wall clock, as the text 'HH:MM'. */
const time = (): Field<string> => matching(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be a time like 09:30');

/** A moment. The text must say its zone (Z or an offset), or nobody knows which moment it is. */
const instant = (): Field<Date> => custom((value, fromUrl) => {
  const given = fromUrl && typeof value === 'string' ? value.replace(' ', '+') : value; // a "+" of a URL arrives as a space
  const clean = matching(/^\S{10}T\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/, 'must be a moment with its zone, like 2025-12-31T09:30:00Z').read(given);
  date().read(clean.slice(0, 10));
  const parsed = new Date(clean);
  return Number.isNaN(parsed.getTime()) ? invalid('is not a moment that exists') : parsed;
});

/** May be missing (or empty, in an address: ?city=). With a second argument, that is the value when it is missing. `null` is not missing: see `nullable`. */
function optional<T>(field: Field<T>): Field<T | undefined>;
function optional<T>(field: Field<T>, missing: T): Field<T>;
function optional<T>(field: Field<T>, missing?: T): Field<T | undefined> {
  return custom((value, fromUrl) => (value === undefined || (fromUrl && value === '') ? missing : field.read(value, fromUrl)));
}

const nullable = <T>(field: Field<T>): Field<T | null> =>
  custom((value, fromUrl) => (value === null ? null : field.read(value, fromUrl)));

/** A field of your own: f.custom((value) => /^[A-Z]{3}$/.test(f.text().read(value)) ? value as string : invalid('must be three capitals')). */
function custom<T>(read: Field<T>['read']): Field<T> {
  return { read };
}

export const f = { text, int, number, bool, oneOf, email, uuid, date, time, instant, list, object, optional, nullable, matching, custom };
