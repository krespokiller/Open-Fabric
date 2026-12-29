import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readNoes, readVerdicts, written } from '../line/noes.mjs';

const show = '# Noes\n\n- outside of any part\n\n## What the front desk cannot do\n\n- Book a walk for a Sunday.\n- Book a third dog.\n\n## What customers cannot do\n\n* Pay in cash.\n';

test('each no has its number and who hears it', () => {
  assert.deepEqual(readNoes(show).map((x) => [x.n, x.part.slice(0, 13), x.text]), [[1, 'What the fron', 'Book a walk for a Sunday.'], [2, 'What the fron', 'Book a third dog.'], [3, 'What customer', 'Pay in cash.']]);
});

test('only a whole answer counts: a no has to say how it is', () => {
  const got = readVerdicts('Here they are:\n1 | the desk books any day | no | They book any day, | also Sunday\n- 2 | nothing | never |\n**3** | we never take cash | Yes | \n4 | nothing | no |\n5 | nothing | perhaps | x');
  assert.deepEqual([...got], [[1, { v: 'no', how: 'They book any day, also Sunday' }], [2, { v: 'never', how: '' }], [3, { v: 'yes', how: '' }]]);
});

test('what has to be corrected goes first', () => {
  const t = written(readNoes(show), readVerdicts('1 | x | no | Any day\n2 | nothing | never |\n3 | x | yes |'));
  assert.match(t, /## Should not be refused[^]*Sunday\.\n {2}\*\*No, it should not be refused\. Any day\*\*[^]*## Nobody asked for them[^]*third dog[^]*## They stay as they are[^]*cash/);
});
