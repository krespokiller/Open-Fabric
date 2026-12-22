import { invalid, type Fields } from './http';

// The database cannot store NUL, and a lone surrogate is not text.
export function text(fields: Fields, name: string, max: number): string {
  const value = fields[name];
  if (typeof value !== 'string' || value.trim() === '') throw invalid(`${name} must be a text that is not empty`);
  if (value.length > max) throw invalid(`${name} can have at most ${max} characters`);
  if (value.includes('\0') || !value.isWellFormed()) throw invalid(`${name} has characters that are not valid`);
  return value;
}

export function email(fields: Fields, name: string): string {
  const value = text(fields, name, 254);
  if (!/^[^\s@]+@[^\s@]+$/.test(value)) throw invalid(`${name} must be an email address`);
  return value;
}

export function integer(fields: Fields, name: string, min: number, max: number): number {
  const value = fields[name];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`${name} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Our ids are UUIDs. Anything else is the id of nothing, and never reaches the database.
export function asId(value: unknown): string | null {
  const id = String(value).toLowerCase();
  return UUID.test(id) ? id : null;
}

// A day like 2031-05-10.
export function day(value: unknown, name: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !exists(`${value}T00:00:00`)) {
    throw invalid(`${name} must be a day like 2031-05-10`);
  }
  return value;
}

// A UTC time like 2031-05-10T18:00:00Z. Milliseconds are accepted.
export function time(value: unknown, name: string): Date {
  const match = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d{1,3})?Z$/.exec(value);
  if (!match || !exists(match[1])) throw invalid(`${name} must be a UTC time like 2031-05-10T18:00:00Z`);
  return new Date(match[0]);
}

export const formatTime = (at: Date) => at.toISOString().replace('.000Z', 'Z');

// JavaScript moves the 30th of February to March: what does not come back the same does not exist. Year 0 neither.
function exists(moment: string) {
  const parsed = new Date(`${moment}Z`);
  return !moment.startsWith('0000') && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(moment);
}
