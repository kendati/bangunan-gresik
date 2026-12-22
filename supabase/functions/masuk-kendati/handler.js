const KENDATI_URL = 'https://kvcnbyasnvpmnrbvkjjg.supabase.co';
const KENDATI_KEY = 'sb_publishable_J9EFLRjCWE9gaLgsQLKeLQ_x-Wwu3wF'; // kunci publik, sama dengan yang ada di portal
const HEAD = { 'Access-Control-Allow-Origin': 'https://kendati.github.io', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const send = (status, body) => new Response(JSON.stringify(body), { status, headers: HEAD });

/** Tukar login Google KENDATI dengan tiket masuk JESIKA sekali pakai, khusus email pengelola. */
export async function handle(req, { url, key }) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  if (req.method !== 'POST') return send(405, { error: 'metode' });
  const token = (await req.json().catch(() => null))?.token;
  if (typeof token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token.length > 8000) return send(401, { error: 'sesi' });

  const r = await fetch(KENDATI_URL + '/auth/v1/user', { headers: { apikey: KENDATI_KEY, Authorization: 'Bearer ' + token } });
  if (r.status >= 500 || r.status === 429) return send(502, { error: 'server' });
  if (!r.ok) return send(401, { error: 'sesi' });
  const user = await r.json(), email = String(user.email || '').toLowerCase();
  // KENDATI juga membuka pendaftaran email, jadi hanya identitas Google yang dipercaya.
  const google = user.identities?.some(i => i.provider === 'google' && i.identity_data?.email_verified === true && String(i.identity_data.email).toLowerCase() === email);
  if (!email || !google) return send(403, { error: 'bukan_pengelola', email });

  const api = async (path, body, method = 'POST') => {
    const a = await fetch(url + path, { method, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!a.ok) throw new Error(`${path.split('/').slice(0, 5).join('/')} ${a.status}`);
    return a.json();
  };
  try {
    const staff = await api('/rest/v1/rpc/staff_login', { p_email: email });
    if (!staff) return send(403, { error: 'bukan_pengelola', email });
    if (!staff.id) await api('/auth/v1/admin/users', { email, email_confirm: true });
    // Akun yang belum terkonfirmasi bisa didaftarkan orang lain; kata sandinya diganti acak sebelum dipakai.
    else if (!staff.confirmed) await api('/auth/v1/admin/users/' + staff.id, { email_confirm: true, password: crypto.randomUUID() + crypto.randomUUID().slice(0, 30) }, 'PUT');
    const link = await api('/auth/v1/admin/generate_link', { type: 'magiclink', email });
    return send(200, { token_hash: link.hashed_token });
  } catch (e) { console.error(e.message); return send(502, { error: 'server' }); }
}
