import { db, run } from '../services/api.js';
export const all = (t, order = 'sort_order', asc = true) => run(db.from(t).select('*').order(order, { ascending: asc }));
export const save = (t, row, id) => run(id ? db.from(t).update(row).eq('id', id).select().single() : db.from(t).insert(row).select().single());
/** Baris yang ditolak RLS tidak memunculkan galat, jadi hasil kosong dianggap gagal. */
export const remove = async (t, id) => { if (!(await run(db.from(t).delete().eq('id', id).select())).length) throw new Error('Data tidak terhapus. Akun ini mungkin tidak punya izin.'); };
export const patch = async (t, id, row) => { if (!(await run(db.from(t).update(row).eq('id', id).select())).length) throw new Error('Perubahan tidak tersimpan. Akun ini mungkin tidak punya izin.'); };
export const count = async (t, col, val) => { let q = db.from(t).select('*', { count: 'exact' }); if (col) q = q.eq(col, val); return (await run(q.range(0, 0))).count; };
export const STATUS = { draft: ['Draf', ''], published: ['Terbit', 'ok'], archived: ['Arsip', 'warn'], pending: ['Menunggu', 'warn'], approved: ['Disetujui', 'ok'], rejected: ['Ditolak', 'bad'] };
export const PROVIDER = { local_pannellum: 'Panorama 360°', kuula: 'Kuula', model_3d: 'Model 3D' };
