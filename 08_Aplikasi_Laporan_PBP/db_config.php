<?php
declare(strict_types=1);

/**
 * Konfigurasi Penyimpanan Permanen — Anti-Hapus saat Git/Hostinger Deploy
 * Di Hostinger Linux: otomatis menyimpan database JSON & salinan lampiran di /home/<user>/pbp_laporan_data
 * (di luar public_html & di luar repositori Git sehingga tidak pernah ter-reset oleh deploy).
 */

const APP_ROOT_DIR  = __DIR__;
const SEED_DIR      = __DIR__ . '/data';
const LOCAL_STOR    = __DIR__ . '/storage';
const UPLOAD_PHOTOS = __DIR__ . '/uploads/photos';
const UPLOAD_DOCS   = __DIR__ . '/uploads/docs';

function resolve_persistent_dir(): string {
    // 1. Hostinger / Linux shared hosting: simpan di /home/<user>/pbp_laporan_data (di luar Git & public_html)
    if (DIRECTORY_SEPARATOR === '/' && preg_match('#^(/home/[^/]+)/#', __DIR__, $m)) {
        $homeSafe = $m[1] . '/pbp_laporan_data';
        if (!is_dir($homeSafe)) {
            @mkdir($homeSafe, 0750, true);
        }
        if (is_dir($homeSafe) && is_writable($homeSafe)) {
            return $homeSafe;
        }
    }
    // 2. Fallback untuk lokal Windows / XAMPP: folder storage/ (terdaftar di .gitignore)
    if (!is_dir(LOCAL_STOR)) {
        @mkdir(LOCAL_STOR, 0755, true);
    }
    return LOCAL_STOR;
}

$__PERSIST_DIR = resolve_persistent_dir();
define('PERSISTENT_DIR', $__PERSIST_DIR);
define('PERSISTENT_OUTSIDE_GIT', PERSISTENT_DIR !== LOCAL_STOR);
define('SETTINGS_FILE', PERSISTENT_DIR . '/settings.json');
define('REPORTS_FILE', PERSISTENT_DIR . '/reports.json');
define('BACKUPS_DIR', PERSISTENT_DIR . '/backups');
define('PERSIST_UPLOAD_PHOTOS', PERSISTENT_DIR . '/uploads/photos');
define('PERSIST_UPLOAD_DOCS', PERSISTENT_DIR . '/uploads/docs');

foreach ([PERSISTENT_DIR, BACKUPS_DIR, PERSIST_UPLOAD_PHOTOS, PERSIST_UPLOAD_DOCS, UPLOAD_PHOTOS, UPLOAD_DOCS] as $d) {
    if (!is_dir($d)) {
        @mkdir($d, 0755, true);
    }
}

// Proteksi .htaccess jika memakai fallback local storage/
if (!PERSISTENT_OUTSIDE_GIT && !is_file(LOCAL_STOR . '/.htaccess')) {
    @file_put_contents(
        LOCAL_STOR . '/.htaccess',
        "Options -Indexes\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder allow,deny\nDeny from all\n</IfModule>\n"
    );
}

// Migrasi otomatis satu kali dari storage/ lama atau data/ seed HANYA jika file permanen belum ada
if (!is_file(SETTINGS_FILE)) {
    if (PERSISTENT_OUTSIDE_GIT && is_file(LOCAL_STOR . '/settings.json')) {
        @copy(LOCAL_STOR . '/settings.json', SETTINGS_FILE);
    } elseif (is_file(SEED_DIR . '/settings.json')) {
        @copy(SEED_DIR . '/settings.json', SETTINGS_FILE);
    }
}
if (!is_file(REPORTS_FILE)) {
    if (PERSISTENT_OUTSIDE_GIT && is_file(LOCAL_STOR . '/reports.json')) {
        @copy(LOCAL_STOR . '/reports.json', REPORTS_FILE);
    } elseif (is_file(SEED_DIR . '/reports.json')) {
        @copy(SEED_DIR . '/reports.json', REPORTS_FILE);
    }
}

function format_tanggal_id(string $iso): string {
    $iso = trim($iso);
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $iso, $m)) {
        return $iso;
    }
    $bulan = [
        '01' => 'Januari', '02' => 'Februari', '03' => 'Maret', '04' => 'April',
        '05' => 'Mei', '06' => 'Juni', '07' => 'Juli', '08' => 'Agustus',
        '09' => 'September', '10' => 'Oktober', '11' => 'November', '12' => 'Desember',
    ];
    $d = ltrim($m[3], '0') ?: '0';
    $b = $bulan[$m[2]] ?? $m[2];
    return "{$d} {$b} {$m[1]}";
}

function read_json_safe(string $path, $default) {
    if (!is_file($path)) {
        return $default;
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        return $default;
    }
    $raw = ltrim($raw, "\xEF\xBB\xBF");
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $default;
}

function write_json_atomic(string $path, $data, bool $keepBackup = false): bool {
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    // Simpan snapshot cadangan sebelum menimpa reports.json (maks 25 versi terakhir)
    if ($keepBackup && is_file($path) && is_dir(BACKUPS_DIR)) {
        $snap = BACKUPS_DIR . '/' . pathinfo($path, PATHINFO_FILENAME) . '_' . date('Ymd_His') . '.json';
        @copy($path, $snap);
        $snaps = glob(BACKUPS_DIR . '/' . pathinfo($path, PATHINFO_FILENAME) . '_*.json') ?: [];
        sort($snaps);
        while (count($snaps) > 25) {
            $oldest = array_shift($snaps);
            if ($oldest) {
                @unlink($oldest);
            }
        }
    }
    $tmp = $path . '.tmp.' . bin2hex(random_bytes(4));
    if (file_put_contents($tmp, $json . "\n", LOCK_EX) === false) {
        return false;
    }
    if (!@rename($tmp, $path)) {
        @copy($tmp, $path);
        @unlink($tmp);
    }
    return true;
}
