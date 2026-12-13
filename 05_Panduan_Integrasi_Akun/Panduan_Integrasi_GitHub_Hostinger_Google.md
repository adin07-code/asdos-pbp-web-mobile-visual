# Panduan Integrasi Akun (`adin.nugraha31@gmail.com`)
**Cakupan:** GitHub • Hostinger Shared Web Hosting (hPanel) • Google (Gmail / Google Drive)  
**Proyek:** Asisten Dosen — Pemrograman Berbasis Platform (Web, Mobile, dan Visual)

---

## 1. Hubungkan & Push ke GitHub (`adin.nugraha31@gmail.com`)

Repository Git lokal di folder ini **sudah diinisialisasi** pada branch `main` dengan identitas Git:
- `user.name`: `Adin Nugraha`
- `user.email`: `adin.nugraha31@gmail.com`
- `remote origin`: `https://github.com/adin07-code/asdos-pbp-web-mobile-visual.git`

### Langkah Push Pertama Kali ke GitHub:
1. Login ke [https://github.com/adin07-code](https://github.com/adin07-code) menggunakan akun **adin.nugraha31@gmail.com**.
2. Buka tautan cepat buat repository baru: [https://github.com/new?name=asdos-pbp-web-mobile-visual](https://github.com/new?name=asdos-pbp-web-mobile-visual)
   - **Repository name:** `asdos-pbp-web-mobile-visual`
   - **Visibility:** Public *(direkomendasikan agar dosen & mahasiswa mudah mengakses)* atau Private
   - **Jangan centang** *"Add a README file"* / *".gitignore"* (karena sudah ada di lokal).
   - Klik **Create repository**.
3. Karena remote `origin` sudah disambungkan otomatis ke `https://github.com/adin07-code/asdos-pbp-web-mobile-visual.git`, Anda tinggal menjalankan **1 perintah** ini di PowerShell pada folder proyek:
   ```powershell
   git push -u origin main
   ```
4. Saat jendela login **Git Credential Manager** muncul, klik **Sign in with your browser** menggunakan akun GitHub `adin.nugraha31@gmail.com`.

### Update Perubahan di Kemudian Hari:
```powershell
git add .
git commit -m "Update modul praktikum pertemuan terbaru"
git push
```

---

## 2. Deploy Live ke Hostinger Shared Web Hosting (hPanel)

Karena Anda menggunakan **Shared Web Hosting (PHP / HTML / JS)**, kami sudah menyiapkan paket khusus yang 100% kompatibel dengan Hostinger di folder **`deploy_hostinger/`** (berisi `api.php`, `.htaccess`, `index.html`, `mobile-preview.html`, `style.css`, `app.js`, dan `data/tasks.json`).

### Opsi A — Upload Cepat via File Manager hPanel (Paling Praktis, < 2 Menit)
1. Login ke **Hostinger hPanel** menggunakan akun **adin.nugraha31@gmail.com**.
2. Pilih domain Anda → buka **Files → File Manager** → masuk ke folder `public_html/`.
3. *(Opsional)* Buat subfolder khusus, misalnya `public_html/pbp/` agar tidak menimpa website utama Anda.
4. Upload seluruh isi folder **`deploy_hostinger/`** (termasuk file tersembunyi `.htaccess` dan folder `data/`) ke `public_html/pbp/`.
5. Pastikan versi PHP di **hPanel → Advanced → PHP Configuration** minimal **PHP 8.0 / 8.1 / 8.2**.
6. Buka di browser:
   - Aplikasi Web Live: `https://domain-anda.com/pbp/`
   - Simulasi Mobile Live: `https://domain-anda.com/pbp/mobile-preview.html`
   - Cek REST API Live: `https://domain-anda.com/pbp/api/health`

### Opsi B — Auto-Deploy Langsung dari GitHub ke Hostinger (hPanel → Git)
1. Pastikan proyek sudah di-push ke GitHub (Bagian 1 di atas).
2. Di **Hostinger hPanel → Advanced → Git**:
   - **Repository:** `https://github.com/adin07-code/asdos-pbp-web-mobile-visual.git`
   - **Branch:** `main`
   - **Install Path:** `pbp-repo` (atau folder subdomain khusus)
3. Klik **Create** lalu **Deploy**.
4. *(Jika memakai subdomain)* Arahkan **Document Root** subdomain (misal `pbp.domain-anda.com`) langsung ke folder `.../deploy_hostinger` agar `index.html` dan `.htaccess` langsung aktif!

### Bonus: Hubungkan Desktop Tkinter & Flutter ke Server Live Hostinger!
Begitu aplikasi Web sudah live di Hostinger, Anda bisa membuat aplikasi **Desktop Python Tkinter** dan **Mobile Flutter** langsung sinkron secara online (lintas internet, bukan hanya localhost):
- Di `01_Program_Demo/visual_desktop/app_visual.py` (baris 24), ubah:
  ```python
  API_URL = "https://domain-anda.com/pbp/api/tasks"
  ```
- Di `01_Program_Demo/mobile_flutter/lib/services/api_service.dart` (baris 10), ubah:
  ```dart
  return 'https://domain-anda.com/pbp/api/tasks';
  ```

---

## 3. Integrasi Akun Google (`adin.nugraha31@gmail.com`) — Gmail & Google Drive
- **Google Drive:** Upload folder `03_Presentasi_PPT/` dan `04_Proposal_dan_Laporan/` ke Google Drive `adin.nugraha31@gmail.com` sebagai backup cloud sekaligus tautan yang mudah dibagikan di chat Google Meet.
- **Gmail:** Kirim notulensi rapat + lampiran `Proposal_Rencana_Asistensi_PBP_Adin_Nugraha.docx` dan `Pemaparan_Asisten_Dosen_PBP_Adin_Nugraha.pptx` maksimal 1–2 jam setelah GMeet selesai.
- *(Opsional di Antigravity)* Jika suatu saat Anda ingin saya langsung meng-upload file ke Google Drive atau menyiapkan draft email di Gmail `adin.nugraha31@gmail.com`, cukup hubungkan plugin **Gmail** dan **Google Drive** melalui **Plugins Manager** terlebih dahulu.
