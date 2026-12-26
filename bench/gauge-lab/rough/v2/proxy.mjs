// A PostgreSQL proxy of our own between one service and the server: it can go away, come back, cut a connection at a given
// step of a job, and make the functions of time of SQL follow the clock of the check. Nobody else on the server notices.
import net from 'node:net';

const MOST = 90; // connections of one service at the same time, a little less than what a server gives by default
const CLOCK_CALL = /(?<![\w."'$])(?:pg_catalog\.)?(now|transaction_timestamp|statement_timestamp|clock_timestamp)\s*\(\s*\)/gi;
const CLOCK_WORD = /(?<![\w."'$])(?<!\bas\s{1,3})(current_timestamp|current_date|current_time|localtimestamp|localtime)\b(?:\s*\(\s*\d\s*\))?/gi;
export const rewrite = (sql) => sql.replace(CLOCK_CALL, (_, f) => `rough_clock.${f.toLowerCase()}()`).replace(CLOCK_WORD, (_, f) => `rough_clock."${f.toLowerCase()}"()`);
// What the database needs for that: the same functions, moved by what the table says.
export const clockSql = `CREATE SCHEMA rough_clock; CREATE TABLE rough_clock.shift (ms bigint NOT NULL); INSERT INTO rough_clock.shift VALUES (0);
CREATE FUNCTION rough_clock.by() RETURNS interval LANGUAGE sql STABLE AS 'SELECT ms * interval ''1 millisecond'' FROM rough_clock.shift';
${['now', 'transaction_timestamp', 'current_timestamp'].map((f) => `CREATE FUNCTION rough_clock."${f}"() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT pg_catalog.now() + rough_clock.by()';`).join('\n')}
${['statement_timestamp', 'clock_timestamp'].map((f) => `CREATE FUNCTION rough_clock."${f}"() RETURNS timestamptz LANGUAGE sql VOLATILE AS 'SELECT pg_catalog.${f}() + rough_clock.by()';`).join('\n')}
${[['current_date', 'date'], ['current_time', 'timetz'], ['localtimestamp', 'timestamp'], ['localtime', 'time']].map(([f, t]) => `CREATE FUNCTION rough_clock."${f}"() RETURNS ${t} LANGUAGE sql STABLE AS 'SELECT (pg_catalog.now() + rough_clock.by())::${t}';`).join('\n')}`;

export class Proxy {
  constructor({ host, port, listen }) { Object.assign(this, { host, port, listen, pairs: new Set(), server: null, clock: false, odd: false, trap: null, beat: 0, held: false, timer: null }); }
  up() {
    if (this.server) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const server = net.createServer((c) => this.#pair(c));
      server.once('error', reject);
      server.listen(this.listen, '127.0.0.1', () => { this.server = server; resolve(); });
    });
  }
  // New connections are refused, and those that exist are cut.
  async down() { const s = this.server; this.server = null; const closed = s && new Promise((r) => s.close(r)); this.cut(); await closed; }
  cut() { for (const p of [...this.pairs]) p.end(); }
  // Cuts the connection at the k-th question that the service asks from now on: before the server hears it, or once the server
  // has done it and before the service hears the answer. With k = Infinity it only counts.
  arm(k, when) { this.trap = { k, when, count: 0, hit: false }; return this.trap; }
  disarm() { this.trap = null; }
  // All in step: from now on each connection sends one question to the server at each beat, all of them in the same instant. Calls
  // that come together look at the same moment and write at the same moment, every time, however fast the service is: what goes
  // wrong only now and then goes wrong always. With 0 everything passes at once again. While `held`, no question goes on.
  pace(beat, held = false) {
    clearInterval(this.timer); this.beat = beat; this.held = held;
    if (beat && !held) this.timer = setInterval(() => { for (const p of [...this.pairs]) p.next(); }, beat);
    if (!beat) for (const p of [...this.pairs]) while (p.next());
  }
  waiting() { return [...this.pairs].filter((p) => p.queue.length).length; }

  #pair(c) {
    const s = net.connect({ host: this.host, port: this.port });
    let data = Buffer.alloc(0), started = false, through = false, doomed = false, tail = Buffer.alloc(0);
    const pair = { queue: [], next: () => { for (let m; (m = pair.queue.shift());) { s.write(m.message); if (m.last) return true; } return false; }, end: () => { this.pairs.delete(pair); c.destroy(); s.destroy(); } };
    const over = this.pairs.size >= MOST;
    this.pairs.add(pair);
    c.setNoDelay(true); s.setNoDelay(true);
    for (const x of [c, s]) { x.on('error', pair.end); x.on('close', pair.end); }
    s.on('data', (part) => {
      if (!doomed) { c.write(part); return; }
      tail = Buffer.concat([tail, part]).subarray(-6);
      if (tail.length === 6 && tail[0] === 0x5a && tail.readInt32BE(1) === 5) pair.end(); // ReadyForQuery: it is done
    });
    c.on('data', (part) => {
      if (through) { s.write(part); return; }
      data = data.length ? Buffer.concat([data, part]) : part;
      while (!started && data.length >= 8) {
        const size = data.readInt32BE(0), code = data.readInt32BE(4);
        if (data.length < size) return;
        const message = data.subarray(0, size); data = data.subarray(size);
        if (code === 80877103 || code === 80877104) { c.write('N'); continue; }
        if (code === 80877102) { through = true; s.write(message); return; }
        if (over) { const text = Buffer.from('SFATAL\0VFATAL\0C53300\0Msorry, too many clients already\0\0'), head = Buffer.alloc(5); head.write('E'); head.writeInt32BE(text.length + 4, 1); c.end(Buffer.concat([head, text])); return; }
        started = true; s.write(message);
      }
      while (started && data.length >= 5) {
        const size = data.readInt32BE(1) + 1;
        if (data.length < size) return;
        const message = data.subarray(0, size), type = String.fromCharCode(message[0]); data = data.subarray(size);
        const trap = (type === 'Q' || type === 'S') && this.trap && !this.trap.hit ? this.trap : null;
        if (trap && ++trap.count === trap.k) {
          trap.hit = true;
          if (trap.when === 'before') { pair.end(); return; }
          doomed = true;
        }
        const text = this.clock && (type === 'Q' || type === 'P') ? this.#moved(type, message) : message;
        if (this.beat || this.held || pair.queue.length) pair.queue.push({ message: Buffer.from(text), last: type === 'Q' || type === 'S' }); else s.write(text);
      }
    });
  }
  #moved(type, message) {
    const from = type === 'P' ? message.indexOf(0, 5) + 1 : 5, to = message.indexOf(0, from), old = message.toString('utf8', from, to), sql = rewrite(old);
    if (/'(now|today|tomorrow|yesterday)'\s*(::|\))/i.test(old) || /\b(date|timestamp|timestamptz)\s*'(now|today|tomorrow|yesterday)'/i.test(old)) this.odd = true;
    if (sql === old) return message;
    const out = Buffer.concat([message.subarray(0, from), Buffer.from(sql), message.subarray(to)]);
    out.writeInt32BE(out.length - 1, 1);
    return out;
  }
}
