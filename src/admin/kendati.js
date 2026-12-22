import { SUPABASE_URL } from '../config.js';

// Portal KENDATI ada di origin yang sama, jadi sesi Google-nya terbaca di sini. Izin tetap diputuskan server.
const kendati = window.supabase.createClient('https://kvcnbyasnvpmnrbvkjjg.supabase.co', 'sb_publishable_J9EFLRjCWE9gaLgsQLKeLQ_x-Wwu3wF', { auth: { flowType: 'pkce', detectSessionInUrl: false } });

/** Masuk JESIKA memakai sesi KENDATI. Hasil: { ok }, { email } bila bukan pengelola, atau null bila belum login di KENDATI. */
export async function useKendati(db) {
  const { data } = await kendati.auth.getSession();
  if (!data.session) return null;
  const r = await fetch(SUPABASE_URL + '/functions/v1/masuk-kendati', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: data.session.access_token }) }).catch(() => null);
  if (r?.status === 401) return null;
  if (r?.status === 403) return { email: data.session.user.email };
  const { error } = r?.ok ? await db.auth.verifyOtp({ type: 'magiclink', token_hash: (await r.json()).token_hash }) : { error: 1 };
  if (error) throw new Error('Login KENDATI belum bisa diperiksa. Coba lagi sebentar.');
  return { ok: true };
}
/** Buka login Google KENDATI. Portal mengembalikan pengguna ke sini setelah masuk (assets/kendati-auth.js). */
export async function openKendati() {
  localStorage.setItem('jesikaLogin', Date.now());
  const { error } = await kendati.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: 'https://kendati.github.io/', queryParams: { prompt: 'select_account' } } });
  if (error) throw new Error('Halaman login Google belum bisa dibuka. Coba lagi.');
}
