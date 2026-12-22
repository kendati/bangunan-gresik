// Menguji penukaran login KENDATI: siapa yang boleh masuk dan siapa yang ditolak.
import test from 'node:test';
import assert from 'node:assert/strict';
import { localDb } from './local-db.mjs';
import { handle } from '../supabase/functions/masuk-kendati/handler.js';

const db = await localDb();
await db.exec(`insert into private.admin_invites values ('undangan@x.test') on conflict do nothing;
  insert into auth.users values ('00000000-0000-0000-0000-00000000000b','warga@x.test','{}',now()),('00000000-0000-0000-0000-00000000000c','palsu@x.test','{}',null);
  insert into private.admin_invites values ('palsu@x.test');`);
const staff = async e => (await db.query('select staff_login($1) j', [e])).rows[0].j;

const google = (email, over = {}) => ({ email, identities: [{ provider: 'google', identity_data: { email, email_verified: true, ...over } }] });
/** Jalankan handler dengan KENDATI dan Auth tiruan; staff_login memakai SQL asli. */
async function login(user, { token = 'a.b.c', status = 200 } = {}) {
  const calls = [], asli = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => {
    const path = new URL(u).pathname, body = o.body && JSON.parse(o.body); calls.push([o.method || 'GET', path, body]);
    if (path === '/auth/v1/user') return Response.json(user, { status });
    if (path.endsWith('/staff_login')) return Response.json(await staff(body.p_email));
    return Response.json({ hashed_token: 'tiket' });
  };
  try { const r = await handle(new Request('https://x.test', { method: 'POST', body: JSON.stringify({ token }) }), { url: 'https://jesika.test', key: 'k' }); return { status: r.status, body: await r.json(), calls }; }
  finally { globalThis.fetch = asli; }
}

test('email undangan dari Google mendapat tiket dan akunnya dibuat', async () => {
  const r = await login(google('Undangan@x.test'));
  assert.deepEqual([r.status, r.body], [200, { token_hash: 'tiket' }]);
  assert.ok(r.calls.some(c => c[0] === 'POST' && c[1] === '/auth/v1/admin/users' && c[2].email === 'undangan@x.test'));
});
test('ditolak: bukan pengelola, tanpa Google, email Google beda atau belum terverifikasi', async () => {
  for (const u of [google('warga@x.test'), google('asing@x.test'), { email: 'undangan@x.test', identities: [{ provider: 'email', identity_data: { email: 'undangan@x.test', email_verified: true } }] },
    { email: 'undangan@x.test', user_metadata: { email_verified: true } }, google('undangan@x.test', { email: 'lain@x.test' }), google('undangan@x.test', { email_verified: false })]) {
    const r = await login(u); assert.equal(r.status, 403); assert.ok(!r.calls.some(c => c[1].includes('/admin/')));
  }
});
test('token rusak atau kedaluwarsa ditolak', async () => {
  for (const o of [{ token: 'x' }, { token: 5 }, { status: 401 }, { status: 403 }]) assert.equal((await login(google('undangan@x.test'), o)).status, 401);
});
test('akun belum terkonfirmasi diganti kata sandinya sebelum tiket dibuat', async () => {
  const r = await login(google('palsu@x.test')), put = r.calls.findIndex(c => c[0] === 'PUT');
  assert.equal(r.status, 200); assert.ok(r.calls[put][2].password.length > 40); assert.ok(put < r.calls.findIndex(c => c[1].endsWith('generate_link')));
});
test('pengunjung tidak bisa memanggil staff_login', async () => {
  for (const role of ['anon', 'authenticated']) await assert.rejects(db.transaction(async tx => { await tx.exec('set local role ' + role); await tx.query(`select staff_login('undangan@x.test')`); }), /permission denied/);
});
