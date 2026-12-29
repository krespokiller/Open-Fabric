// Who looks at the pictures: which ones are shown, and what is read of the answer. No model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { heaps, pictures, readViews, unanswered } from '../line/viewer.mjs';

test('only the pages of a phone, each one once', () => {
  assert.deepEqual(pictures(['Ana-phone-pagos.png', 'Ana-computer-pagos.png', 'Ana-phone-.png', 'found.json', 'Ana-phone-avisos.png', 'Luis-phone-pagos.png', 'Ana-phone-pagos-1.png', 'Luis-phone-pagos-22.png']), ['Ana-phone-avisos.png', 'Ana-phone-pagos-1.png', 'Ana-phone-pagos.png']);
});

test('each picture that was answered, with what is wrong in it, and nothing is an answer too', () => {
  const files = ['Ana-phone-pagos.png', 'Ana-phone-pagos-1.png', 'Ana-phone-avisos.png'];
  const got = readViews('Here it is.\n\n## Ana-phone-pagos-1\ncame for: see one\n- STOPS "480" should be "8:00"\n* **STOPS**: twice\n- SMALL a word\n\n## `Ana-phone-pagos.png`\nCame for: see all\n- nothing\n\n## Other.png\n- lost', files);
  assert.deepEqual(got, [{ file: 'Ana-phone-pagos-1.png', came: 'see one', lines: ['"480" should be "8:00"', 'twice'] }, { file: 'Ana-phone-pagos.png', came: 'see all', lines: [] }]);
});

test('heaps do not cut a page, and what has no answer is known', () => {
  const view = (file, from, many) => ({ file, came: '', lines: Array.from({ length: many }, (_, i) => ({ n: from + i, text: 'x' })) }), all = [view('a', 1, 3), view('b', 4, 3), view('c', 7, 0), view('d', 7, 2)];
  assert.deepEqual(heaps(all, 5).map((h) => h.map((x) => x.file)), [['a'], ['b', 'd']]);
  assert.deepEqual(unanswered(all, '1. done: it\n- 2. left: no\n**4.** done\n5: done\n6. done\n7. done 8 times\n').map((x) => x.lines.map((l) => l.n)), [[3], [8]]);
});
