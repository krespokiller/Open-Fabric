import { HttpError } from './http';
import { amountAllowed } from './limits';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const asUuid = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null);

// An id of the path. One that is not well formed cannot exist.
export function pathId(v: unknown): string {
  const id = asUuid(v);
  if (!id) throw new HttpError(404, 'NOT_FOUND');
  return id;
}

export function amountField(v: unknown, kind: Parameters<typeof amountAllowed>[0]): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || !amountAllowed(kind, v)) throw new HttpError(422, 'INVALID_AMOUNT');
  return v;
}

// One line of text without control characters (PostgreSQL cannot store NUL), trimmed, with something in it.
export function isText(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.length <= max && v.trim() !== '' && !/[\u0000-\u001f\u007f]/.test(v);
}

export function textField(v: unknown, max: number, code: string): string {
  if (!isText(v, max)) throw new HttpError(422, code);
  return v.trim();
}

// A day that exists, YYYY-MM-DD. The comparison refuses February 30.
export function dayField(v: unknown, code: string): string {
  const t = typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !v.startsWith('0000') ? Date.parse(`${v}T00:00:00Z`) : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) throw new HttpError(422, code);
  return v as string;
}
