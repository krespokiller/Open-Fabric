// The little of the PostgreSQL protocol that the reference services need: connect, one simple query at a time, close.
import net from 'node:net';

export function connect(url) {
  const at = new URL(url);
  const socket = net.connect({ host: at.hostname, port: Number(at.port || 5432) });
  socket.setNoDelay(true);
  let data = Buffer.alloc(0), waiting = null, rows = [], problem = null, names = [];
  const end = (error) => { client.dead = true; socket.destroy(); const w = waiting; waiting = null; w?.reject(error); };
  const client = {
    dead: false,
    query(text) {
      if (client.dead) return Promise.reject(Object.assign(new Error('the connection is closed'), { code: 'CLOSED' }));
      return new Promise((resolve, reject) => { waiting = { resolve, reject }; rows = []; problem = null; send('Q', Buffer.from(`${text}\0`)); });
    },
    close: () => end(new Error('closed')),
  };
  const send = (type, body) => { const head = Buffer.alloc(5); head.write(type); head.writeInt32BE(body.length + 4, 1); socket.write(Buffer.concat([head, body])); };
  function message(type, body) {
    if (type === 'R') {
      const kind = body.readInt32BE(0);
      if (kind === 3) send('p', Buffer.from(`${decodeURIComponent(at.password)}\0`));
      else if (kind !== 0) end(new Error('this client knows only trust and plain passwords'));
    } else if (type === 'T') {
      names = []; let p = 2;
      for (let n = body.readInt16BE(0); n > 0; n--) { const z = body.indexOf(0, p); names.push(body.toString('utf8', p, z)); p = z + 19; }
    } else if (type === 'D') {
      const row = {}; let p = 2;
      for (const name of names) { const size = body.readInt32BE(p); p += 4; row[name] = size < 0 ? null : body.toString('utf8', p, p + size); p += Math.max(0, size); }
      rows.push(row);
    } else if (type === 'E') {
      const parts = Object.fromEntries(body.toString('utf8').split('\0').filter(Boolean).map((x) => [x[0], x.slice(1)]));
      problem = Object.assign(new Error(parts.M), { code: parts.C });
      if (parts.S === 'FATAL') end(problem);
    } else if (type === 'Z') {
      const w = waiting; waiting = null;
      if (problem) w?.reject(problem); else w?.resolve(rows);
    }
  }
  socket.on('data', (part) => {
    data = Buffer.concat([data, part]);
    while (data.length >= 5) { const size = data.readInt32BE(1) + 1; if (data.length < size) break; const body = data.subarray(5, size), type = String.fromCharCode(data[0]); data = data.subarray(size); message(type, body); }
  });
  socket.on('error', (error) => end(error));
  socket.on('close', () => end(Object.assign(new Error('the connection was lost'), { code: 'LOST' })));
  return new Promise((resolve, reject) => {
    waiting = { resolve: () => resolve(client), reject };
    socket.on('connect', () => {
      const body = Buffer.concat([Buffer.from([0, 3, 0, 0]), Buffer.from(`user\0${decodeURIComponent(at.username)}\0database\0${at.pathname.slice(1)}\0\0`)]);
      const head = Buffer.alloc(4); head.writeInt32BE(body.length + 4); socket.write(Buffer.concat([head, body]));
    });
  });
}
