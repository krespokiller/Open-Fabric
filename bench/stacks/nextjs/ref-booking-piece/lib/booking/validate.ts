// Checks of single values. Each returns the clean value or throws a 4xx, so nothing strange reaches the database.
import { HttpError } from './http';

export const MAX_MONEY_MINOR = 100_000_000_000;

const invalid = (field: string) => new HttpError(422, `INVALID_${field.toUpperCase()}`);

export function text(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) throw invalid(field);
  return value.trim();
}

export function email(value: unknown): string {
  const v = text(value, 'email', 254);
  if (!/^[^\s@]+@[^\s@]+$/.test(v)) throw invalid('email');
  return v;
}

export function integer(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw invalid(field);
  return value;
}

// A calendar day, YYYY-MM-DD. The comparison refuses days that do not exist, such as February 30.
export function day(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^2\d{3}-\d\d-\d\d$/.test(value)) throw invalid(field);
  const t = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== value) throw invalid(field);
  return value;
}

// An instant in ISO 8601. The offset is required (Z or +02:00): without it the hour depends on the server.
export function instant(value: unknown, field: string): Date {
  const m = typeof value === 'string' && /^(.{10})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.exec(value);
  if (!m) throw invalid(field);
  day(m[1], field);
  const at = new Date(m[0]);
  if (Number.isNaN(at.getTime())) throw invalid(field);
  return at;
}

// Ids in a URL. One that cannot exist is a 404, like one that does not exist.
export function numericId(value: string): string {
  if (!/^\d{1,18}$/.test(value)) throw new HttpError(404, 'NOT_FOUND');
  return value;
}

export const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
