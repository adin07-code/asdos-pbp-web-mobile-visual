# Demo Platform Mobile — CampusTask (Flutter Material 3)

Proyek ini adalah contoh modul praktikum **Platform Mobile** untuk mata kuliah **Pemrograman Berbasis Platform** yang disusun oleh **Adin Nugraha (Asisten Dosen)**.

## Arsitektur Kode
- `lib/main.dart` — Entry point aplikasi dan konfigurasi Material 3 Theme.
- `lib/models/task_model.dart` — Model data JSON (`fromJson` & `toJson`).
- `lib/services/api_service.dart` — Klien REST API (`http`) yang terhubung ke backend `01_Program_Demo/web/server.js`.
- `lib/screens/home_screen.dart` — Halaman utama dengan `SegmentedButton` filter platform, `ListView.builder`, `ModalBottomSheet` tambah data, dan fallback mode offline.

## Cara Menjalankan
1. Pastikan server backend Web aktif (`node server.js` di folder `01_Program_Demo/web`).
2. Jika Flutter SDK terpasang:
   ```bash
   flutter create . --platforms=android,web
   flutter pub get
   flutter run -d chrome
   ```
3. **Alternatif Cepat Saat Google Meet (tanpa Emulator):**
   Buka `https://pbp.adinnugraha.site/` langsung di browser HP (atau mode responsif mobile browser) — antarmuka otomatis berubah ke tampilan mobile dengan *Bottom Navigation* yang terhubung live ke API yang sama!
