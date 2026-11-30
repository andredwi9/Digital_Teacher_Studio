# Digital Teacher Studio (V1.0)

Aplikasi produktivitas pendidikan berbasis web (**Local-First Progressive Web App**) untuk Guru Inti SD dan MI pada kegiatan pelatihan **Komdigi × INOVASI Kabupaten Lombok Barat**.

Dirancang agar dapat digunakan langsung pada laptop, smartphone, tablet, maupun Papan Interaktif Digital (PID) tanpa login, tanpa API key rahasia di frontend, dan tetap berfungsi secara luring (offline).

## Fitur Utama

1. **Dashboard & Manajemen Proyek (IndexedDB / Dexie.js)**
   - Buat, ubah, duplikasi, dan hapus proyek (dengan konfirmasi).
   - Simpan otomatis ke IndexedDB peramban, lanjutkan pekerjaan terakhir, dan pelacak progres 5 tahap.
   - Ekspor dan impor cadangan proyek dalam format JSON.
   - Menyertakan 1 proyek contoh yang diberi label jelas **Contoh Ilustratif**.

2. **Modul 01 — Learning Media Studio (LK 1)**
   - Formulir LK 1 lengkap: jenjang SD/MI, kelas 1–6, fokus Literasi/Numerasi/Karakter, tujuan pembelajaran, kesulitan belajar murid, jenis media, strategi kelas, alternatif luring, penyesuaian inklusif, serta kaitan **PELITA LOBAR** dan **BSAN**.
   - Generator prompt berbasis **R-T-C-F** dengan alur AI manual (*Generate Prompt -> Copy -> Buka ChatGPT/Gemini -> Paste -> Review -> Save*).
   - Editor media berbasis template, checklist uji sejawat, penyimpanan tautan media, dan ekspor TXT/DOC.

3. **Modul 02 — Interactive Classroom (PID)**
   - Papan Tulis Digital (pena, penghapus, warna, ketebalan, undo, redo, bersihkan, simpan PNG) mendukung mouse dan layar sentuh.
   - Simulasi perbandingan pecahan, aktivitas berhitung visual, pengenalan bangun datar, flashcard, permainan mencocokkan, menyusun kata, kuis dengan umpan balik, pengacak nomor absen, timer kelas, dan mode layar penuh (*fullscreen*).

4. **Modul 04 — Article Studio (LK 3 Bagian A)**
   - Editor kerangka LK 3 (Judul kerja, Masalah, Aksi, Hasil, Refleksi, Bahan pendukung) yang dapat ditulis mandiri tanpa harus berasal dari Modul 01.
   - Prompt generator artikel dengan larangan keras membuat data/kutipan rekaan.
   - Editor teks dengan penghitungan jumlah kata langsung untuk target **300–500 kata**, daftar verifikasi klaim & bukti, ekspor TXT/DOC/PDF, dan tombol **Kirim ke Carousel Studio**.

5. **Modul 05 — Carousel Studio (1080 × 1350 px)**
   - Editor 5–7 halaman dengan struktur bawaan: Judul, Masalah, Aksi 1, Aksi 2, Hasil, Refleksi, dan Penutup opsional.
   - 4 template desain, kustomisasi warna, pemilihan font/ukuran, unggah gambar, tata letak, duplikasi, dan pengurutan halaman.
   - Ekspor nyata ke **PNG** (1080×1350), **PDF** (semua halaman), dan **ZIP** (seluruh gambar PNG).

6. **Modul 06 — Publishing Assistant**
   - Persiapan paket artikel dan carousel, pratinjau halaman website guru, panduan publikasi manual Google Sites, pengelolaan tautan karya, checklist keamanan, rekap self-report siap salin/ekspor, dan persiapan bahan pengimbasan.
   - Validasi format URL tidak pernah mengklaim bahwa halaman sudah terbit; konfirmasi publikasi dan pengiriman self-report tetap dilakukan secara manual oleh guru.

7. **Child Protection Guard**
   - Pemindai otomatis sebagai pemberi peringatan awal terhadap potensi data pribadi murid (nomor telepon, email, NISN/NIK, nama lengkap), informasi sensitif, izin foto/video, klaim persentase, dan teks placeholder AI.
   - Memerlukan daftar periksa 6 aspek dan konfirmasi nama guru secara manusiawi sebelum konten dinyatakan siap publikasi.

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Pengujian unit logika inti:

```bash
npx --yes tsx --test src/utils/*.test.ts
```

Build produksi:

```bash
npm run build
```

## Deployment ke GitHub Pages

Repositori ini telah dilengkapi berkas workflow `.github/workflows/deploy.yml`.

1. Unggah proyek ke repositori GitHub pada cabang `main`.
2. Buka **Settings -> Pages** di repositori GitHub, lalu pilih **Source: GitHub Actions**.
3. Workflow akan otomatis menjalankan `npm run build` dengan `VITE_BASE_PATH=/<nama-repositori>/` dan menayangkan aplikasi ke GitHub Pages.
