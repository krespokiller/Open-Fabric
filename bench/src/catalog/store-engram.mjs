// The catalog on top of Engram (https://github.com/Gentleman-Programming/engram), a local memory for coding agents: one
// binary and one SQLite file. Same port as store-sqlite.mjs. One Engram project per stack; in it, one memory per card
// (type "piece") and one per file (type "piece-file").
//
// Engram stores text for people and models, not files: it trims the end of a memory, cuts it at 50,000 bytes and removes
// <private> tags. So the card carries the SHA-256 of every file, and a file that does not come back identical is an
// error, never an install.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const projectOf = (stack) => `pieces-${stack}`;

// `file` is the data directory of Engram. `bin` is its binary.
export function openStore(file, { bin = process.env.ENGRAM_BIN || 'engram' } = {}) {
  fs.mkdirSync(file, { recursive: true });
  const engram = (args) => {
    const r = spawnSync(bin, args, { encoding: 'utf8', cwd: file, env: { PATH: process.env.PATH, HOME: file, ENGRAM_DATA_DIR: path.resolve(file) }, maxBuffer: 64 * 2 ** 20 });
    if (r.status !== 0) throw new Error(`engram ${args[0]} failed: ${r.error?.message || r.stderr.trim() || r.stdout.trim()}`);
    return r.stdout;
  };
  const save = (stack, type, title, content) => engram(['save', title, content, '--type', type, '--project', projectOf(stack)]);
  const cache = new Map();
  const memories = (stack) => {
    if (!cache.has(stack)) {
      const out = path.join(file, `export-${process.pid}.json`);
      engram(['export', out, '--project', projectOf(stack)]);
      // The newest memory wins when a piece was saved twice.
      cache.set(stack, new Map((JSON.parse(fs.readFileSync(out, 'utf8')).observations || []).sort((a, b) => a.id - b.id).map((o) => [`${o.type}:${o.title}`, o.content])));
      fs.rmSync(out);
    }
    return cache.get(stack);
  };
  const cards = (stack) => [...memories(stack)].filter(([key]) => key.startsWith('piece:')).map(([, content]) => {
    const [head, ...card] = content.split('\n\n');
    return { ...JSON.parse(head), stack, card: card.join('\n\n') };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const brief = ({ name, stack, version, summary }) => ({ name, stack, version, summary });
  return {
    put(piece) {
      const files = piece.files.map((f) => ({ path: f.path, sha256: sha256(f.content) }));
      for (const f of piece.files) save(piece.stack, 'piece-file', `${piece.name}@${piece.version}/${f.path}`, f.content);
      save(piece.stack, 'piece', piece.name, `${JSON.stringify({ name: piece.name, version: piece.version, summary: piece.summary, files })}\n\n${piece.card}`);
      cache.delete(piece.stack);
    },
    list: (stack) => cards(stack).map(brief),
    search: (text, stack) => cards(stack).filter((p) => `${p.name}\n${p.summary}\n${p.card}`.toLowerCase().includes(text.toLowerCase())).map(brief),
    get(name, stack) {
      const piece = cards(stack).find((p) => p.name === name);
      if (!piece) return null;
      const files = piece.files.map((f) => {
        const stored = memories(stack).get(`piece-file:${name}@${piece.version}/${f.path}`) ?? '';
        const content = [stored, `${stored}\n`].find((c) => sha256(c) === f.sha256);
        if (content === undefined) throw new Error(`the piece "${name}" is damaged: ${f.path} is not the file that was verified`);
        return { ...f, content };
      });
      return { ...piece, files };
    },
    close() {},
  };
}
