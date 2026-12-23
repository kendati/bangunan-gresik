let data;
/** Garis tanah foto yang bisa dijalani, menurut panorama_url. Kosong bila gagal diunduh. */
export const photos = () => data ||= fetch(new URL('../../assets/dunia/foto.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { console.warn('Data dunia tidak dimuat', e); data = null; return {}; });
/** Foto yang penuh orang duduk. Dari lantai orangnya tampak rebah, jadi pengunjung melayang setinggi kamera. */
export const HOVER = ['assets/panoramas/sekolah-rakyat/aula.webp'];
const placed = s => s.provider === 'local_pannellum' && s.latitude != null && s.heading != null && s.altitude_m > 0;
export const walkable = (s, foto) => placed(s) && !!foto[s.panorama_url];
/** Foto udara: tanahnya cukup datar bila dilihat dari atas, jadi bisa diterbangi tanpa garis tanah. */
export const flyable = s => placed(s) && s.altitude_m > 12 && /udara/.test(s.slug + s.title.toLowerCase() + s.panorama_url);
