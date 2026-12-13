# Script Pemaparan Google Meet — Koordinasi Asisten Dosen
**Mata Kuliah:** Pemrograman Berbasis Platform (Web, Mobile, dan Visual)  
**Pembicara:** Adin Nugraha (Mahasiswa Semester 7 — Calon/Asisten Dosen)  
**Audiens:** Dosen Pengampu Mata Kuliah  
**Estimasi Durasi:** 15–20 Menit (termasuk Live Demo 4–5 menit & Tanya Jawab/Sinkronisasi RPS)

---

## A. Checklist Persiapan Teknis (H-15 Menit Sebelum GMeet)

1. **Buka Demo Web Live (Sudah Online di Hostinger!):**
   - Tab 1: `https://pbp.adinnugraha.site/` (Aplikasi Web CampusTask Live — bisa dibagikan ke chat GMeet agar dosen ikut mencoba!)
   - Tab 2: `https://pbp.adinnugraha.site/mobile-preview.html` (Simulasi Live Mobile Flutter)
   - *(Cadangan Offline)* Jika internet bermasalah, jalankan `node server.js` di folder `01_Program_Demo/web` lalu buka `http://localhost:3000`.
2. **Siapkan Aplikasi Desktop Visual:**
   - Buka terminal di `01_Program_Demo/visual_desktop`, jalankan:
     ```powershell
     python app_visual.py
     ```
   - Pastikan badge di kanan atas bertuliskan **`Mode: ONLINE CLOUD (pbp.adinnugraha.site)`** (berwarna hijau).
3. **Siapkan File Presentasi & Proposal:**
   - Buka `03_Presentasi_PPT/Pemaparan_Asisten_Dosen_PBP_Adin_Nugraha.pptx` dalam mode Slide Show / Window.
   - Siapkan `04_Proposal_dan_Laporan/Proposal_Rencana_Asistensi_PBP_Adin_Nugraha.docx` untuk dikirim ke kolom chat GMeet / WhatsApp dosen setelah pemaparan.
4. **Cek Kamera, Mikrofon, & Share Screen:**
   - Tutup notifikasi pop-up (aktifkan *Do Not Disturb* Windows).
   - Gunakan *Share Entire Screen* saat beralih dari PPT ke Browser dan Aplikasi Tkinter agar tidak putus-putus.

---

## B. Naskah Pemaparan Lengkap (Slide demi Slide)

### [Menit 00:00 – 01:30] Pembukaan & Perkenalan (Slide 1 – Cover)
> *"Assalamu'alaikum warahmatullahi wabarakatuh / Selamat pagi/siang/sore Bapak/Ibu [Nama Dosen]. Terima kasih banyak atas waktu dan kepercayaan yang Bapak/Ibu berikan kepada saya untuk bergabung sebagai Asisten Dosen pada mata kuliah Pemrograman Berbasis Platform.*
>
> *Perkenalkan kembali, saya **Adin Nugraha**, mahasiswa semester 7. Pada pertemuan koordinasi hari ini, izin saya memaparkan rencana kerja asistensi, rancangan alur praktikum untuk tiga platform utama—**Web, Mobile, dan Visual**—serta sebuah **demo aplikasi terintegrasi** yang sudah saya siapkan sebagai gambaran proyek praktikum mahasiswa. Nanti di akhir sesi saya sangat mengharapkan arahan dan penyesuaian dari Bapak/Ibu agar 100% selaras dengan RPS yang Bapak/Ibu terapkan."*

---

### [Menit 01:30 – 03:00] Visi Peran Asisten Dosen & Profil Singkat (Slide 2)
> *"Sebagai asisten dosen, saya melihat peran saya bukan hanya membantu operasional kelas, tetapi menjadi **jembatan teknis** antara teori yang Bapak/Ibu sampaikan di kelas dengan praktik langsung mahasiswa di laboratorium.*
>
> *Fokus dukungan saya mencakup empat hal utama: menyiapkan modul & starter code yang siap pakai, mendampingi live coding serta debugging mahasiswa, membantu koreksi tugas secara objektif menggunakan rubrik yang transparan, dan menyusun laporan perkembangan kelas secara berkala kepada Bapak/Ibu."*

---

### [Menit 03:00 – 05:00] Arsitektur Materi 3 Platform: Web, Mobile, Visual (Slide 3 – 4)
> *"Untuk mata kuliah Pemrograman Berbasis Platform, tantangan terbesar mahasiswa biasanya adalah merasa ketiga platform ini berdiri sendiri-sendiri. Karena itu, saya mengusulkan pendekatan **Single Domain, Multi-Platform**.*
>
> *Artinya, mahasiswa belajar satu studi kasus bisnis yang konsisten—misalnya aplikasi manajemen tugas kampus (**CampusTask**)—lalu mengimplementasikannya pada tiga paradigma:*
> 1. ***Platform Web** (HTML5, CSS3, JavaScript ES6, dan REST API Node.js) — fokus pada responsive layout, DOM, dan arsitektur client-server.*
> 2. ***Platform Mobile** (Flutter / Dart Material 3) — fokus pada widget tree, state management, navigasi mobile, dan konsumsi API.*
> 3. ***Platform Visual / Desktop** (Python Tkinter / C# WinForms) — fokus pada event-driven GUI desktop, validasi form, manajemen tabel, dan pengolahan file lokal seperti Export CSV.*
>
> *Tentu saja, pemilihan bahasa/framework ini bersifat fleksibel dan siap saya sesuaikan sepenuhnya jika Bapak/Ibu sudah menetapkan stack tertentu di RPS, misalnya PHP, Android Kotlin, atau C# WinForms."*

---

### [Menit 05:00 – 07:30] Roadmap Praktikum 14 Pertemuan & Metode Pendampingan (Slide 5 – 6)
> *"Berikut rancangan peta jalan 14 pertemuan yang saya susun di proposal:*
> - ***Pertemuan 1–5 (Fase Web):** Mulai dari setup environment, Git dasar, HTML/CSS responsif, JavaScript DOM, hingga membangun REST API sederhana.*
> - ***Pertemuan 6–9 (Fase Mobile):** Pengenalan Dart & Flutter, layout responsif mobile, state management, hingga konsumsi REST API dari fase Web.*
> - ***Pertemuan 10–12 (Fase Visual/Desktop):** Desain antarmuka desktop berbasis event, komponen tabel & form, hingga integrasi API dan ekspor laporan.*
> - ***Pertemuan 13–14 (Integrasi & Presentasi Proyek Akhir):** Pengujian lintas platform dan demo proyek akhir mahasiswa.*
>
> *Untuk metode pendampingan di luar jam kelas, saya menyiapkan skema **GitHub Classroom / Repository terstruktur**, sesi **konsultasi troubleshooting terjadwal**, serta **Starter Template** agar mahasiswa tidak habis waktunya hanya di error instalasi."*

---

### [Menit 07:30 – 12:00] LIVE DEMO PROGRAM LINTAS PLATFORM (Slide 7 – 8)
*(Pindah dari PPT ke Share Screen Desktop — tampilkan Browser + Aplikasi Tkinter berdampingan)*

> *"Izin Bapak/Ibu, berikut saya demokan purwarupa **CampusTask** yang sudah saya bangun agar Bapak/Ibu dapat melihat langsung gambaran integrasi ketiga platform.*
>
> **Langkah 1 — Platform Web Live (`https://pbp.adinnugraha.site`):**
> *Ini adalah antarmuka Web yang sudah saya deploy secara langsung di Hostinger dengan REST API aktif (`/api/tasks`) serta repositori kode terbuka di GitHub (`github.com/adin07-code/asdos-pbp-web-mobile-visual`). Bahkan Bapak/Ibu bisa ikut membuka tautan ini sekarang di browser Bapak/Ibu.*
>
> **Langkah 2 — Platform Visual / Desktop (Python Tkinter `app_visual.py`):**
> *Sekarang saya buka aplikasi Desktop berbasis Python Tkinter. Perhatikan indikator hijau di kanan atas: **`Mode: ONLINE (REST API)`**. Sekarang saya coba tambahkan satu tugas baru langsung dari aplikasi Desktop—misalnya judul: `'Demo Integrasi Rapat Koordinasi'` dengan platform `'Visual'`—lalu klik **Simpan**.*
> *(Klik Simpan di Tkinter, lalu kembali ke Browser Web dan klik tombol **Sinkronkan Data**)*
> *Nah, bisa kita lihat Bapak/Ibu, data yang baru saja diinput di aplikasi Desktop langsung muncul secara real-time di aplikasi Web! Aplikasi Desktop ini juga memiliki fitur **Export CSV** untuk menunjukkan keunggulan akses sistem file lokal pada platform Visual.*
>
> **Langkah 3 — Platform Mobile (Kode Flutter + Live Preview `mobile-preview.html`):**
> *Untuk sisi Mobile, saya sudah menyiapkan struktur proyek **Flutter Material 3** di folder `mobile_flutter` yang terpisah rapi antara `models`, `services`, dan `screens`. Agar cepat didemokan di Google Meet tanpa membebani emulator, saya juga menyiapkan tampilan **Mobile Preview** yang mengakses API yang sama. Jika saya ubah status salah satu tugas di layar Mobile ini, baik Web maupun Desktop langsung menerima pembaruan statusnya.*
>
> *Nilai pedagogisnya jelas: mahasiswa langsung paham mengapa konsep REST API dan format JSON menjadi tulang punggung pemrograman lintas platform."*

---

### [Menit 12:00 – 14:30] Sistem Evaluasi, Rubrik, & Pelaporan ke Dosen (Slide 9 – 10)
> *"Kembali ke slide, untuk menjaga objektivitas dan meringankan beban koreksi Bapak/Ibu, saya menyusun **Rubrik Penilaian Terstandar** dengan empat komponen utama:*
> 1. *Fungsionalitas & Kesesuaian Spesifikasi (40%)*
> 2. *Struktur Kode, Clean Code & Arsitektur Platform (25%)*
> 3. *UI/UX & Penanganan Error (20%)*
> 4. *Dokumentasi, Git Commit & Pemahaman saat Demo (15%)*
>
> *Selain itu, saya juga telah menyiapkan **Template Laporan Pelaksanaan Asistensi**—mulai dari rekap presensi praktikum, daftar kendala teknis mahasiswa yang paling sering muncul, hingga rekap nilai mingguan—sehingga Bapak/Ibu bisa memantau progres kelas kapan saja dengan rapi."*

---

### [Menit 14:30 – 16:00] Penutup & Pertanyaan Koordinasi ke Dosen (Slide 11 – 12)
> *"Demikian pemaparan rencana asistensi dan demo awal yang dapat saya sampaikan, Bapak/Ibu. Proposal lengkap, template laporan, serta seluruh kode program demo sudah saya rapikan dan siap saya kirimkan setelah rapat ini.*
>
> *Sebagai tindak lanjut koordinasi hari ini, izin saya menanyakan beberapa hal agar persiapan saya sebelum pertemuan pertama tepat sasaran:*
> 1. *Apakah tech stack (Web Node.js/JS, Mobile Flutter, Visual Python Tkinter/C#) sudah sesuai dengan RPS Bapak/Ibu, atau ada bahasa/framework spesifik yang ingin diprioritaskan?*
> 2. *Bagaimana mekanisme pembagian tugas antara sesi teori bersama Bapak/Ibu dan sesi praktikum/asistensi bersama saya?*
> 3. *Platform pengumpulan tugas apa yang biasa Bapak/Ibu gunakan (LMS Kampus, Google Classroom, atau GitHub)?*
> 4. *Apakah ada ketentuan khusus terkait bobot penilaian atau format laporan asistensi dari prodi?*
>
> *Terima kasih banyak atas perhatian dan arahannya, Bapak/Ibu. Waktu dan tempat saya kembalikan kepada Bapak/Ibu."*

---

## C. Bank Jawaban Antisipasi Pertanyaan Dosen (Q&A Cheat Sheet)

| Kemungkinan Pertanyaan Dosen | Rekomendasi Jawaban Profesional |
| :--- | :--- |
| **"Kalau mahasiswa belum semua kuat laptopnya untuk Android Studio/Flutter, gimana?"** | *"Sangat tepat Pak/Bu. Untuk antisipasi spesifikasi laptop mahasiswa, Flutter bisa dijalankan via target **Chrome (Web)** atau **Windows Desktop** tanpa Android Emulator yang berat, atau kita sediakan mode pengujian di perangkat fisik (USB Debugging). Alternatif lain, kita bisa fokus ke PWA/React Native Expo Go yang langsung scan QR di HP mahasiswa."* |
| **"Bagaimana cara mendeteksi mahasiswa yang hanya copy-paste dari teman atau AI?"** | *"Di rubrik penilaian saya memasukkan komponen **Pemahaman & Live Q&A / Modifikasi Kecil (15%)**. Saat pengumpulan tugas penting atau proyek akhir, mahasiswa diminta menjelaskan 1–2 bagian kodenya atau melakukan perubahan kecil secara langsung. Selain itu, riwayat commit Git membantu melihat proses pengerjaan bertahap."* |
| **"Bagaimana pembagian waktumu sebagai mahasiswa semester 7 (skripsi/KP)?"** | *"Saya sudah memetakan jadwal kuliah dan kegiatan semester 7 saya, Pak/Bu. Jadwal asistensi dan jam konsultasi mahasiswa akan saya blok khusus di kalender agar tidak bentrok, serta saya akan selalu berkoordinasi minimal H-2 sebelum setiap sesi praktikum."* |
| **"Untuk Platform Visual, bagaimana kalau prodi mintanya C# WinForms atau Java Swing, bukan Python?"** | *"Siap, tidak masalah sama sekali Pak/Bu. Konsep event-driven GUI, form validasi, DataGridView/Table, dan integrasi API pada dasarnya identik. Saya siap mengadaptasi modul dan contoh demo CampusTask ke C# WinForms atau Java dalam beberapa hari ke depan sesuai keputusan Bapak/Ibu."* |

---

## D. Tips Komunikasi Saat Google Meet
- **Jaga tempo bicara** (tenang, artikulasi jelas, jangan terlalu cepat saat live demo).
- **Catat semua masukan dosen secara langsung** (gunakan notepad/kertas di samping laptop) dan ulangi poin kesepakatan di akhir rapat (*"Baik Pak/Bu, izin saya rangkum kesepakatan hari ini..."*).
- **Follow-up cepat**: Maksimal 1–2 jam setelah GMeet selesai, kirimkan ringkasan notulensi + file Proposal `.docx` & Slide `.pptx` via email/WhatsApp dosen.

---

## E. Cue Card Jawaban Lisan 30 Detik (Siap Ucap Jika Ditanya Spontan)

### 1. Jika Dosen Bertanya: *"Menurut kamu, apa sih tugas utama asisten dosen di mata kuliah ini?"*
> *"Menurut saya Pak/Bu, tugas utama Asisten Dosen di mata kuliah Pemrograman Berbasis Platform adalah menjadi **jembatan teknis** antara teori yang Bapak/Ibu sampaikan di kelas dengan praktik coding mahasiswa di tiga platform—Web, Mobile, dan Visual.*
>
> *Secara praktis ada empat hal yang saya pegang: menyiapkan modul dan starter code sebelum kelas, mendampingi mahasiswa saat live coding dan debugging, membantu mengoreksi tugas secara objektif memakai rubrik yang Bapak/Ibu setujui, serta melaporkan progres dan kendala kelas secara berkala. Tentu semua tetap di bawah arahan Bapak/Ibu, termasuk keputusan akhir nilai dan RPS."*

### 2. Versi Super Singkat (15 Detik — Jika Suasana Cepat/Santai)
> *"Intinya saya membantu operasional teknis kelas Pak/Bu: menyiapkan bahan praktik Web-Mobile-Visual, bantu mahasiswa saat error/debugging, koreksi tugas pakai rubrik terstandar, dan rutin lapor perkembangan kelas ke Bapak/Ibu."*

### 3. Jika Dosen Bertanya: *"Apa persiapan awal yang sudah kamu lakukan?"*
> *"Sebagai bentuk kesiapan awal, saya sudah menyusun proposal rencana 14 pertemuan, membuat aplikasi demo lintas platform yang sudah live di `pbp.adinnugraha.site`, serta membuat aplikasi operasional asisten dosen (`pbp.adinnugraha.site/asdos/`) untuk presensi, kalkulator rubrik, dan laporan A4. Semuanya siap saya sesuaikan 100% dengan RPS Bapak/Ibu."*

