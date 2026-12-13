# AsdosHub PBP — Aplikasi Operasional Asisten Dosen
**Mata Kuliah:** Pemrograman Berbasis Platform (Web, Mobile, dan Visual)  
**Penyusun:** Adin Nugraha (Semester 7 — `adin.nugraha31@gmail.com`)

Aplikasi ini dibangun khusus untuk menunjang seluruh tugas harian Asisten Dosen selama 1 semester penuh:
- **Dashboard Kelas:** Total mahasiswa, rata-rata kehadiran, rata-rata nilai per platform, deteksi mahasiswa perlu bimbingan (`< 70`), dan progres 14 pertemuan.
- **Mahasiswa & Presensi:** CRUD mahasiswa + absensi pertemuan 1–14 (`Hadir / Izin / Sakit / Alpha`).
- **Kalkulator Rubrik Otomatis:** Sesuai rubrik proposal (**40% Fungsionalitas, 25% Struktur Kode, 20% UI/UX & Error, 15% Dokumentasi/Git/Demo**) dan konversi Grade `A`–`E`.
- **Berita Acara & Log Kendala Praktikum:** Mencatat materi, hambatan teknis kelas, dan tindak lanjut asisten.
- **Generator Laporan Resmi A4 & Export Excel (CSV):**
  - Versi Web: 1-klik Cetak / Simpan PDF ukuran **A4** + Export CSV.
  - Versi Desktop Python: 1-klik **Generate Laporan Word `.docx` ukuran A4 resmi** + Export CSV.

## Cara Menjalankan
1. **Akses Live Online (Hostinger):**
   https://pbp.adinnugraha.site/asdos/
2. **Jalankan Versi Web Lokal:**
   ```powershell
   cd "06_Aplikasi_Asisten_Dosen\asdos_web"
   node server_asdos.js
   ```
   Buka `http://localhost:3001`.
3. **Jalankan Versi Desktop Python (+ Generator Word A4):**
   ```powershell
   cd "06_Aplikasi_Asisten_Dosen\asdos_desktop"
   python asdos_hub.py
   ```
