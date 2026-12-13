# Paket Persiapan Asisten Dosen — Pemrograman Berbasis Platform (Web, Mobile & Visual)
**Penyusun:** Adin Nugraha (Mahasiswa Semester 7 — `adin.nugraha31@gmail.com` • [github.com/adin07-code](https://github.com/adin07-code))  
**Live Demo SIA Web & Mobile Responsif (Hostinger):** https://pbp.adinnugraha.site  
**Aplikasi Asisten Dosen (AsdosHub PBP):** https://pbp.adinnugraha.site/asdos/  
**Repository GitHub:** https://github.com/adin07-code/asdos-pbp-web-mobile-visual  
**Keperluan:** Rapat Koordinasi / Pemaparan Rencana Kerja Bersama Dosen Pengampu via Google Meet

---

## Struktur Folder

1. **`01_Program_Demo/`** — Program demo terintegrasi (**CampusTask**) pada 3 platform (mode lokal):
   - `web/server.js` & `web/public/` — Aplikasi **Web** responsif (Node.js REST API zero-dependency + HTML5/CSS3/ES6 JS) yang otomatis menyesuaikan menjadi tampilan mobile (bottom navigation) saat dibuka di HP.
   - `mobile_flutter/` — Proyek **Mobile** Flutter Material 3 (`models`, `services`, `screens`) siap dijalankan dengan `flutter run`.
   - `visual_desktop/app_visual.py` — Aplikasi **Desktop Visual** Python Tkinter (GUI modern, sinkron langsung dengan REST API Web, fallback JSON lokal, dan Export CSV).
   - `shared_data/tasks.json` — Penyimpanan data awal bersama.
2. **`deploy_hostinger/`** — Paket siap deploy ke **Hostinger Shared Web Hosting (hPanel — PHP + HTML/CSS/JS + `.htaccess`)** dengan endpoint REST API yang identik (`/api/tasks`).
3. **`02_Script_GMeet/`** — Naskah pemaparan menit-per-menit, panduan live demo, checklist teknis H-15 menit, dan bank jawaban Q&A dosen.
4. **`03_Presentasi_PPT/`** — Slide presentasi PowerPoint profesional (`Pemaparan_Asisten_Dosen_PBP_Adin_Nugraha.pptx`, 12 slide widescreen 16:9 + *speaker notes*).
5. **`04_Proposal_dan_Laporan/`** — Dokumen Word siap kirim:
   - `Proposal_Rencana_Asistensi_PBP_Adin_Nugraha.docx` (Proposal Rencana Kerja, RPS Praktikum 14 Pertemuan, Rubrik, SOP).
   - `Template_Laporan_Asistensi_PBP_Adin_Nugraha.docx` (Template Laporan Berkala & Akhir Semester untuk Dosen Pengampu).
6. **`05_Panduan_Integrasi_Akun/`** — Panduan lengkap menghubungkan repository ke **GitHub (`adin.nugraha31@gmail.com`)**, deploy ke **Hostinger hPanel**, dan sinkronisasi **Google Drive / Gmail**.

---

## Cara Cepat Menjalankan Demo Saat Google Meet

### 1. Jalankan Server Web & REST API (Lokal)
```powershell
cd "01_Program_Demo\web"
node server.js
```
Buka di browser (atau buka lewat HP untuk tampilan mobile otomatis):
- Aplikasi SIA Web & Mobile Responsif: `http://localhost:3000`

### 2. Jalankan Aplikasi Desktop Visual (Tkinter)
Buka terminal baru:
```powershell
cd "01_Program_Demo\visual_desktop"
python app_visual.py
```
> **Tips Live Demo:** Tambahkan data baru di aplikasi **Desktop Tkinter**, lalu klik tombol **Sinkronkan Data** di **Web** atau **Mobile Preview** — data akan langsung muncul secara real-time di semua platform!
