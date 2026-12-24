/** Memasang sw.js di akar situs, supaya pengunjung selalu mendapat versi terbaru. */
navigator.serviceWorker?.register(new URL('../../sw.js', import.meta.url)).catch(e => console.warn('sw.js tidak terpasang', e));
