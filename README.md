![Built with AI assistance](https://img.shields.io/badge/%F0%9F%A4%96-Built%20with%20AI%20assistance-121214?style=flat-square&labelColor=f0a03c)

# Recall

**Materi ujian, satu checklist.** Recall mengubah kisi-kisi, handout, slide, dan PDF dari guru menjadi satu checklist belajar yang bisa dicentang, dikuis, diekspor, dan dicetak — sepenuhnya di peramban, tanpa unggah, akun, server, OCR, atau AI.

Recall adalah aplikasi web statis (HTML + CSS + ES modules) tanpa langkah build. Progres belajar tersimpan di `localStorage` perangkatmu.

- **Coba langsung:** buka `index.html` lewat server statis apa pun, atau kunjungi halaman statis yang di-deploy dari repo ini.
- **Penjelasan cara kerja:** `how-it-works/`.
- **Kode sumber:** <https://github.com/f-wafa/recall> (open source).

## Fitur

- **Berkas** — seret atau pilih beberapa berkas sekaligus; format campur boleh. Setiap berkas dibaca terpisah di perangkat dan dibatasi 25 MB per berkas.
  - Spreadsheet (`.xlsx`, `.xls`): semua lembar dibaca, baris judul dan arti kolom ditebak otomatis, lalu bisa diubah di langkah Petakan.
  - Dokumen (`.docx`): heading, paragraf, dan butir menjadi blok teks yang bisa dipilih; satu paragraf menjadi satu butir.
  - Presentasi (`.pptx`): baris teks/butir per slide menjadi butir; judul slide terdeteksi menjadi topik.
  - PDF (`.pdf`): baris berawalan butir/nomor menjadi butir; PDF hasil pindai (tanpa lapisan teks) dijelaskan sebagai belum didukung di v0.1.
  - Berkas rusak, terkunci, atau terlalu besar gagal satu per satu tanpa menghentikan berkas lain.
- **Petakan** — pindah lembar, geser baris judul, ubah pemetaan kolom (nomor, materi, deskripsi, level, bentuk) dengan pratinjau langsung; untuk DOCX/PPTX/PDF pilih blok teks yang dijadikan butir dan tentukan topiknya.
- **Belajar** — butir dikelompokkan per materi; centang yang sudah paham, cari topik, saring berdasarkan level/bentuk/sumber, pantau progres, dan reset progres dengan konfirmasi inline.
- **Kuis** — kartu menampilkan topik materi dan metadata; deskripsi disembunyikan sebagai kunci jawaban. Buka jawaban setelah menjawab dengan kata-katamu sendiri, lalu pilih **Sudah paham** atau **Ulangi nanti**. Butir yang diulang kembali ke antrean sampai selesai; ringkasan sesi menampilkan berapa butir langsung paham dan berapa yang sempat diulang.
- **Ekspor & cetak** — unduh checklist Markdown, unduh JSON berisi seluruh set materi beserta status tiap butir, atau cetak lembar checklist A4 khusus tanpa antarmuka aplikasi.
- **Penyimpanan lokal** — progres tersimpan otomatis di `localStorage` berdasarkan hash FNV-1a dari pasangan nama:ukuran berkas, jadi memuat ulang halaman atau menutup tab tidak menghapus progres. Jika penyimpanan diblokir atau penuh, Recall tetap berjalan di tab tersebut dan menampilkan peringatan.
- **Tema terang/gelap** — mengikuti preferensi sistem jika belum memilih, lalu menghormati pilihan tersimpan; berlaku di halaman aplikasi dan `how-it-works/`.
- **Halaman Cara kerja** — `how-it-works/` menjelaskan empat tahap (Berkas → Petakan → Belajar → Kuis), ekspor/penyimpanan, batas, dan privasi. Dapat dibuka dari panah “cara kerja” di papan ilustrasi, tautan di bawah papan pada ponsel, atau tautan footer.
- **Tautan open source** — footer aplikasi dan halaman Cara kerja menautkan ke <https://github.com/f-wafa/recall>.

## Menjalankan

Tidak perlu build atau instalasi dependensi untuk memakai aplikasi. Karena memakai ES modules dan Web Worker PDF, buka lewat server HTTP (bukan `file://`).

```bash
# Opsi 1: server pengembangan dari package.json (butuh Node >= 20; memakai npx)
npm start
# buka http://127.0.0.1:4173/

# Opsi 2: server statis lain, misalnya
python -m http.server 4173
```

`npm start` hanya menjalankan `http-server` untuk berkas statis di folder ini; tidak ada bundler atau langkah kompilasi.

### Deploy ke GitHub Pages

Repo ini siap di-host sebagai situs statis di root domain atau di subpath proyek (`https://<user>.github.io/recall/`). Semua path aset dan tautan internal memakai path relatif:

- unggah/atur repo ke GitHub Pages dari branch utama;
- `index.html` menjadi beranda;
- `how-it-works/` menjadi halaman penjelasan (tautan memakai trailing slash, dan Pages mengarahkan `/how-it-works` ke `/how-it-works/`);
- tidak perlu konfigurasi build, environment variable, atau server fungsi.

## Format, batas, dan data

### Format yang didukung

| Format | Ekstensi | Cara membaca |
| --- | --- | --- |
| Spreadsheet | `.xlsx`, `.xls` | SheetJS CE; semua lembar, deteksi baris judul dan kolom |
| Dokumen | `.docx` | JSZip; paragraf, heading, dan butir sebagai blok |
| Presentasi | `.pptx` | JSZip; teks/butir per slide |
| PDF | `.pdf` | PDF.js; baris berbutir/nomor; PDF pindai tidak didukung |

Batas ukuran: **25 MB per berkas**. Jumlah berkas per set tidak dibatasi secara khusus, tetapi ingat bahwa `localStorage` biasanya hanya beberapa MB — jika penuh, aplikasi memberi peringatan dan tetap berjalan di tab tersebut.

### Model butir

Setiap butir materi memakai bentuk yang sama, baik dari spreadsheet maupun dokumen teks:

```js
{
  id: "…",
  materi: "…" | null,      // topik / kelompok belajar
  deskripsi: "…" | null,   // isi butir; menjadi kunci jawaban kuis
  level: "…" | null,       // mis. C2, C4
  bentuk: "…" | null,      // mis. Pilihan ganda, Uraian
  nomor: "…" | null,
  sumber: "…" | null,      // nama berkas asal
  status: "todo" | "done" | "repeat"
}
```

Kolom yang tidak ada atau kosong tetap `null`. Data dari berkas pengguna di-escape sebelum dirender; nama berkas, nama lembar, dan teks dokumen tidak pernah disisipkan sebagai HTML mentah.

## Privasi

- **Tidak ada unggahan.** Ekstraksi, normalisasi, penyimpanan, dan ekspor terjadi di peramban.
- **Tidak ada akun, backend, telemetri, atau pelacakan.** Aplikasi tidak memuat skrip font, ikon, atau analitik dari domain pihak ketiga.
- **Tidak ada permintaan eksternal saat dipakai.** Semua pustaka, font, dan ikon di-vendor di repo. Satu-satunya tautan keluar adalah tautan biasa ke repositori GitHub (membuka tab baru saat diklik) dan tidak memanggil jaringan saat halaman dimuat.
- **Data tetap di perangkat.** Progres tersimpan di `localStorage` peramban asal; menghapus data situs di peramban akan menghapusnya. Berkas asli tidak disimpan, hanya ringkasan/butir hasil ekstraksi yang diperlukan untuk memulihkan sesi.
- **Tanpa OCR atau AI.** Recall tidak mengirim materi ke model bahasa, tidak membuat soal baru, dan tidak merangkum dengan AI.

## Aksesibilitas

- Target WCAG 2.1 AA pada tema terang dan gelap untuk teks dan kontrol.
- Struktur semantik: header, navigasi tahap, `main`, footer, heading berurutan, dan landmark yang dilabeli.
- Semua kontrol dapat dioperasikan dengan keyboard dengan indikator fokus terlihat (`:focus-visible`, outline 3px) dan tautan “Lewati ke konten”.
- Skip link, urutan Tab yang wajar, checkbox native, select native, dan pengelolaan fokus saat berpindah tahap/kuis.
- Wilayah `aria-live` untuk toast/status; peringatan penyimpanan tidak hanya bergantung pada warna.
- Menghormati `prefers-reduced-motion` (animasi/transisi dipangkas) dan `prefers-color-scheme`.
- Target sentuh minimal 40px untuk kontrol utama (tombol hapus berkas di ponsel 44×44, ikon tanpa teks tetap punya nama aksesibel).

## Struktur proyek

```text
recall/
├─ index.html                # kerangka aplikasi (satu halaman, empat tahap)
├─ how-it-works/
│  └─ index.html             # halaman penjelasan cara kerja
├─ css/
│  ├─ app.css                # token desain, komponen, responsif, cetak
│  └─ how-it-works.css       # tata letak khusus halaman cara kerja
├─ js/
│  ├─ app.js                 # state, render, event, persistensi, tema
│  ├─ extract.js             # ekstraksi xlsx/xls/docx/pptx/pdf & galat per berkas
│  ├─ normalize.js           # fungsi murni: deteksi kolom, pemetaan, model butir, ekspor
│  ├─ store.js               # localStorage, hash set, snapshot, tema
│  ├─ export.js              # Markdown, JSON, lembar cetak
│  ├─ demo.js                # data contoh sintetis 20 butir / 3 berkas
│  └─ utils.js               # escape HTML, format angka/ukuran, dsb.
├─ tests/
│  ├─ normalize.test.js      # pengujian unit node:test
│  └─ utils.test.js
├─ assets/
│  ├─ logo.svg, favicon.svg, og.svg, og.png
│  └─ fonts/                 # font OFL + lisensi
├─ vendor/
│  ├─ xlsx/                  # SheetJS CE 0.20.3 (Apache-2.0)
│  ├─ jszip/                 # JSZip 3.10.2 (MIT atau GPLv3; dipakai dengan MIT)
│  └─ pdfjs/                 # PDF.js 6.5.438 (Apache-2.0)
├─ DESIGN.md                 # sistem desain hasil adaptasi + catatan implementasi
├─ PRODUCT.md                # ringkasan produk, batasan, prinsip
├─ package.json              # skrip test & start (tanpa dependensi runtime)
└─ prd.md                    # brief asli, sengaja di-ignore git
```

## Pengujian dan verifikasi

```bash
npm test
```

Menjalankan 21 pengujian unit `node --test` untuk fungsi murni di `js/normalize.js` dan `js/utils.js`: normalisasi teks/header, deteksi kolom Indonesia & Inggris, deteksi baris judul, pemetaan baris spreadsheet, kompilasi blok teks (batas 240 karakter, satu paragraf satu butir), pengelompokan materi, hitungan status, hash set, serta ekspor Markdown/JSON/nama berkas.

Selama pengembangan, alur browser juga diverifikasi dengan Playwright + Microsoft Edge headless terhadap server statis lokal:

| Suite | Cakupan | Hasil terakhir |
| --- | --- | --- |
| Fixture lima format | `.xlsx` 10, `.xls` 4, `.docx` 9, `.pptx` 7, `.pdf` 5 butir; reload mempertahankan hasil | 74/74 |
| Demo end-to-end | Berkas → Petakan → Belajar → Kuis → selesai → ekspor Markdown/JSON; reset & konfirmasi | 128/128 |
| Kasus tepi | Berkas >25 MB, PDF pindai, berkas rusak, nama/isi berbahaya (XSS), penyimpanan diblokir/penuh, banner & toast | 87/87 |
| Keyboard | Skip link, urutan Tab, select & checkbox dengan keyboard, fokus kuis, focus ring | 56/56 |
| Responsif | 390, 360, 768, 1024, 1280px; tidak ada overflow horizontal, target sentuh, font, tema gelap, banner | 54/54 |
| Tindak lanjut UI | Hero 100vh, panah “cara kerja”, halaman Cara kerja (terang/gelap, desktop/ponsel), footer GitHub, jarak tombol–hint, dropzone ringkas 1024px, kontras AA, reduced motion | 181/181 |

(Skrip E2E dan fixture sintetisnya dijalankan dari folder alat pengembangan di luar repo ini; repo tidak berisi `node_modules`.)

## Pustaka pihak ketiga & lisensi

Semua pustaka dan font disalin ke dalam repo agar aplikasi dapat berjalan offline:

| Komponen | Versi | Lisensi | Berkas |
| --- | --- | --- | --- |
| SheetJS Community Edition (`xlsx`) | 0.20.3 | Apache-2.0 | `vendor/xlsx/` |
| JSZip | 3.10.2 | MIT atau GPLv3 (dipakai dengan MIT) | `vendor/jszip/` |
| PDF.js (`pdfjs-dist`) | 6.5.438 | Apache-2.0 | `vendor/pdfjs/` |
| Inter | variabel | SIL OFL 1.1 | `assets/fonts/` |
| Inter Tight | variabel | SIL OFL 1.1 | `assets/fonts/` |
| Shantell Sans | variabel | SIL OFL 1.1 | `assets/fonts/` |
| Zilla Slab Italic | 400 italic | SIL OFL 1.1 | `assets/fonts/` |

Teks lisensi lengkap berada di samping masing-masing berkas (`LICENSE`, `LICENSE.markdown`, `*-LICENSE.txt`).

## Aset & provenance

- `assets/logo.svg`, `assets/favicon.svg`, dan `assets/og.svg` adalah vektor yang ditulis tangan untuk Recall.
- `assets/og.png` (1200×630) adalah hasil render `assets/og.svg` melalui Microsoft Edge headless dengan font Inter Tight, Inter, dan Shantell Sans yang di-host sendiri (28 Desember 2026), bukan hasil pembuatan gambar AI. Asal-usulnya disematkan sebagai metadata PNG (`tEXt`) dan dapat dibaca dengan `impeccable embed-prompt assets/og.png --read`.
- Ikon antarmuka adalah sprite SVG inline gaya garis yang digambar khusus untuk proyek ini; tidak ada ikon font dari CDN.

## Desain & atribusi

Sistem visual Recall diadaptasi dari analisis Todoist dalam brief pengguna dan didokumentasikan di [`DESIGN.md`](DESIGN.md); baris `analyzedBy`, `source`, dan `license` dipertahankan sesuai lisensi getdesign.md. Recall tidak berafiliasi dengan, tidak disponsori oleh, dan tidak memakai merek atau logo Todoist.

Prinsip produk, pengguna, dan batasan dirangkum di [`PRODUCT.md`](PRODUCT.md). Halaman `how-it-works/` memakai token, header, tema, dan footer yang sama.

## Batasan v0.1

- Antarmuka hanya tersedia dalam **bahasa Indonesia**. Belum ada lapisan i18n atau tombol EN/ID; menambahkannya membutuhkan ekstraksi seluruh string UI, lapisan terjemahan, persistensi pilihan bahasa, dukungan atribut `lang`, dan pembaruan pengujian.
- Tidak ada OCR untuk PDF pindai/gambar.
- Tidak ada akun, sinkronisasi awan, kolaborasi, atau backend.
- Tidak ada pembuatan soal AI, chatbot, atau ringkasan otomatis.
- Spreadsheet dengan struktur sangat tidak standar mungkin perlu pemetaan kolom manual di langkah Petakan.

## Kontribusi & lisensi

Kode aplikasi Recall bersifat open source di <https://github.com/f-wafa/recall> dengan lisensi MIT (`LICENSE`). Silakan buka issue atau pull request di sana. Pustaka dan font pihak ketiga tetap tunduk pada lisensi masing-masing seperti tercantum di atas.
