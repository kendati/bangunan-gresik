let data;
/** Garis tanah foto yang bisa dijalani, menurut panorama_url. Kosong bila gagal diunduh. */
export const photos = () => data ||= fetch(new URL('../../assets/dunia/foto.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { console.warn('Data dunia tidak dimuat', e); data = null; return {}; });
export const walkable = (s, foto) => s.provider === 'local_pannellum' && !!foto[s.panorama_url] && s.latitude != null && s.heading != null && s.altitude_m > 0;
