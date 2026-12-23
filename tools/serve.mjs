// Server pengembangan. `npm start` memakai Supabase di src/config.js.
// `npm start -- --lokal` memakai tiruan Supabase di memori (data hilang saat server berhenti), untuk mencoba admin tanpa menyentuh data asli.
// Akun uji mode lokal: admin@lokal.test, editor@lokal.test, warga@lokal.test; kata sandi: uji-lokal-360
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), local = process.argv.includes('--lokal'), port = +(process.env.PORT || (local ? 5174 : 5173));
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp4: 'video/mp4', wav: 'audio/wav', glb: 'model/gltf-binary' };
const J = (r, code, body, h = {}) => { r.writeHead(code, { 'content-type': 'application/json', ...h }); r.end(body === undefined ? '' : JSON.stringify(body)); };
const api = local ? await emulator() : null;

http.createServer(async (q, r) => {
  const u = new URL(q.url, `http://localhost:${port}`);
  try {
    if (api && /^\/(rest|auth|storage)\/v1\//.test(u.pathname)) return await api(q, r, u);
    if (api && u.pathname === '/src/config.js') { r.writeHead(200, { 'content-type': MIME.js }); return r.end(`export const SUPABASE_URL=location.origin;export const SUPABASE_KEY='lokal';`); }
    let f = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
    if (!f.startsWith(root) || /[\\/](\.|node_modules)/.test(f.slice(root.length - 1))) { r.writeHead(404); return r.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-cache', 'content-length': fs.statSync(f).size });
    fs.createReadStream(f).pipe(r);
  } catch (e) { console.error(e); if (!r.headersSent) J(r, 500, { message: e.message, code: e.code }); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${local ? ' (mode lokal)' : ''}`));

/** Bagian kecil dari API Supabase yang dipakai aplikasi ini; aturan akses tetap dijalankan oleh RLS asli dari migrasi. */
async function emulator() {
  const { localDb, seedSql } = await import('../tests/local-db.mjs');
  const db = await localDb(), PW = 'uji-lokal-360', files = new Map(), users = {};
  await db.exec(seedSql());
  // Berkas unggahan emulator beralamat http://localhost, sedangkan aturan aslinya hanya menerima https.
  await db.exec(`do $$ declare c record; begin for c in select conname, conrelid::regclass t, pg_get_constraintdef(oid) d from pg_constraint where contype='c' and connamespace='public'::regnamespace and pg_get_constraintdef(oid) like '%^(https://|assets/)%' or conname='media_assets_url_check'
    loop execute format('alter table %s drop constraint %I, add constraint %I %s', c.t, c.conname, c.conname, replace(replace(c.d, '^(https://|', '^(https://|http://localhost:|'), '^https://''', '^http''')); end loop; end $$`);
  for (const [i, n] of ['admin', 'editor', 'warga'].entries()) { const id = `00000000-0000-4000-8000-00000000000${i + 1}`; users[id] = `${n}@lokal.test`; await db.query('insert into auth.users values ($1,$2)', [id, users[id]]); if (n !== 'warga') await db.query('update profiles set role=$1 where id=$2', [n, id]); }
  const id = s => { if (!/^[a-z_]+$/.test(s)) throw new Error('nama tidak valid: ' + s); return `"${s}"`; };
  const user = i => ({ id: i, aud: 'authenticated', role: 'authenticated', email: users[i], app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() });
  const sandi = {};
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  return async (q, r, u) => {
    const chunks = []; for await (const c of q) chunks.push(c);
    const raw = Buffer.concat(chunks), sub = (() => { try { return JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).sub; } catch { return null; } })();
    const as = fn => db.transaction(async t => { await t.exec(`set local role ${sub ? 'authenticated' : 'anon'}; set local test.uid='${users[sub] ? sub : ''}'; set local "request.headers"='{"cf-connecting-ip":"127.0.0.1"}'`); return fn(t); });
    const p = u.pathname.split('/').slice(3), body = () => JSON.parse(raw.toString() || '{}');
    try {
      if (u.pathname.startsWith('/auth/')) {
        if (p[0] === 'token') { const b = body(), i = u.searchParams.get('grant_type') === 'refresh_token' ? b.refresh_token : Object.keys(users).find(k => users[k] === b.email && b.password === (sandi[k] ?? PW)); if (!users[i]) return J(r, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); const exp = Math.floor(Date.now() / 1000) + 3600; return J(r, 200, { access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: i, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: i, user: user(i) }); }
        if (p[0] === 'user' && q.method === 'PUT' && sub) sandi[sub] = body().password;
        if (p[0] === 'user') return sub ? J(r, 200, user(sub)) : J(r, 401, { msg: 'no' });
        return J(r, p[0] === 'logout' ? 204 : 501);
      }
      if (u.pathname.startsWith('/storage/')) {
        const [, k, ...rest] = p;
        if (k === 'public' || k === 'signed') { const f = files.get(rest.join('/')); if (!f) return J(r, 404, {}); r.writeHead(200, { 'content-type': f.type }); return r.end(f.data); }
        if (k === 'sign') { const n = rest.slice(1).join('/'), x = await as(t => t.query('select 1 from storage.objects where bucket_id=$1 and name=$2', [rest[0], n])); return x.rows.length ? J(r, 200, { signedURL: `/object/signed/${rest.join('/')}?token=x` }) : J(r, 400, { message: 'not found' }); }
        if (q.method === 'DELETE') { const { prefixes } = body(); await as(t => t.query('delete from storage.objects where bucket_id=$1 and name=any($2)', [k, prefixes])); prefixes.forEach(n => files.delete(`${k}/${n}`)); return J(r, 200, prefixes.map(name => ({ name }))); }
        const form = await new Response(raw, { headers: { 'content-type': q.headers['content-type'] } }).formData(), f = form.get(''), n = rest.map(decodeURIComponent).join('/');
        const { rows: [bk] } = await db.query('select * from storage.buckets where id=$1', [k]);
        if (f.size > bk.file_size_limit || !bk.allowed_mime_types.includes(f.type)) return J(r, 400, { statusCode: '415', error: 'invalid', message: 'mime type or size not supported: ' + f.type });
        await as(t => t.query('insert into storage.objects (bucket_id,name) values ($1,$2)', [k, n])); files.set(`${k}/${n}`, { type: f.type, data: Buffer.from(await f.arrayBuffer()) });
        return J(r, 200, { Key: `${k}/${n}`, path: n });
      }
      if (p[0] === 'rpc') { const b = body(), ks = Object.keys(b); await as(t => t.query(`select public.${id(p[1])}(${ks.map((k, i) => `${id(k)} => $${i + 1}`)})`, ks.map(k => b[k]))); return J(r, 204); }
      const T = `public.${id(p[0])}`, vals = [], w = [], sp = u.searchParams, prefer = q.headers.prefer || '';
      for (const [k, v] of sp) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue; const [, op, x] = v.match(/^(eq|neq|gt|in|is)\.(.*)$/s); if (op === 'is') { w.push(`${id(k)} is null`); continue; } vals.push(op === 'in' ? x.slice(1, -1).split(',').map(s => s.replace(/^"|"$/g, '')) : x); w.push(op === 'in' ? `${id(k)}::text = any($${vals.length})` : `${id(k)} ${{ eq: '=', neq: '<>', gt: '>' }[op]} $${vals.length}`); }
      const where = w.length ? ' where ' + w.join(' and ') : '', one = /pgrst\.object/.test(q.headers.accept || ''), ret = /representation/.test(prefer) ? ' returning *' : '';
      const send = (rows, h) => one ? rows.length === 1 ? J(r, 200, rows[0], h) : J(r, 406, { code: 'PGRST116', message: 'rows: ' + rows.length }) : J(r, 200, rows, h);
      if (q.method === 'GET' || q.method === 'HEAD') {
        const ord = sp.get('order')?.split(',').map(o => { const [c, d] = o.split('.'); return `${id(c)} ${d === 'desc' ? 'desc' : 'asc'}`; }), lim = +sp.get('limit') || 1000, off = +sp.get('offset') || 0;
        const [rows, n] = await as(async t => [(await t.query(`select * from ${T}${where}${ord ? ' order by ' + ord : ''} limit ${lim} offset ${off}`, vals)).rows, /count/.test(prefer) ? (await t.query(`select count(*)::int n from ${T}${where}`, vals)).rows[0].n : null]);
        const h = n == null ? {} : { 'content-range': `${rows.length ? `${off}-${off + rows.length - 1}` : '*'}/${n}` };
        return q.method === 'HEAD' ? J(r, 200, undefined, h) : send(rows, h);
      }
      if (q.method === 'DELETE') { const x = await as(t => t.query(`delete from ${T}${where}${ret}`, vals)); return ret ? send(x.rows) : J(r, 204); }
      const b = [body()].flat(), cols = Object.keys(b[0]).map(id), up = /merge-duplicates/.test(prefer);
      const x = q.method === 'PATCH' ? await as(t => t.query(`update ${T} set (${cols}) = row(${cols.map(c => 'j.' + c)}) from jsonb_populate_record(null::${T}, $${vals.length + 1}) j${where.replace(/"([a-z_]+)"/g, `${T}."$1"`)}${ret && ` returning ${T}.*`}`, [...vals, JSON.stringify(b[0])]))
        : await as(t => t.query(`insert into ${T} (${cols}) select ${cols} from jsonb_populate_recordset(null::${T}, $1)${up ? ` on conflict (${id(sp.get('on_conflict') || 'id')}) do update set ${cols.map(c => `${c}=excluded.${c}`)}` : ''}${ret}`, [JSON.stringify(b)]));
      return ret ? send(x.rows) : J(r, 201);
    } catch (e) { return J(r, e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }); }
  };
}
