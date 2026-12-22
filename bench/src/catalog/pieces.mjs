// The command a coding agent uses to work with the local catalog. It installs without a model: a piece is copied as it
// was verified, and from then on the project owns the code.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

const HELP = `pieces: local catalog of verified pieces of code

  pieces list            the pieces for this project's stack
  pieces search TEXT     filter them
  pieces show NAME       what a piece does, its files and where to change it
  pieces add NAME        copy the piece into the current directory
  pieces add NAME --force   the same, replacing files that already exist with other content`;

// Returns { code, out }. Nothing is written when any file of the piece would replace different content.
export function run(args, { store, stack, cwd }) {
  const [command, name] = args.filter((a) => !a.startsWith('--'));
  const line = (p) => `${p.name}  v${p.version}  ${p.summary}`;
  if (command === 'list') return { code: 0, out: store.list(stack).map(line).join('\n') || 'The catalog has no pieces for this stack.' };
  if (command === 'search' && name) return { code: 0, out: store.search(name, stack).map(line).join('\n') || 'No piece matches.' };
  if ((command === 'show' || command === 'add') && name) {
    const piece = store.get(name, stack);
    if (!piece) return { code: 1, out: `There is no piece "${name}". Run: pieces list` };
    const files = piece.files.map((f) => `- ${f.path}`).join('\n');
    if (command === 'show') return { code: 0, out: `${line(piece)}\n\n${piece.card.trim()}\n\nFiles:\n${files}` };
    const clashes = piece.files.filter((f) => {
      const dest = path.join(cwd, f.path);
      return fs.existsSync(dest) && sha256(fs.readFileSync(dest, 'utf8')) !== f.sha256;
    });
    if (clashes.length && !args.includes('--force')) {
      return { code: 1, out: `Nothing was installed. These files exist with other content:\n${clashes.map((f) => `- ${f.path}`).join('\n')}\nUse --force to replace them.` };
    }
    for (const f of piece.files) {
      const dest = path.join(cwd, f.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, f.content);
    }
    return { code: 0, out: `Installed ${piece.name} v${piece.version}. The code is now part of the project.\n${files}\n\n${piece.card.trim()}` };
  }
  return { code: command ? 2 : 0, out: HELP };
}

export function main(args, { store, stack, cwd = process.cwd() }) {
  try {
    const { code, out } = run(args, { store, stack, cwd });
    console.log(out);
    process.exitCode = code;
  } catch (e) {
    console.log(`Error: ${e.message}`);
    process.exitCode = 1;
  } finally {
    store.close();
  }
}
