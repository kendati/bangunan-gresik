/** Destinasi yang sudah punya data Dunia 3D di assets/dunia3d. Tambahkan slug di sini setelah menjalankan tools/bake_dunia3d.py. */
export const PLACES3D = ['alun-alun-gresik', 'alun-alun-menganti', 'gedung-nasional-indonesia', 'gelora-joko-samudro', 'gresik-universal-science', 'giri-kedaton', 'kantor-dckpkp', 'mini-soccer', 'pendopo-rumah-dinas-bupati', 'pudak-galeri', 'puskesmas-industri', 'sekolah-rakyat'];
export const has3d = b => PLACES3D.includes(b.slug);
/** Gambar kecil Dunia 3D sebuah destinasi. */
export const shot3d = slug => `assets/dunia3d/pratinjau/${slug}.webp`;
