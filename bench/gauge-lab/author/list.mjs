// checks list FILE: loads a list of hand-written checks and says what is in it.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const file = process.argv.at(-1);
try {
  const { tests } = await import(pathToFileURL(path.resolve(file)).href);
  if (!Array.isArray(tests) || !tests.length) throw new Error('it must export "tests", a list with at least one check');
  const bad = tests.filter((t) => typeof t?.id !== 'string' || typeof t?.name !== 'string' || typeof t?.fn !== 'function');
  if (bad.length) throw new Error(`${bad.length} check(s) without id, name or fn`);
  if (new Set(tests.map((t) => t.id)).size !== tests.length) throw new Error('two checks have the same id');
  for (const t of tests) console.log(`${t.id} ${t.name}`);
  console.log(`\n${tests.length} checks. No complaints.`);
} catch (e) { console.log(`${file}: ${e.name}: ${e.message}`); process.exit(1); }
