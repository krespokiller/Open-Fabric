import assert from 'node:assert/strict';
import test from 'node:test';
import { readMarks, settle } from '../line/marks.mjs';

const long = `7: ${'word '.repeat(20).trim()}`;
test('marks are read with their number or with a plus, also when they come dressed up', () => {
  assert.deepEqual(readMarks('3: it is 12\n**4**: never\n- 5: at night\n+: the van is missing').kept.length, 4);
});
test('a mark that is too long is given back, and does not take the others with it', () => {
  assert.deepEqual(readMarks(`3: it is 12\n${long}`), { kept: ['3: it is 12'], long: [long], ok: false });
});
test('chatter around the marks is left out', () => {
  assert.deepEqual(readMarks("Let me see what you show me.\n\n3: it is 12\n\nThat's all.").kept, ['3: it is 12']);
});
test('ok means that nothing is wrong, and only when there are no marks', () => {
  assert.equal(readMarks('ok').ok, true); assert.equal(readMarks('**OK.**').ok, true); assert.equal(readMarks('3: it is 12\nok').ok, false);
});
test('an answer with nothing of that is no answer', () => {
  for (const t of ["I'm Claude, and I don't see a task here.", '', undefined, 'It looks ok to me, but tell me more']) assert.deepEqual(readMarks(t), { kept: [], long: [], ok: false });
});
test('what was read is left with what the client touched, and what they added goes at the end', () => {
  const asks = [{ n: 4, text: 'A.' }, { n: 5, text: 'B.' }];
  assert.deepEqual(settle([{ title: 'Selling', asks, marks: ['5: only until 20:00', '**+**: the van', '9: of another part'] }]), [{ title: 'Selling', lines: [{ text: 'A.' }, { text: 'B.', how: 'only until 20:00' }, { how: 'the van' }, { how: 'of another part' }] }]);
});
