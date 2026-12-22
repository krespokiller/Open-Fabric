// Builds the local catalog of a stack from arms/catalog/<stack>/*/piece.json and puts the `pieces` command next to it.
// The code of a piece is in its folder `files/`. The piece `checkout` has none: its code is the verified reference, and
// piece.json says which files of it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, readJson } from '../util.mjs';

// Where the pieces are kept. The agent sees the same `pieces` command with either.
export const CATALOGS = ['sqlite', 'engram'];

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function loadPieces(stackName) {
  const dir = path.join(ROOT, 'arms', 'catalog', stackName);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort().map((name) => {
    const meta = readJson(path.join(dir, name, 'piece.json'));
    const own = path.join(dir, name, 'files');
    const source = fs.existsSync(own) ? own : path.join(ROOT, 'stacks', stackName, 'gold');
    return {
      name, stack: stackName, version: meta.version, summary: meta.summary,
      card: fs.readFileSync(path.join(dir, name, 'CARD.md'), 'utf8'),
      files: meta.files.map((f) => ({ path: f, content: fs.readFileSync(path.join(source, f), 'utf8') })),
    };
  });
}

// `dir` ends up self-contained: the agent's sandbox cannot see this repository.
export async function installCatalog(dir, stack, kind = 'sqlite') {
  if (!CATALOGS.includes(kind)) throw new Error(`unknown catalog "${kind}" (known: ${CATALOGS.join(', ')})`);
  for (const f of ['pieces.mjs', `store-${kind}.mjs`]) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  const data = path.join(dir, kind === 'engram' ? 'engram' : 'catalog.db');
  const { openStore } = await import(`./store-${kind}.mjs`);
  const store = openStore(data);
  for (const piece of loadPieces(stack.name)) store.put(piece);
  store.close();
  const options = kind === 'engram' ? { bin: process.env.ENGRAM_BIN || 'engram' } : { readOnly: true };
  fs.writeFileSync(path.join(dir, 'main.mjs'), [
    "import { main } from './pieces.mjs';",
    `import { openStore } from './store-${kind}.mjs';`,
    `main(process.argv.slice(2), { store: openStore(${JSON.stringify(data)}, ${JSON.stringify(options)}), stack: ${JSON.stringify(stack.name)} });`, '',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'pieces'), `#!/bin/sh\nexec node --no-warnings "${path.join(dir, 'main.mjs')}" "$@"\n`, { mode: 0o755 });
}
