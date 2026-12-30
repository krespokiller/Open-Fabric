import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayIn, minorOf, plain, spoken, text } from '../line/pieces/interface/figures.ts';

const place = { lang: 'es-CO', zone: 'America/Bogota', now: new Date('2026-12-30T15:00:00Z') };

test('a day with no hour is that day, and not the one before, in a business to the west of Greenwich', () => {
  assert.equal(spoken('2026-12-30', place).short, 'hoy');
  assert.equal(spoken('2026-12-31', place).short, 'mañana');
  assert.equal(spoken('2026-12-24', place).short, '24 dic');
  assert.equal(spoken('2026-12-24T00:00:00.000Z', { ...place, onlyDay: true }).short, '24 dic');
  assert.equal(spoken('2027-01-01', place).short, '1 ene 2027');
  assert.equal(spoken('2026-12-30', place).machine, '2026-12-30');
});

test('a moment is said in the hour of the business, also when the server is already in the next day', () => {
  assert.match(spoken('2026-12-31T03:20:00Z', place).short, /^hoy, 10:20/);
  assert.equal(spoken('2026-12-31T03:20:00Z', { ...place, onlyDay: true }).short, 'hoy');
  assert.match(spoken('2026-12-24T00:00:00.000Z', place).whole, /^23 dic, 7:00/); // without onlyDay a midnight is a moment
  assert.equal(dayIn('America/Bogota', new Date('2026-12-31T03:20:00Z')), '2026-12-30');
});

test('a minus sign in a money field gives no amount, and says so', () => {
  assert.deepEqual(minorOf('-5000', 2), { signed: true, minor: '' });
  assert.deepEqual(minorOf('-', 2), { signed: true, minor: '' });
  assert.deepEqual(minorOf('5000.5', 2), { signed: false, minor: '500050' });
  assert.deepEqual(minorOf('', 2), { signed: false, minor: '' });
  assert.deepEqual(minorOf('.', 2), { signed: false, minor: '' });
  assert.deepEqual(minorOf('0', 0), { signed: false, minor: '0' });
});

test('what is typed and what is kept go and come back the same', () => {
  for (const minor of ['0', '5', '50', '500050', '8500000', '12345678901234567890']) assert.equal(minorOf(plain(minor, 2), 2).minor, minor);
  assert.deepEqual(text('-8500050', 2, 'es-CO'), { negative: true, value: '85.000,50' });
});
