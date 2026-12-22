// The catalog port and its adapter: a single local SQLite file, no server. It uses the SQLite that comes with Node.
//
// A store is { put(piece), list(stack), get(name, stack), search(text, stack), close() }.
//   piece  { name, stack, version, summary, card, files: [{ path, content }] }
// Lookup is by exact name. Search is only a filter over names, summaries and cards.
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS pieces (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, stack TEXT NOT NULL, version TEXT NOT NULL,
    summary TEXT NOT NULL, card TEXT NOT NULL, UNIQUE (name, stack)
  );
  CREATE TABLE IF NOT EXISTS piece_files (
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    path TEXT NOT NULL, content TEXT NOT NULL, sha256 TEXT NOT NULL, PRIMARY KEY (piece_id, path)
  );`;

export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

export function openStore(file, { readOnly = false } = {}) {
  const db = new DatabaseSync(file, { readOnly });
  if (!readOnly) db.exec(SCHEMA);
  const summary = 'SELECT name, stack, version, summary FROM pieces WHERE stack = ?';
  return {
    put(piece) {
      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM pieces WHERE name = ? AND stack = ?').run(piece.name, piece.stack);
        const { lastInsertRowid } = db.prepare('INSERT INTO pieces (name, stack, version, summary, card) VALUES (?, ?, ?, ?, ?)')
          .run(piece.name, piece.stack, piece.version, piece.summary, piece.card);
        const add = db.prepare('INSERT INTO piece_files (piece_id, path, content, sha256) VALUES (?, ?, ?, ?)');
        for (const f of piece.files) add.run(lastInsertRowid, f.path, f.content, sha256(f.content));
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    list: (stack) => db.prepare(`${summary} ORDER BY name`).all(stack),
    search(text, stack) {
      const like = `%${text.replace(/[%_\\]/g, '\\$&')}%`;
      return db.prepare(`${summary} AND (name LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' OR card LIKE ? ESCAPE '\\') ORDER BY name`).all(stack, like, like, like);
    },
    get(name, stack) {
      const piece = db.prepare('SELECT * FROM pieces WHERE name = ? AND stack = ?').get(name, stack);
      if (!piece) return null;
      return { ...piece, files: db.prepare('SELECT path, content, sha256 FROM piece_files WHERE piece_id = ? ORDER BY path').all(piece.id) };
    },
    close: () => db.close(),
  };
}
