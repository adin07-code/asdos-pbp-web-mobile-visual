# Script Pemaparan Google Meet — Koordinasi Asisten Dosen PBP
**Mata Kuliah:** Pemrograman Berbasis Platform (Web, Mobile, dan Visual)  
**Institusi:** Universitas Muhammadiyah Cirebon (UMC) — Fakultas Teknik, S1 Teknik Informatika  
**Dosen Pengampu:** Dr. Sugiyanto, M.Kom. (`NIDN. 0404067905`)  
**Asisten Dosen:** Adin Nugraha (`NIM. 230511143` — Mahasiswa Semester 7)  
**Email / GitHub / Portofolio:** `adin.nugraha31@gmail.com` • [github.com/adin07-code](https://github.com/adin07-code) • [adinnugraha.site](https://adinnugraha.site/)  
**Estimasi Durasi:** 15–18 Menit (termasuk Live Demo 4–5 menit & Diskusi Sinkronisasi RPS)

---

## Cue Card Cepat (Ringkasan Lisan 30 Detik)
> *"Assalamu'alaikum Bapak/Ibu Dosen. Saya Adin Nugraha, semester 7. Untuk praktikum Pemrograman Berbasis Platform (Web, Mobile, dan Visual), saya sudah menyiapkan pendekatan **Single Domain, Multi-Platform** berupa **Mini SIA Akademik UMC** (`pbp.adinnugraha.site`) yang otomatis responsif mobile, dilengkapi proyek **Flutter** dan **Desktop Python Tkinter**, serta workspace operasional khusus Asdos **AsdosHub PBP v2** (`pbp.adinnugraha.site/asdos/`) berskala **3 angkatan × 15 kelas (571 mahasiswa)** dengan rubrik bobot fleksibel A–E, 5 grafik SVG, SWOT global, Export CSV, dan Cetak Laporan A4. Hari ini saya izin memaparkan rencana kerja sekaligus demo live-nya, lalu menyelaraskan dengan RPS Bapak/Ibu."*

---

## A. Checklist Persiapan Teknis (H-15 Menit Sebelum GMeet)

1. **Siapkan 2 Tab Browser Live (Sudah Online di Hostinger!):**
   - **Tab 1 — Portal SIA Utama:** `https://pbp.adinnugraha.site/` (Gerbang Login Mahasiswa NIM `24/25/26`, Dosen NIDN, dan Asdos — otomatis jadi tampilan mobile dengan *Bottom Navigation* saat dibuka di HP).
   - **Tab 2 — Workspace AsdosHub PBP v2:** `https://pbp.adinnugraha.site/asdos/` (Langsung masuk Dashboard Analitik Asdos: 4 KPI, 5 Grafik SVG, 15 Kelas, Rubrik Fleksibel A–E, Admin Master Full CRUD, SWOT, CSV & Cetak A4).
   - **Tab 3 *(Opsional)* — Portofolio:** `https://adinnugraha.site/` (Menunjukkan dokumentasi & integrasi proyek secara profesional).
2. **Catat Akun Uji Cepat (Standar SIA — Password Tanggal Lahir `DDMMYYYY`):**
   - **Dosen Pengampu (NIDN):** `0404067905` / `04061979` *(Dr. Sugiyanto, M.Kom.)*
   - **Asdos / Operator:** `asdos.adin` / `17082004` *(Adin Nugraha — NIM. 230511143)*
   - **Mahasiswa:** `230511143` / `17082004` *(Adin)* atau `2405111001` *(cek/reset password Tanggal Lahir di Admin Master AsdosHub)*
3. **Siapkan Aplikasi Desktop Visual (Opsional Demo Sinkron):**
   ```powershell
   cd "01_Program_Demo\visual_desktop"
   python app_visual.py
   ```
4. **Siapkan File Presentasi & Dokumen A4:**
   - Buka `03_Presentasi_PPT/Pemaparan_Asisten_Dosen_PBP_Adin_Nugraha.pptx` (12 Slide + Speaker Notes).
   - Siapkan `04_Proposal_dan_Laporan/Proposal_Rencana_Asistensi_PBP_Adin_Nugraha.docx` dan `Panduan_Tugas_Asisten_Dosen_PBP_Adin_Nugraha.pdf` untuk dikirim ke chat GMeet / WhatsApp dosen.

---

## B. Naskah Pemaparan Lengkap (Slide 1 – Slide 12)

### [Menit 00:00 – 01:30] Slide 1 — Pembukaan & Perkenalan
> *"Assalamu'alaikum warahmatullahi wabarakatuh / Selamat pagi/siang/sore Bapak **Dr. Sugiyanto, M.Kom.** Terima kasih atas waktu dan kepercayaan yang Bapak berikan kepada saya sebagai Asisten Dosen mata kuliah Pemrograman Berbasis Platform.*
>
> *Perkenalkan saya **Adin Nugraha** (`NIM. 230511143`), mahasiswa semester 7 S1 Teknik Informatika UMC. Pada rapat koordinasi ini, izin saya memaparkan rencana asistensi praktikum tiga platform—**Web, Mobile, dan Visual**—beserta demo langsung dua aplikasi yang sudah online: **Mini SIA Akademik UMC** dan **AsdosHub PBP v2**. Di akhir sesi, saya sangat mengharapkan masukan Bapak agar 100% selaras dengan RPS."*

### [Menit 01:30 – 03:00] Slide 2 — Visi & 4 Pilar Peran Asisten Dosen
> *"Sebagai asisten dosen, fokus dukungan saya mencakup empat pilar utama:*
> 1. *Menyiapkan modul praktikum dan **starter code** 3 platform agar mahasiswa tidak habis waktu di kendala instalasi.*
> 2. *Mendampingi live coding, **klinik kode** bagi mahasiswa yang tertinggal, serta audit commit GitHub.*
> 3. *Membantu penilaian secara objektif berbasis **rubrik bobot fleksibel** dan **skala mutu baku A–E**.*
> 4. *Menyajikan **laporan resmi A4**, rekap **Excel (CSV)**, dan analitik performa kelas berkala untuk Bapak/Ibu."*

### [Menit 03:00 – 04:30] Slide 3 — Pendekatan Single Domain, Multi-Platform (Mini SIA UMC)
> *"Agar mahasiswa benar-benar paham keterkaitan Web, Mobile, dan Visual, saya mengusulkan pendekatan **Single Domain, Multi-Platform** dengan studi kasus kampus nyata yang akrab dengan mereka, yaitu **Mini SIA Akademik & E-Class UMC**.*
> - ***Platform Web:** Portal Multi-Role responsif yang otomatis menampilkan Bottom Navigation saat dibuka di HP.*
> - ***Platform Mobile:** Struktur proyek **Flutter Material 3** (`models`, `services`, `screens`) yang mengonsumsi REST API yang sama.*
> - ***Platform Visual/Desktop:** Aplikasi **Python Tkinter** event-driven GUI yang sinkron cloud API sekaligus mendemonstrasikan pengolahan file lokal seperti Export CSV dan DOCX."*

### [Menit 04:30 – 06:00] Slide 4 — Pemisahan Tegas Portal SIA vs Workspace Asdos
> *"Secara arsitektur, saya memisahkan peran dua portal dengan tegas:*
> - ***Portal SIA Utama (`pbp.adinnugraha.site`)** khusus untuk gerbang login & aktivitas akademik **Mahasiswa, Dosen, dan Asdos**.*
> - ***Workspace AsdosHub PBP v2 (`pbp.adinnugraha.site/asdos/`)** khusus untuk operasional **Asisten Dosen / Operator**—tanpa halaman login Mahasiswa/Dosen—untuk mengelola 15 kelas, menilai rubrik, memantau grafik, SWOT, dan mencetak laporan A4.*
> *Keduanya berbagi satu database persisten sehingga akun yang dikelola di Admin Master AsdosHub langsung aktif untuk login di SIA Utama."*

### [Menit 06:00 – 07:00] Slide 5 — Skala 3 Angkatan × 15 Kelas & Standar Identitas SIA
> *"Untuk membuktikan kesiapan skala produksi, sistem sudah kami uji dengan **3 angkatan (2024, 2025, 2026)**, masing-masing **5 kelas**—total **15 kelas** berisi **571 mahasiswa** (34–44 mahasiswa/kelas) dan **6 dosen pengampu**.*
> *Identitas akun mengikuti standar SIA: **Mahasiswa** memakai **NIM ber-prefix angkatan (`24...`/`25...`/`26...`)**, **Dosen** memakai **NIDN 10 digit**, dan standar password menggunakan **Tanggal Lahir (`DDMMYYYY`)** dilengkapi tombol Show/Hide Password serta validasi angka real-time."*

### [Menit 07:00 – 08:15] Slide 6 — Roadmap Praktikum 14 Pertemuan
> *"Di proposal saya menyusun peta jalan 14 pertemuan dalam 4 fase: Pertemuan 1–5 fokus **Web & REST API**, Pertemuan 6–9 **Mobile Flutter**, Pertemuan 10–12 **Visual Desktop Python Tkinter**, dan Pertemuan 13–14 **Integrasi & Demo Proyek Akhir**. Seluruh urutan dan stack bahasa ini sepenuhnya fleksibel mengikuti RPS resmi Bapak/Ibu."*

### [Menit 08:15 – 10:15] Slide 7 — LIVE DEMO 1: Mini SIA Akademik UMC (`https://pbp.adinnugraha.site/`)
*(Share Screen browser — buka `https://pbp.adinnugraha.site/`)*
> 1. *"Ini halaman login **Mini SIA Akademik UMC** berlogo resmi UMC. Bisa langsung Bapak/Ibu buka juga di browser atau HP."*
> 2. *"Saya login sebagai **Dosen Pengampu (Dr. Sugiyanto, M.Kom.)** dengan NIDN `0404067905` dan password Tanggal Lahir `04061979`. Di portal Dosen ini ada validasi ACC final KRS, input/revisi nilai, dan ACC komplain."*
> 3. *"Lalu saya keluar dan login sebagai **Asdos (`asdos.adin` / `17082004`)** — tampilannya terpisah khusus verifikasi tahap-1 KRS, Dual-ACC komplain, dan tautan langsung ke AsdosHub."*
> 4. *(Kecilkan jendela browser atau buka dari HP)* *"Jika dibuka dari smartphone, web ini otomatis berubah menjadi tampilan mobile lengkap dengan **Bottom Navigation Bar** tanpa perlu halaman preview terpisah."*

### [Menit 10:15 – 12:15] Slide 8 — LIVE DEMO 2: AsdosHub PBP v2 (`https://pbp.adinnugraha.site/asdos/`)
*(Buka Tab 2: `https://pbp.adinnugraha.site/asdos/`)*
> 1. **Dashboard & 5 Grafik SVG:** *"Ini workspace khusus Asdos. Di atas ada 4 KPI utama (**571 Mahasiswa**, **15 Kelas**, **Rata-rata Nilai & IP**, **6 Dosen & 580 Akun**), diikuti grafik distribusi 15 kelas (legenda angkatan bisa diklik untuk filter), grafik sebaran nilai mutu **A–E**, donut komposisi akun/angkatan, dan grafik beban mengajar dosen berbasis NIDN."*
> 2. **Navigasi 3 Angkatan & 15 Kelas:** *"Di menu Kelas & Angkatan, kita bisa filter angkatan 2024/2025/2026 lalu klik **Masuk Kelas** untuk melihat detail mahasiswa dengan badge angkatan otomatis dari NIM."*
> 3. **Rubrik Fleksibel & Konversi A–E:** *"Di menu Penilaian & Rubrik, bobot default **40/25/20/15%** bisa diubah kapan saja dengan validasi wajib **100%**. Begitu disimpan, seluruh nilai akhir, mutu A–E, grafik, CSV, dan laporan A4 otomatis dihitung ulang."*
> 4. **Admin Master Full CRUD & SWOT:** *"Di Admin Master, seluruh 580 akun—termasuk akun demo maupun dosen—bisa diedit, dihapus permanen, dihapus massal, atau direset password-nya ke Tanggal Lahir SIA. Di menu Analisis SWOT tersedia matriks 2×2 lintas entitas beserta grafik radarnya."*
> 5. **Export CSV & Cetak A4:** *"Di pojok kanan atas, klik **Export Excel (CSV)** menghasilkan CSV UTF-8 BOM yang menjaga NIM/NIDN tetap utuh di Excel (tidak berubah jadi `2,40E+09`), dan klik **Cetak Laporan A4** membuka pratinjau A4 Portrait/Landscape lengkap dengan kop UMC, grafik, legenda A–E, dan blok tanda tangan."*

### [Menit 12:15 – 14:45] Slide 9 & 10 — Rubrik A–E, SWOT Global & Standar Pelaporan
> *"Untuk mencegah nilai desimal seperti `84.50` atau `69.75` jatuh ke celah kosong, konversi A–E menggunakan batas kontinu (`≥85` = A/4.00, `≥70` = B/3.00, `≥55` = C/2.00, `≥40` = D/1.00, `<40` = E/0.00). Dengan dukungan SWOT global serta output CSV & A4, laporan berkala ke Bapak/Ibu bisa langsung siap arsip."*

### [Menit 14:45 – 15:45] Slide 11 — SOP Operasional & Audit GitHub
> *"Secara mingguan, H-2 saya pastikan modul & starter code siap uji, Hari-H mendampingi kelas, H+2 merekap nilai & menjadwalkan klinik kode untuk mahasiswa dengan nilai di bawah 55, dan menjelang UTS/UAS menyerahkan laporan A4 lengkap."*

### [Menit 15:45 – 17:00] Slide 12 — Penutup & 5 Poin Sinkronisasi RPS
> *"Demikian pemaparan saya Bapak/Ibu. Izin saya kirimkan file Proposal A4, Panduan PDF, dan tautan demo live di kolom chat. Mohon arahan Bapak/Ibu terkait 5 poin berikut: (1) stack bahasa utama tiap platform, (2) persetujuan bobot rubrik 40/25/20/15%, (3) pembagian jadwal 15 kelas & klinik kode, (4) frekuensi pelaporan A4, dan (5) target proyek akhir mahasiswa. Terima kasih, wassalamu'alaikum warahmatullahi wabarakatuh."*

---

## C. Bank Jawaban Cepat (Q&A Dosen Pengampu)

1. **Jika Dosen memakai stack lain (misal PHP Laravel, Kotlin, atau C# WinForms):**
   > *"Siap Pak/Bu, tidak masalah sama sekali. Arsitektur REST API JSON dan rubrik penilaian di AsdosHub PBP bersifat netral terhadap bahasa, jadi starter code bisa langsung saya sesuaikan dalam 1–2 hari mengikuti RPS Bapak/Ibu."*
2. **Jika Dosen bertanya bagaimana mencegah plagiarisme di 15 kelas (~571 mahasiswa):**
   > *"Setiap mahasiswa wajib memakai repository GitHub masing-masing dengan commit bertahap per pertemuan, lalu saat demo akhir ada komponen penilaian 15% khusus dokumentasi, histori Git, dan tanya-jawab pemahaman kode."*
3. **Jika Dosen ingin mengubah komposisi bobot penilaian di tengah semester:**
   > *"Bapak/Ibu cukup mengarahkan persentase barunya—di AsdosHub PBP bobot 4 komponen dapat langsung diubah dengan validasi 100%, dan seluruh nilai 571 mahasiswa, grafik A–E, CSV, serta laporan A4 langsung terhitung ulang otomatis."*
4. **Jika Dosen bertanya keamanan penghapusan data di Admin Master:**
   > *"Setiap penghapusan tunggal maupun massal dilengkapi modal konfirmasi yang menampilkan Nama, NIM/NIDN, Role, serta peringatan khusus bila menyentuh akun aktif, dan tersedia tombol terpisah untuk Reset Data Demo bila diperlukan."*
