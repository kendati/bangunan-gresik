// Preferensi pengunjung disimpan di perangkatnya sendiri.
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('jg:' + k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem('jg:' + k, JSON.stringify(v)); } catch { /* penyimpanan diblokir: fitur ini tidak wajib */ } };
let mem;
export const visitor = () => { mem ||= get('visitor') || crypto.randomUUID(); set('visitor', mem); return mem; };
export const bookmarks = () => get('bookmarks', []);
export const toggleBookmark = slug => { const b = bookmarks(), has = b.includes(slug); set('bookmarks', has ? b.filter(x => x !== slug) : [...b, slug]); return !has; };
export const history = () => get('history', []);
export const visit = path => set('history', [path, ...history().filter(p => p !== path)].slice(0, 12));
export const pref = (k, v) => v === undefined ? get('pref:' + k) : set('pref:' + k, v);
