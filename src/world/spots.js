let data;
/** Garis tanah foto yang bisa dijalani, menurut panorama_url. Kosong bila gagal diunduh. */
export const photos = () => data ||= fetch(new URL('../../assets/dunia/foto.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { console.warn('Data dunia tidak dimuat', e); data = null; return {}; });
/** Foto yang penuh orang duduk. Dari lantai orangnya tampak rebah, jadi pengunjung melayang setinggi kamera. */
export const HOVER = ['assets/panoramas/sekolah-rakyat/aula.webp'];
/** Posisi foto yang tidak menyimpan GPS, dihitung dari sudut lapangan yang tampak di dua foto (galat beberapa meter). Koordinat di database selalu didahulukan. */
export const POSISI = { 'assets/panoramas/mini-soccer/udara-13m.webp': [-7.165308, 112.601796] };
const HIGH = 12, EYE = 1.6, kuula = s => s.provider === 'kuula' && !!s.kuula_url, own = s => (s.provider === 'local_pannellum' && !!s.panorama_url) || kuula(s);
/** Tinggi kamera. Kuula tidak menyimpannya, jadi dibaca dari judul ("Udara 40 m") atau dikira-kira dari jenis fotonya. */
const tall = s => s.altitude_m > 0 ? s.altitude_m : !kuula(s) ? EYE : +s.title.match(/(\d+)\s*m\b/i)?.[1] || (/udara|atas/i.test(s.title) ? 35 : /depan/i.test(s.title) ? 9 : 3), high = s => tall(s) > HIGH;
/** Semua foto 360, termasuk yang ada di Kuula, bisa dimasuki. Yang rendah, atau yang punya garis tanah, bisa dijalani. */
export const walkable = (s, foto) => own(s) && (!!foto[s.panorama_url] || !high(s));
/** Foto udara: tanahnya cukup datar bila dilihat dari atas, jadi bisa diterbangi tanpa garis tanah. */
export const flyable = s => own(s) && high(s);
/** Foto sebuah lokasi yang bisa dimasuki: yang dijalani dulu, lalu yang diterbangi. */
export const enterable = (b, foto) => [...b.scenes.filter(s => walkable(s, foto)), ...b.scenes.filter(s => !walkable(s, foto) && flyable(s))];
/** Lengkapi foto yang datanya belum penuh: posisi dari bangunannya, tinggi setinggi mata orang, arah ke utara. */
export const settle = (s, b) => { const [lat, lon] = POSISI[s.panorama_url] || [b.latitude, b.longitude], at = s.latitude != null && s.longitude != null; return { ...s, latitude: at ? s.latitude : lat, longitude: at ? s.longitude : lon, heading: s.heading ?? 0, altitude_m: tall(s) }; };
/** Garis tanah foto. Yang belum digambar memakai lingkaran datar selebar tiga kali tinggi kamera, minimal 5 m. */
export const lineOf = (s, foto) => foto[s.panorama_url] || [[0, -Math.atan(s.altitude_m / Math.max(5, s.altitude_m * 3)) * 180 / Math.PI]];
