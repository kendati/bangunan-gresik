// Menguji migrasi, RLS, dan RPC di Postgres lokal (PGlite) dengan tiruan skema auth/storage Supabase.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { localDb, seedSql } from './local-db.mjs';

const db = await localDb();
const U = { admin: '00000000-0000-0000-0000-00000000000a', user: '00000000-0000-0000-0000-00000000000b' };
await db.exec(`insert into auth.users values ('${U.admin}','admin@x.test','{"role":"admin"}'),('${U.user}','user@x.test','{"role":"admin"}');
  update public.profiles set role='admin' where id='${U.admin}';
  insert into buildings (id,slug,name,status) values ('10000000-0000-0000-0000-000000000001','uji-publik','Uji Publik','published'),('10000000-0000-0000-0000-000000000002','uji-draf','Uji Draf','draft');
  insert into scenes (id,building_id,slug,title,panorama_url,status) values
   ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','a','Scene A','assets/a.webp','published'),
   ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','b','Scene B','assets/b.webp','published');`);
const B = '10000000-0000-0000-0000-000000000001', S = '20000000-0000-0000-0000-000000000001';

const as = async (who, sql, params = [], ip = '1.1.1.1') => db.transaction(async tx => {
  await tx.exec(`set local role ${who === 'anon' ? 'anon' : 'authenticated'}; set local test.uid='${U[who] ?? ''}'; set local "request.headers"='{"cf-connecting-ip":"${ip}"}'`);
  return (await tx.query(sql, params)).rows;
});
const vis = n => `aaaaaaaa-0000-0000-0000-${String(n).padStart(12, '0')}`;
const comment = (over = {}, ip) => {
  const p = { scene: S, pitch: -12.5, yaw: 140.25, nick: 'Budi', title: 'Nonton bersama', content: 'Kenangan keluarga.', cat: null, v: vis(1), photo: null, web: null, ...over };
  return as('anon', 'select submit_comment($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', Object.values(p), ip);
};

test('peran dari metadata pendaftaran diabaikan', async () => {
  assert.equal((await db.query(`select role from profiles where id='${U.user}'`)).rows[0].role, 'user');
});
test('tamu hanya melihat bangunan dan scene terbit', async () => {
  assert.deepEqual((await as('anon', `select slug from buildings where slug like 'uji-%'`)).map(r => r.slug), ['uji-publik']);
  assert.equal((await as('anon', `select 1 from scenes where slug='b'`)).length, 0);
  assert.equal((await as('user', `select 1 from buildings where slug='uji-draf'`)).length, 0);
  assert.equal((await as('admin', `select 1 from buildings where slug='uji-draf'`)).length, 1);
});
test('non-admin tidak bisa mengubah konten atau perannya', async () => {
  for (const who of ['anon', 'user']) {
    await assert.rejects(as(who, `insert into buildings (slug,name) values ('jahat','Jahat')`));
    await assert.rejects(as(who, `insert into comments (building_id,scene_id,nickname,title,content,pitch,yaw,moderation_status) values ('${B}','${S}','xx','xxx','xxxxx',0,0,'approved')`));
    await assert.rejects(as(who, `select * from private.submissions`));
    await assert.rejects(as(who, `select private.guard('x',null,'${vis(1)}',1,1,false)`));
  }
  assert.equal((await as('user', `update profiles set role='admin' where id='${U.user}' returning 1`)).length, 0);
  assert.equal((await as('user', `update buildings set name='Diretas' returning 1`)).length, 0);
  assert.equal((await as('user', `select 1 from audit_logs`)).length, 0);
  await assert.rejects(as('anon', `select 1 from profiles`));
});
test('komentar: koordinat tersimpan, menunggu moderasi, lalu tampil', async () => {
  await comment();
  assert.equal((await as('anon', 'select 1 from comments')).length, 0);
  const [c] = await as('admin', 'select * from comments');
  assert.equal(c.moderation_status, 'pending');
  assert.deepEqual([c.pitch, c.yaw, c.building_id], [-12.5, 140.25, B]);
  await as('admin', `update comments set moderation_status='approved' where id=$1`, [c.id]);
  const [p] = await as('anon', 'select pitch,yaw,published_at from comments');
  assert.equal(p.yaw, 140.25); assert.ok(p.published_at);
  await as('anon', 'select report_comment($1,$2)', [c.id, vis(9)]);
  await assert.rejects(as('anon', 'select report_comment($1,$2)', [c.id, vis(9)]), /sudah/);
});
test('komentar: berlaku untuk panorama Kuula, tidak untuk model 3D', async () => {
  const K = '20000000-0000-0000-0000-00000000000a', M = '20000000-0000-0000-0000-00000000000b';
  await db.exec(`insert into scenes (id,building_id,slug,title,provider,kuula_url,model_url,status) values ('${K}','${B}','k','Uji Kuula','kuula','https://kuula.co/share/LTGkD',null,'published'),('${M}','${B}','m','Uji Model','model_3d',null,'assets/m.glb','published')`);
  await comment({ scene: K, v: vis(77) }, '7.7.7.7');
  assert.equal((await db.query(`select moderation_status s from comments where scene_id='${K}'`)).rows[0].s, 'pending');
  await assert.rejects(comment({ scene: M, v: vis(78) }, '7.7.7.8'), /Scene tidak ditemukan/);
  await db.exec(`delete from scenes where id in ('${K}','${M}')`);
});
test('komentar: validasi server, honeypot, dan batas kiriman', async () => {
  const n = async () => (await db.query('select count(*)::int n from comments')).rows[0].n;
  const before = await n();
  await comment({ web: 'http://bot' }, '3.3.3.3');
  assert.equal(await n(), before);
  await assert.rejects(comment({ nick: 'x' }, '3.3.3.3'));
  await assert.rejects(comment({ pitch: 200 }, '3.3.3.3'));
  await assert.rejects(comment({ scene: '20000000-0000-0000-0000-000000000002' }, '3.3.3.3'), /tidak ditemukan/);
  await assert.rejects(comment({ content: 'http://a.id http://b.id' }, '3.3.3.3'), /tautan/);
  await assert.rejects(comment({ photo: 'tidak-ada.jpg' }, '3.3.3.3'), /Foto/);
  for (let i = 0; i < 5; i++) await comment({ v: vis(20 + i) }, '4.4.4.4');
  await assert.rejects(comment({ v: vis(30) }, '4.4.4.4'), /Terlalu banyak/);
});
test('rating: satu per pengunjung, rata-rata dihitung dari yang disetujui', async () => {
  const rate = (r, v, ip) => as('anon', 'select submit_rating($1,$2,$3,$4,$5,$6)', [B, r, 'Sari', '', '', vis(v)], ip);
  await rate(5, 1, '5.5.5.1'); await rate(4, 2, '5.5.5.2'); await rate(1, 3, '5.5.5.3');
  await assert.rejects(rate(5, 1, '5.5.5.4'), /sudah/);
  await assert.rejects(rate(6, 5, '5.5.5.5'));
  await as('admin', `update ratings set moderation_status='approved' where rating>=4`);
  const [s] = await as('anon', `select * from building_stats where building_id=$1`, [B]);
  assert.equal(Number(s.rating_avg), 4.5); assert.equal(s.rating_count, 2); assert.deepEqual(s.rating_dist, [0, 0, 0, 1, 1]);
});
test('hotspot dan URL Kuula divalidasi di server', async () => {
  const kuula = u => as('admin', `insert into scenes (building_id,slug,title,provider,kuula_url) values ('${B}','k'||floor(random()*1e9)::int,'Kuula','kuula',$1)`, [u]);
  await kuula('https://kuula.co/share/collection/7PYZK?logo=1');
  await kuula('https://kuula.co/share/NfSJ2/collection/7PYZK');
  await kuula('https://kuula.co/share/NfSJ2');
  for (const u of ['https://kuula.co/profile/kl16748', 'https://evil.id/share/collection/7PYZK', 'javascript:alert(1)', 'https://kuula.co.evil.id/share/x', 'https://kuula.co/share/collection/'])
    await assert.rejects(kuula(u), undefined, u);
  await as('admin', `insert into hotspots (scene_id,type,title,pitch,yaw,target_scene_id) values ('${S}','scene','Pindah',-10,20,'20000000-0000-0000-0000-000000000002')`);
  const [h] = await as('admin', `select target_building_id t from hotspots where title='Pindah'`);
  assert.equal(h.t, '10000000-0000-0000-0000-000000000002');
  await assert.rejects(as('admin', `insert into hotspots (scene_id,type,title,pitch,yaw,target_url) values ('${S}','link','x',0,0,'javascript:alert(1)')`));
});
test('foto tamu privat sampai disetujui', async () => {
  const f = 'bbbbbbbb-0000-0000-0000-000000000001.jpg';
  await as('anon', `insert into storage.objects (bucket_id,name) values ('comment-photos',$1)`, [f]);
  await assert.rejects(as('anon', `insert into storage.objects (bucket_id,name) values ('comment-photos','../x.html')`));
  await assert.rejects(as('anon', `insert into storage.objects (bucket_id,name) values ('media','x.jpg')`));
  await assert.rejects(as('user', `insert into storage.objects (bucket_id,name) values ('media','x.jpg')`));
  await comment({ photo: f }, '6.6.6.6');
  const see = () => as('anon', `select 1 from storage.objects where name=$1`, [f]);
  assert.equal((await see()).length, 0);
  await as('admin', `update comments set moderation_status='approved' where photo_path=$1`, [f]);
  assert.equal((await see()).length, 1);
});
test('aksi admin tercatat dan admin terakhir tidak bisa dicopot', async () => {
  assert.ok((await as('admin', `select 1 from audit_logs where table_name='comments' and action='update'`)).length);
  await assert.rejects(as('admin', `update profiles set role='user' where id='${U.admin}'`), /minimal satu admin/);
});
test('seed.sql memenuhi semua aturan tabel dan aman dijalankan dua kali', async () => {
  const sql = seedSql(), seed = JSON.parse(fs.readFileSync(new URL('../assets/data/seed.json', import.meta.url)));
  await db.exec(sql); await db.exec(sql);
  const { rows: [r] } = await db.query('select (select count(*) from hotspots where title<>$1)::int h, (select count(*) from scenes)::int s', ['Pindah']);
  assert.equal(r.h, seed.hotspots.length); assert.equal(r.s, seed.scenes.length + 2 + 3);
  // Koordinat perkiraan boleh tampil (diberi label di situs), asal sumbernya tercatat.
  assert.equal((await as('anon', `select 1 from buildings where not coord_verified and not is_sample and latitude is not null and coord_source is null`)).length, 0);
});
test('undangan admin hanya berlaku setelah email terkonfirmasi, sekali pakai', async () => {
  const role = async n => (await db.query(`select role from profiles where email='${n}'`)).rows[0].role;
  await db.exec(`insert into private.admin_invites values ('undang@x.test');
    insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000c1','Undang@x.test')`);
  assert.equal(await role('Undang@x.test'), 'user');
  await db.exec(`update auth.users set email_confirmed_at=now() where email='Undang@x.test'`);
  assert.equal(await role('Undang@x.test'), 'admin');
  assert.equal((await db.query('select 1 from private.admin_invites')).rows.length, 0);
  await assert.rejects(as('user', 'select * from private.admin_invites'));
  await db.exec(`insert into auth.users (id,email,email_confirmed_at) values ('00000000-0000-0000-0000-0000000000c2','lain@x.test',now())`);
  assert.equal(await role('lain@x.test'), 'user');
});
test('fitur studio: tampilan hotspot, teks, gambar tempel, dan tautan telepon divalidasi', async () => {
  const add = (type, o = {}) => { const r = { scene_id: S, type, title: 'Studio', pitch: 0, yaw: 0, ...o }, k = Object.keys(r); return as('admin', `insert into hotspots (${k}) values (${k.map((_, i) => '$' + (i + 1))}) returning *`, Object.values(r)); };
  const [t] = await add('text', { style: { size: 150, mode: 'lantai' } }); assert.equal(t.style.size, 150);
  await add('sticker', { media_url: 'https://x.test/a.png' }); await assert.rejects(add('sticker'));
  await add('link', { target_url: 'tel:+62311234567' }); await add('link', { target_url: 'mailto:a@b.id' });
  await assert.rejects(add('kuula', { target_url: 'tel:123' })); await assert.rejects(add('link', { target_url: 'javascript:alert(1)' })); await assert.rejects(add('info', { style: '[]' }));
  await db.exec(`delete from hotspots where title='Studio'`);
});
test('kunjungan: dihitung per scene terbit dan hanya dibaca pengelola', async () => {
  for (let i = 0; i < 3; i++) await as('anon', 'select view_scene($1)', [S]);
  await as('anon', 'select view_scene($1)', ['20000000-0000-0000-0000-000000000002']); // bangunannya draf
  assert.deepEqual((await as('admin', 'select scene_id, total, month from scene_view_totals')).map(r => ({ ...r })), [{ scene_id: S, total: 3, month: 3 }]);
  assert.equal((await as('user', 'select 1 from scene_views')).length, 0);
  await assert.rejects(as('anon', 'select 1 from scene_views')); await assert.rejects(as('anon', `insert into scene_views (scene_id) values ('${S}')`));
});
test('media yang dipakai di pengaturan baru terhitung dipakai', async () => {
  const u = 'https://x.test/musik.mp3'; await db.query(`insert into media_assets (kind,title,path,url,mime,size_bytes) values ('audio','m','m.mp3',$1,'audio/mpeg',1)`, [u]);
  const used = async () => Number((await as('admin', 'select used from media_usage u join media_assets m on m.id=media_id where m.url=$1', [u]))[0].used);
  assert.equal(await used(), 0);
  await as('admin', 'update buildings set tour=$1 where id=$2', [{ audio: u }, B]); await as('admin', 'update scenes set settings=$1 where id=$2', [{ audio: u }, S]);
  assert.equal(await used(), 2);
});
