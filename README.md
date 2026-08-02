# A Letter for Mica

Game petualangan dua scene dengan love locket sebagai hadiah terakhir. Setelah
puzzle perpustakaan selesai dan jalan rahasia dimasuki, pemain melihat pesan
utama di layar hitam lalu dapat membuka locket, melihat dua foto, mendengarkan
lagu, dan membaca surat.

## Isi hadiah terakhir

Semua konten personal berada di satu tempat:

- `final-gift/content/photo-left.jpg` — foto sisi kiri love locket.
- `final-gift/content/photo-right.jpg` — foto sisi kanan love locket.
- `final-gift/content/music.mp3` — lagu hadiah, diputar berulang pada volume 50%.
- `final-gift/content/letter.txt` — isi surat yang muncul dari locket.

Nama dan lokasi keempat file tersebut sebaiknya tidak diubah. Untuk mengganti
hadiah, cukup timpa file dengan nama yang sama. Format tebal Markdown `**teks**`
di `letter.txt` akan dibersihkan otomatis sebelum surat ditampilkan.

Love locket dikunci ke model hati. Pilihan model dan tombol “Make your own”
tidak tersedia di versi hadiah ini.

## Audio

- Volume awal musik dan ambience game: 50%.
- Volume lagu pada love locket: 50%.
- Widget volume game tetap tersedia selama puzzle. Saat hadiah dibuka, kontrol
  itu diteruskan ke slider khusus di layar locket; nilai keduanya tetap sinkron.

## Struktur deploy

Folder ini sudah merupakan web statis siap deploy. Upload isi folder ini dengan
struktur yang tetap sama:

- `index.html`
- `style.css`
- `fonts.css`
- `js/`
- `asset/`
- `final-gift/`

Gunakan hosting statis melalui HTTPS. Jangan membuka `index.html` langsung dari
File Explorer karena modul JavaScript, audio, dan model GLB membutuhkan server
HTTP.

Mode layout debug, FPS monitor, test suite, laporan performa, build lama, aset
sumber, dan dependensi pengembangan tidak disertakan pada folder deploy aktif.
