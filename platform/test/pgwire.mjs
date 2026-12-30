/* Lets the production driver, pg, talk to the embedded database over PostgreSQL's own network protocol.
   Connections take turns, one transaction at a time, because the embedded database has a single session. */
import net from 'node:net';
import { PGlite } from '@electric-sql/pglite';

export async function pgServer() {
  const db = new PGlite(); await db.waitReady; let held = null; const waiting = [];
  const take = s => (held === s ? null : held ? new Promise(r => waiting.push([s, r])) : void (held = s)); const release = () => { const n = waiting.shift(); held = n ? n[0] : null; n?.[1](); };
  const msg = (type, body) => { const b = Buffer.alloc(5 + body.length); b.write(type); b.writeInt32BE(4 + body.length, 1); body.copy(b, 5); return b; }; const sockets = new Set();
  const server = net.createServer(s => {
    let buf = Buffer.alloc(0); let started = false; let batch = []; let turn = Promise.resolve(); sockets.add(s); s.on('error', () => {});
    const run = data => { turn = turn.then(async () => { await take(s); let out; try { out = Buffer.from(await db.execProtocolRaw(data)); } catch (e) { console.error('bridge', e.message); s.destroy(); if (held === s) release(); return; } s.write(out); if (out.length > 5 && out[out.length - 6] === 90 && out[out.length - 1] === 73) release(); }); };
    s.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (!started) {
          if (buf.length < 8) return; const n = buf.readInt32BE(0); if (buf.length < n) return; const code = buf.readInt32BE(4); buf = buf.subarray(n); if (code === 80877103) { s.write('N'); continue; } started = true;
          const p = (k, v) => msg('S', Buffer.from(`${k}\0${v}\0`)); s.write(Buffer.concat([msg('R', Buffer.alloc(4)), p('server_version', '17.0'), p('client_encoding', 'UTF8'), p('DateStyle', 'ISO, MDY'), p('TimeZone', 'UTC'), msg('Z', Buffer.from('I'))])); continue;
        }
        if (buf.length < 5) return; const n = 1 + buf.readInt32BE(1); if (buf.length < n) return; const type = String.fromCharCode(buf[0]); batch.push(buf.subarray(0, n)); buf = buf.subarray(n);
        if (type === 'X') { s.end(); return; } if (type === 'S' || type === 'Q') { run(Buffer.concat(batch)); batch = []; }
      }
    });
    s.on('close', () => { sockets.delete(s); turn = turn.then(async () => { if (held === s) { await db.query('rollback').catch(() => {}); release(); } }); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); return { url: `postgres://test:test@127.0.0.1:${server.address().port}/test`, close: async () => { for (const s of sockets) s.destroy(); server.close(); await db.close(); } };
}
