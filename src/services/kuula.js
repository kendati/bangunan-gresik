const RE = /^https:\/\/kuula\.co\/share\/(?:collection\/([A-Za-z0-9]+)|([A-Za-z0-9]+)(?:\/collection\/([A-Za-z0-9]+))?)$/;
/** Normalkan link Kuula (share, post, atau kode iframe) menjadi URL embed. Melempar galat yang bisa ditampilkan. */
export function parseKuula(input) {
  const s = String(input || '').trim(), src = s.match(/<iframe[^>]+src=["']([^"']+)/i)?.[1] || s;
  let u;
  try { u = new URL(src.replace(/&amp;/g, '&')); } catch { throw new Error('Tempel link lengkap yang diawali https://kuula.co/'); }
  if (u.protocol !== 'https:' || !/^(www\.)?kuula\.co$/.test(u.hostname)) throw new Error('Link harus dari kuula.co.');
  if (/^\/profile\//.test(u.pathname)) throw new Error('Ini link profil, bukan panorama. Buka panoramanya di Kuula, pilih Share, lalu salin link-nya.');
  const p = u.pathname.replace(/\/+$/, '').replace(/^\/post\//, '/share/'), m = ('https://kuula.co' + p).match(RE);
  if (!m || m[2] === 'collection') throw new Error('Format tidak dikenali. Contoh: https://kuula.co/share/collection/ID atau https://kuula.co/share/ID');
  return { url: 'https://kuula.co' + p, collection: m[1] || m[3] || null, post: m[2] || null };
}
export const kuulaEmbed = u => parseKuula(u).url + '?logo=0&info=0&fs=0&vr=0&thumbs=0&sd=1';
