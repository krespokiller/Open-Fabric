// Puts the turns (pieces/turns/pool.ts) in a server that is already written, without a model: one file more, and one line where it makes its pool.
//   node turns.mjs --project DIR
// It says what stays outside: what writes with `pool.query`, without a connection of its own, after having read something.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url)), SKIP = new Set(['node_modules', '.next', '.bench-install', 'turns', 'checks', 'interface']);
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (SKIP.has(e.name) ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx|mts|js|mjs)$/.test(e.name) ? [path.join(dir, e.name)] : []));
const MAKES = /\bnew\s+(?:[A-Za-z_$][\w$]*\.)?Pool\s*\(/, OUTSIDE = /\bpool\s*\.\s*query\s*(?:<[^>]*>)?\(\s*[`'"]\s*(?:INSERT|UPDATE|DELETE)\b/gi;

export function putTurns(project) {
  const all = files(project), makes = all.filter((f) => MAKES.test(fs.readFileSync(f, 'utf8')) && /\.(ts|tsx|mts)$/.test(f));
  if (!makes.length) return { makes: [], outside: 0 };
  fs.mkdirSync(path.join(project, 'turns'), { recursive: true });
  fs.copyFileSync(path.join(here, 'pieces', 'turns', 'pool.ts'), path.join(project, 'turns', 'pool.ts'));
  for (const f of makes) {
    const text = fs.readFileSync(f, 'utf8'); if (/turns\/pool['"]/.test(text)) continue;
    let from = path.relative(path.dirname(f), path.join(project, 'turns', 'pool')).split(path.sep).join('/'); if (!from.startsWith('.')) from = `./${from}`;
    fs.writeFileSync(f, `import '${from}'; // what writes goes one by one\n${text}`);
  }
  return { makes: makes.map((f) => path.relative(project, f)), outside: all.reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(OUTSIDE) ?? []).length, 0) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { project: { type: 'string' } } });
  if (!v.project) { console.error('usage: node turns.mjs --project DIR'); process.exit(2); }
  const { makes, outside } = putTurns(path.resolve(v.project));
  if (!makes.length) { console.error('no file of the project makes a Pool of pg: the turns are not put in'); process.exit(1); }
  console.log(`turns in ${makes.join(', ')}; ${outside} writes outside them`);
}
