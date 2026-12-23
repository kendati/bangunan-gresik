/** Alamat pemutar untuk link YouTube atau Vimeo; null bila bukan salah satunya. */
export function videoEmbed(link) {
  let u; try { u = new URL(link); } catch { return null; }
  const h = u.hostname.replace(/^(www|m)\./, ''), p = u.pathname.split('/').filter(Boolean);
  const yt = h === 'youtu.be' ? p[0] : h === 'youtube.com' ? u.searchParams.get('v') || (['embed', 'shorts', 'live'].includes(p[0]) ? p[1] : null) : null;
  if (yt && /^[\w-]{6,20}$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`;
  const vm = h === 'vimeo.com' ? p[0] : h === 'player.vimeo.com' ? p[1] : null;
  return vm && /^\d+$/.test(vm) ? `https://player.vimeo.com/video/${vm}?autoplay=1` : null;
}
