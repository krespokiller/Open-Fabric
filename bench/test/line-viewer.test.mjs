// Who looks at the pictures: which ones are shown, and what is read of the answer. No model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { pictures, readViews } from '../line/viewer.mjs';

test('only the pages of a phone, and not the one of the beginning, which is there with its own name', () => {
  assert.deepEqual(pictures(['Ana-phone-pagos.png', 'Ana-computer-pagos.png', 'Ana-phone-.png', 'found.json', 'Ana-phone-avisos.png']), ['Ana-phone-avisos.png', 'Ana-phone-pagos.png']);
});

test('each picture that was answered, with what is wrong in it, and nothing is an answer too', () => {
  const files = ['Ana-phone-pagos.png', 'Ana-phone-pagos-1.png', 'Ana-phone-avisos.png'];
  const got = readViews('Here it is.\n\n## Ana-phone-pagos-1\ncame for: see one\n- "480" should be "8:00"\n* twice\n\n## `Ana-phone-pagos.png`\nCame for: see all\n- nothing\n\n## Other.png\n- lost', files);
  assert.deepEqual(got, [{ file: 'Ana-phone-pagos-1.png', came: 'see one', lines: ['"480" should be "8:00"', 'twice'] }, { file: 'Ana-phone-pagos.png', came: 'see all', lines: [] }]);
});
