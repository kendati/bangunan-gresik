import fs from 'node:fs';
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url || '')) throw new Error('SUPABASE_URL tidak valid.');
const role = k => { try { return JSON.parse(atob(k.split('.')[1])).role; } catch { return null; } };
if (!(/^sb_publishable_/.test(key || '') || role(key || '') === 'anon')) throw new Error('Pakai publishable/anon key. Secret key tidak boleh masuk ke frontend.');
fs.writeFileSync(new URL('../src/config.js', import.meta.url), `// Dibuat oleh \`npm run config\` dari .env. Hanya berisi nilai publik: publishable key dilindungi RLS.
// Jangan pernah menaruh service_role atau secret key di sini.
export const SUPABASE_URL = '${url}';
export const SUPABASE_KEY = '${key}';
`);
console.log('src/config.js diperbarui.');
