<?php
declare(strict_types=1);

/**
 * API Backend — Portal E-Laporan Praktikum PBP (Khusus Adin Nugraha)
 * Universitas Muhammadiyah Cirebon — Prodi S1 Teknik Informatika
 * Dosen Pengampu : Dr. Sugiyanto, M.Kom. (NIDN. 0404067905)
 * Operator       : Adin Nugraha (NIM. 230511143)
 */

date_default_timezone_set('Asia/Jakarta');

// Session cookie aman untuk autentikasi PIN Asisten Dosen (berlaku 30 hari)
$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('PBP_ASDOS_SID');
session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 30,
    'path'     => '/',
    'secure'   => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

require_once __DIR__ . '/db_config.php';

const DEFAULT_OPERATOR_PIN = '230511';

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;   // 8 MB per foto
const MAX_DOC_BYTES   = 25 * 1024 * 1024;  // 25 MB per dokumen PDF/ZIP

function respond(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_file(string $path, $default) {
    return read_json_safe($path, $default);
}

function write_json_file(string $path, $data): bool {
    return write_json_atomic($path, $data, $path === REPORTS_FILE);
}

function get_json_input(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return $_POST ?: [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : ($_POST ?: []);
}

function normalize_wa_number(string $raw): string {
    $digits = preg_replace('/\D+/', '', trim($raw));
    if ($digits === '') {
        return '';
    }
    if (str_starts_with($digits, '0')) {
        return '62' . substr($digits, 1);
    }
    if (str_starts_with($digits, '8')) {
        return '62' . $digits;
    }
    return $digits;
}

function get_default_settings(): array {
    return [
        'dosen_nama'         => 'Dr. Sugiyanto, M.Kom.',
        'dosen_nidn'         => '0404067905',
        'dosen_sinta'        => '6862771',
        'dosen_wa'           => '',
        'asdos_nama'         => 'Adin Nugraha',
        'asdos_nim'          => '230511143',
        'wa_mode'            => 'hybrid',
        'auto_open_wa'       => true,
        'fonnte_token'       => '',
        'custom_webhook_url' => '',
        'public_base_url'    => 'https://pbp.adinnugraha.site',
        'updated_at'         => date('Y-m-d H:i:s'),
    ];
}

function get_settings(): array {
    return array_merge(get_default_settings(), read_json_file(SETTINGS_FILE, []));
}

function get_schedule_presets(): array {
    return [
        ['kelas' => 'TI24C', 'hari' => 'Senin',  'jam' => '07.30 – 10.00',  'ruangan' => 'Mahdor D 405', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
        ['kelas' => 'TI24D', 'hari' => 'Senin',  'jam' => '10.00 – 12.30',  'ruangan' => 'Mahdor D 406', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
        ['kelas' => 'TI24B', 'hari' => 'Senin',  'jam' => '13.00 – 15.30',  'ruangan' => 'Mahdor D 404', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
        ['kelas' => 'TI24E', 'hari' => 'Kamis',  'jam' => '07.30 – 10.00',  'ruangan' => 'Mahdor D 405', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
        ['kelas' => 'TI24A', 'hari' => 'Kamis',  'jam' => '10.00 – 12.30',  'ruangan' => 'Mahdor D 405', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
        ['kelas' => 'TI24F', 'hari' => 'Kamis',  'jam' => '13.00 – 15.30',  'ruangan' => 'Mahdor D 406', 'note' => 'Normal (2,5 Jam)', 'warn' => false],
    ];
}

function get_other_courses(): array {
    return [
        ['hari' => 'Selasa', 'jam' => '10.00 – 11.40', 'mk' => 'Advanced Mobile Programming',  'kelas' => 'TI-24A',        'ruangan' => 'Mahdor D 406'],
        ['hari' => 'Rabu',   'jam' => '10.00 – 12.30', 'mk' => 'Data Science',                 'kelas' => '24K1A & 24K1B', 'ruangan' => 'Mahdor D 403'],
        ['hari' => 'Jumat',  'jam' => '13.00 – 18.00', 'mk' => 'Proyek PL / Capstone Project', 'kelas' => 'TI23A',         'ruangan' => 'Mahdor C 303'],
    ];
}

function detect_base_url(array $settings): string {
    $configured = rtrim(trim((string)($settings['public_base_url'] ?? '')), '/');
    if ($configured !== '' && preg_match('#^https?://#i', $configured)) {
        // Jika sedang diakses di localhost, pakai host lokal agar link preview langsung bisa diklik saat uji lokal
        $host = $_SERVER['HTTP_HOST'] ?? '';
        if (str_contains($host, '127.0.0.1') || str_contains($host, 'localhost')) {
            $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
            $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
            return $scheme . '://' . $host . $dir;
        }
        return $configured;
    }
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'pbp.adinnugraha.site';
    $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    return $scheme . '://' . $host . $dir;
}

function dir_size_bytes(string $dir): int {
    if (!is_dir($dir)) {
        return 0;
    }
    $total = 0;
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
    );
    foreach ($it as $file) {
        if ($file->isFile()) {
            $total += (int)$file->getSize();
        }
    }
    return $total;
}

function format_bytes_human(int $bytes): string {
    if ($bytes >= 1073741824) {
        return number_format($bytes / 1073741824, 2) . ' GB';
    }
    if ($bytes >= 1048576) {
        return number_format($bytes / 1048576, 2) . ' MB';
    }
    if ($bytes >= 1024) {
        return number_format($bytes / 1024, 1) . ' KB';
    }
    return $bytes . ' B';
}

function get_storage_metrics(): array {
    $photosBytes  = dir_size_bytes(UPLOAD_PHOTOS);
    $docsBytes    = dir_size_bytes(UPLOAD_DOCS);
    $dbBytes      = (is_file(REPORTS_FILE) ? (int)filesize(REPORTS_FILE) : 0)
                  + (is_file(SETTINGS_FILE) ? (int)filesize(SETTINGS_FILE) : 0)
                  + dir_size_bytes(BACKUPS_DIR);
    $appTotal     = $photosBytes + $docsBytes + $dbBytes;

    $freeRaw  = function_exists('disk_free_space')  ? @disk_free_space(PERSISTENT_DIR)  : false;
    $totalRaw = function_exists('disk_total_space') ? @disk_total_space(PERSISTENT_DIR) : false;
    $hasDisk  = is_numeric($freeRaw) && is_numeric($totalRaw) && $totalRaw > 0;
    $usedRaw  = $hasDisk ? max(0, (float)$totalRaw - (float)$freeRaw) : 0;
    $usedPct  = $hasDisk ? round(($usedRaw / (float)$totalRaw) * 100, 1) : 0;

    return [
        'photos_bytes'    => $photosBytes,
        'photos_human'    => format_bytes_human($photosBytes),
        'docs_bytes'      => $docsBytes,
        'docs_human'      => format_bytes_human($docsBytes),
        'db_bytes'        => $dbBytes,
        'db_human'        => format_bytes_human($dbBytes),
        'app_total_bytes' => $appTotal,
        'app_total_human' => format_bytes_human($appTotal),
        'disk_available'   => $hasDisk,
        'disk_total_bytes' => $hasDisk ? (int)$totalRaw : 0,
        'disk_free_human'  => $hasDisk ? format_bytes_human((int)$freeRaw) : 'N/A',
        'disk_used_human' => $hasDisk ? format_bytes_human((int)$usedRaw) : 'N/A',
        'disk_total_human'=> $hasDisk ? format_bytes_human((int)$totalRaw) : 'N/A',
        'disk_used_pct'   => $usedPct,
        'outside_git'     => PERSISTENT_OUTSIDE_GIT,
    ];
}

function build_wa_message(array $rep, array $settings): string {
    $base = detect_base_url($settings);
    $dosenNama = $rep['dosen_nama'] ?? ($settings['dosen_nama'] ?? 'Dr. Sugiyanto, M.Kom.');
    $asdosNama = $rep['asdos_nama'] ?? ($settings['asdos_nama'] ?? 'Adin Nugraha');
    $asdosNim  = $rep['asdos_nim']  ?? ($settings['asdos_nim']  ?? '230511143');

    $lines = [];
    $lines[] = "Assalamu'alaikum Wr. Wb.";
    $lines[] = "Yth. Bapak *{$dosenNama}*,";
    $lines[] = "";
    $lines[] = "Berikut kami sampaikan *Laporan Pelaksanaan Praktikum PBP (UMC)*:";
    $lines[] = "━━━━━━━━━━━━━━━━━━━━";
    $lines[] = "• *Kode* : `{$rep['id']}`";
    $lines[] = "• *Judul* : {$rep['judul']}";
    $lines[] = "• *Pertemuan* : {$rep['pertemuan']} ({$rep['platform']})";
    $lines[] = "• *Kelas* : *{$rep['kelas']}*";
    $tglId     = format_tanggal_id((string)($rep['tanggal'] ?? ''));
    $lines[] = "• *Hari / Tgl* : {$rep['hari']}, {$tglId}";
    $lines[] = "• *Jam* : {$rep['jam']} WIB";
    $lines[] = "• *Ruangan* : {$rep['ruangan']}";
    $lines[] = "• *Kehadiran* : {$rep['hadir']} / {$rep['total_mhs']} mahasiswa";
    $lines[] = "• *Status* : *{$rep['status']}*";
    $lines[] = "━━━━━━━━━━━━━━━━━━━━";
    $lines[] = "";
    $lines[] = "*Deskripsi & Keterangan:*";
    $lines[] = trim((string)($rep['deskripsi'] ?? '-'));

    $kendala = trim((string)($rep['kendala'] ?? ''));
    if ($kendala !== '') {
        $lines[] = "";
        $lines[] = "*Kendala & Solusi di Lab:*";
        $lines[] = $kendala;
    }

    $repoUrl = trim((string)($rep['repo_url'] ?? ''));
    if ($repoUrl !== '') {
        $lines[] = "";
        $lines[] = "*Link GitHub / Referensi:*";
        $lines[] = $repoUrl;
    }

    $photos = is_array($rep['photos'] ?? null) ? $rep['photos'] : [];
    $docs   = is_array($rep['docs'] ?? null)   ? $rep['docs']   : [];

    if (count($photos) > 0) {
        $lines[] = "";
        $lines[] = "*Foto Dokumentasi (" . count($photos) . " file):*";
        foreach ($photos as $idx => $p) {
            $num = $idx + 1;
            $url = $base . '/' . ltrim((string)$p['path'], '/');
            $lines[] = "{$num}. {$p['original_name']} — {$url}";
        }
    }

    if (count($docs) > 0) {
        $lines[] = "";
        $lines[] = "*Dokumen Lampiran PDF/ZIP (" . count($docs) . " file):*";
        foreach ($docs as $idx => $d) {
            $num = $idx + 1;
            $url = $base . '/' . ltrim((string)$d['path'], '/');
            $sz  = $d['size_human'] ?? '';
            $lines[] = "{$num}. {$d['original_name']} ({$sz}) — {$url}";
        }
    }

    if (!empty($rep['share_key'])) {
        $viewUrl = $base . '/view.php?id=' . rawurlencode((string)$rep['id']) . '&k=' . rawurlencode((string)$rep['share_key']);
        $lines[] = "";
        $lines[] = "*Lihat & Cetak Laporan Resmi (A4):*";
        $lines[] = $viewUrl;
    }

    $lines[] = "";
    $lines[] = "Hormat saya,";
    $lines[] = "*{$asdosNama}* (NIM. {$asdosNim})";
    $lines[] = "_Asisten Dosen PBP — S1 Teknik Informatika UMC_";

    return implode("\n", $lines);
}

function build_wa_url(string $phone, string $message): string {
    $norm = normalize_wa_number($phone);
    $encoded = rawurlencode($message);
    if ($norm !== '') {
        return "https://wa.me/{$norm}?text={$encoded}";
    }
    return "https://wa.me/?text={$encoded}";
}

function dispatch_wa_notification(array $rep, array $settings): array {
    $message = build_wa_message($rep, $settings);
    $phone   = normalize_wa_number((string)($settings['dosen_wa'] ?? ''));
    $waUrl   = build_wa_url($phone, $message);
    $mode    = (string)($settings['wa_mode'] ?? 'hybrid');
    $token   = trim((string)($settings['fonnte_token'] ?? ''));
    $webhook = trim((string)($settings['custom_webhook_url'] ?? ''));

    $result = [
        'wa_status'  => 'ready_manual',
        'wa_log'     => $phone === ''
            ? 'Nomor WA Bapak Sugiyanto belum diatur (siap kirim lewat WhatsApp atau isi nomor di Pengaturan).'
            : 'Pesan WA resmi siap dikirim ke Dr. Sugiyanto, M.Kom. (+' . $phone . ').',
        'wa_url'     => $waUrl,
        'wa_message' => $message,
        'sent_auto'  => false,
    ];

    $shouldTryAuto = ($mode === 'hybrid' || $mode === 'fonnte') && $phone !== '' && ($token !== '' || $webhook !== '');
    if (!$shouldTryAuto) {
        return $result;
    }

    // 1. Coba Fonnte API jika token diisi
    if ($token !== '') {
        $postFields = [
            'target'      => $phone,
            'message'     => $message,
            'countryCode' => '62',
        ];
        $respBody = '';
        $httpCode = 0;
        $errMsg   = '';

        if (function_exists('curl_init')) {
            $ch = curl_init('https://api.fonnte.com/send');
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $postFields,
                CURLOPT_HTTPHEADER     => ['Authorization: ' . $token],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 12,
                CURLOPT_SSL_VERIFYPEER => true,
            ]);
            $respBody = (string)curl_exec($ch);
            $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $errMsg   = curl_error($ch);
            curl_close($ch);
        } else {
            $ctx = stream_context_create([
                'http' => [
                    'method'  => 'POST',
                    'header'  => "Authorization: {$token}\r\nContent-Type: application/x-www-form-urlencoded\r\n",
                    'content' => http_build_query($postFields),
                    'timeout' => 12,
                ],
            ]);
            $respBody = (string)@file_get_contents('https://api.fonnte.com/send', false, $ctx);
            $httpCode = $respBody !== '' ? 200 : 0;
        }

        $decoded = json_decode($respBody, true);
        if ($httpCode >= 200 && $httpCode < 300 && is_array($decoded) && !empty($decoded['status'])) {
            $result['wa_status'] = 'sent_auto';
            $result['wa_log']    = 'Terkirim otomatis via Fonnte ke +' . $phone . ' pada ' . date('d/m/Y H:i') . ' WIB.';
            $result['sent_auto'] = true;
            return $result;
        }
        $reason = is_array($decoded) ? ($decoded['reason'] ?? $decoded['detail'] ?? 'Respons tidak valid') : ($errMsg ?: 'HTTP ' . $httpCode);
        $result['wa_status'] = 'failed_auto';
        $result['wa_log']    = 'Auto-kirim Fonnte gagal (' . $reason . ') — gunakan tombol WhatsApp instan sebagai cadangan.';
        return $result;
    }

    // 2. Coba Custom Webhook URL (misal n8n / Make / Wablas / WA Bot pribadi)
    if ($webhook !== '' && preg_match('#^https?://#i', $webhook)) {
        $payloadJson = json_encode([
            'target'   => $phone,
            'message'  => $message,
            'report'   => $rep,
            'sent_at'  => date('c'),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if (function_exists('curl_init')) {
            $ch = curl_init($webhook);
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $payloadJson,
                CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 12,
            ]);
            $respBody = (string)curl_exec($ch);
            $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $errMsg   = curl_error($ch);
            curl_close($ch);
            if ($httpCode >= 200 && $httpCode < 300) {
                $result['wa_status'] = 'sent_auto';
                $result['wa_log']    = 'Terkirim otomatis via Webhook WA pada ' . date('d/m/Y H:i') . ' WIB.';
                $result['sent_auto'] = true;
            } else {
                $result['wa_status'] = 'failed_auto';
                $result['wa_log']    = 'Webhook WA gagal (' . ($errMsg ?: 'HTTP ' . $httpCode) . ') — gunakan tombol WhatsApp instan.';
            }
        }
    }

    return $result;
}

function normalize_files_array(?array $filePost): array {
    if (!$filePost || !isset($filePost['name'])) {
        return [];
    }
    $out = [];
    if (is_array($filePost['name'])) {
        $count = count($filePost['name']);
        for ($i = 0; $i < $count; $i++) {
            if (($filePost['error'][$i] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
                continue;
            }
            $out[] = [
                'name'     => (string)$filePost['name'][$i],
                'type'     => (string)($filePost['type'][$i] ?? ''),
                'tmp_name' => (string)$filePost['tmp_name'][$i],
                'error'    => (int)$filePost['error'][$i],
                'size'     => (int)$filePost['size'][$i],
            ];
        }
    } else {
        if (($filePost['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $out[] = [
                'name'     => (string)$filePost['name'],
                'type'     => (string)($filePost['type'] ?? ''),
                'tmp_name' => (string)$filePost['tmp_name'],
                'error'    => (int)$filePost['error'],
                'size'     => (int)$filePost['size'],
            ];
        }
    }
    return $out;
}

function sanitize_filename_base(string $name): string {
    $base = pathinfo($name, PATHINFO_FILENAME);
    $clean = preg_replace('/[^A-Za-z0-9._-]+/', '_', $base);
    $clean = trim((string)$clean, '._-');
    if ($clean === '') {
        $clean = 'file';
    }
    return substr($clean, 0, 60);
}

function process_uploads(string $fieldName, string $kind): array {
    $files = normalize_files_array($_FILES[$fieldName] ?? null);
    if (empty($files)) {
        return [[], []];
    }

    $allowedPhotoExt = ['jpg', 'jpeg', 'png', 'webp'];
    $allowedDocExt   = ['pdf', 'zip', 'rar', 'docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt'];
    $allowedPhotoMime = ['image/jpeg', 'image/png', 'image/webp'];

    $saved  = [];
    $errors = [];
    $finfo  = function_exists('finfo_open') ? finfo_open(FILEINFO_MIME_TYPE) : null;

    foreach ($files as $f) {
        if ($f['error'] !== UPLOAD_ERR_OK) {
            $errors[] = "Gagal unggah '{$f['name']}' (kode error {$f['error']}).";
            continue;
        }
        $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
        $maxBytes = $kind === 'photo' ? MAX_PHOTO_BYTES : MAX_DOC_BYTES;
        if ($f['size'] <= 0 || $f['size'] > $maxBytes) {
            $limitMb = intval($maxBytes / 1048576);
            $errors[] = "File '{$f['name']}' melebihi batas ukuran ({$limitMb} MB) atau kosong.";
            continue;
        }

        if ($kind === 'photo') {
            if (!in_array($ext, $allowedPhotoExt, true)) {
                $errors[] = "Foto '{$f['name']}' ditolak (hanya JPG, PNG, WEBP).";
                continue;
            }
            if ($finfo) {
                $mime = (string)finfo_file($finfo, $f['tmp_name']);
                if (!in_array($mime, $allowedPhotoMime, true)) {
                    $errors[] = "File '{$f['name']}' bukan gambar valid ({$mime}).";
                    continue;
                }
            }
            $targetDir = UPLOAD_PHOTOS;
            $relPrefix = 'uploads/photos/';
        } else {
            if (!in_array($ext, $allowedDocExt, true)) {
                $errors[] = "Dokumen '{$f['name']}' ditolak (hanya PDF, ZIP, RAR, DOCX, XLSX, PPTX).";
                continue;
            }
            $targetDir = UPLOAD_DOCS;
            $relPrefix = 'uploads/docs/';
        }

        $token    = date('Ymd_His') . '_' . bin2hex(random_bytes(4));
        $safeBase = sanitize_filename_base($f['name']);
        $stored   = "{$token}_{$safeBase}.{$ext}";
        $destPath = $targetDir . '/' . $stored;

        if (!move_uploaded_file($f['tmp_name'], $destPath)) {
            if (!@rename($f['tmp_name'], $destPath)) {
                $errors[] = "Tidak dapat menyimpan '{$f['name']}' ke server.";
                continue;
            }
        }

        // Gandakan otomatis ke direktori permanen di luar Git agar link lampiran tidak pernah mati saat deploy
        $persistDir = $kind === 'photo' ? PERSIST_UPLOAD_PHOTOS : PERSIST_UPLOAD_DOCS;
        if (is_dir($persistDir)) {
            @copy($destPath, $persistDir . '/' . $stored);
        }

        $saved[] = [
            'id'            => bin2hex(random_bytes(5)),
            'original_name' => $f['name'],
            'stored_name'   => $stored,
            'path'          => $relPrefix . $stored,
            'ext'           => $ext,
            'size'          => $f['size'],
            'size_human'    => format_bytes_human($f['size']),
            'uploaded_at'   => date('Y-m-d H:i:s'),
        ];
    }

    if ($finfo) {
        finfo_close($finfo);
    }
    return [$saved, $errors];
}

$action = trim((string)($_GET['action'] ?? $_POST['action'] ?? ''));

function is_authenticated(): bool {
    return !empty($_SESSION['pbp_auth']) && $_SESSION['pbp_auth'] === true;
}

function get_pin_hash(array $settings): string {
    $stored = trim((string)($settings['operator_pin_hash'] ?? ''));
    if ($stored !== '') {
        return $stored;
    }
    return password_hash(DEFAULT_OPERATOR_PIN, PASSWORD_DEFAULT);
}

function verify_operator_pin(string $pin, array $settings): bool {
    $stored = trim((string)($settings['operator_pin_hash'] ?? ''));
    if ($stored !== '') {
        return password_verify($pin, $stored);
    }
    return hash_equals(DEFAULT_OPERATOR_PIN, $pin);
}

function build_demo_payload(): array {
    $demoSettings = [
        'dosen_nama'          => 'Dr. Sugiyanto, M.Kom.',
        'dosen_nidn'          => '0404067905',
        'dosen_wa'            => '6281200000000',
        'asdos_nama'          => 'Adin Nugraha',
        'asdos_nim'           => '230511143',
        'wa_mode'             => 'hybrid',
        'auto_open_wa'        => false,
        'has_fonnte_token'    => false,
        'fonnte_token_masked' => '',
        'fonnte_token'        => '',
        'custom_webhook_url'  => '',
        'public_base_url'     => 'https://pbp.adinnugraha.site',
    ];
    $demoReports = [
        [
            'id'         => 'DEMO-P11-TI24A',
            'share_key'  => 'demo',
            'judul'      => 'Praktikum P11 — REST API & Async State Management (Contoh Demo)',
            'pertemuan'  => 'Pertemuan 11',
            'tanggal'    => date('Y-m-d'),
            'hari'       => 'Kamis',
            'kelas'      => 'TI24A',
            'jam'        => '10.00 – 12.30',
            'ruangan'    => 'Mahdor D 405',
            'platform'   => 'Multi-Platform',
            'hadir'      => 36,
            'total_mhs'  => 38,
            'status'     => 'Terlaksana',
            'deskripsi'  => 'Data contoh mode demo portofolio. Mahasiswa mempraktikkan integrasi REST API, validasi form, dan ekspor laporan terstruktur tanpa menyentuh data produksi asli.',
            'kendala'    => 'Tidak ada kendala berarti; jaringan lab berjalan stabil.',
            'repo_url'   => 'https://github.com/adin07-code/asdos-pbp-web-mobile-visual',
            'asdos_nama' => 'Adin Nugraha',
            'asdos_nim'  => '230511143',
            'dosen_nama' => 'Dr. Sugiyanto, M.Kom.',
            'dosen_nidn' => '0404067905',
            'photos'     => [],
            'docs'       => [],
            'wa_status'  => 'sent_auto',
            'wa_log'     => 'Mode Demo Sandbox — Simulasi pengiriman WA aktif',
            'created_at' => date('Y-m-d H:i:s'),
            'updated_at' => date('Y-m-d H:i:s'),
            'view_url'   => '',
            'wa_url'     => '',
        ],
        [
            'id'         => 'DEMO-P10-TI24C',
            'share_key'  => 'demo',
            'judul'      => 'Praktikum P10 — Event-Driven JavaFX 21 & C# WPF (.NET 8) (Contoh Demo)',
            'pertemuan'  => 'Pertemuan 10',
            'tanggal'    => date('Y-m-d', strtotime('-3 days')),
            'hari'       => 'Senin',
            'kelas'      => 'TI24C',
            'jam'        => '07.30 – 10.00',
            'ruangan'    => 'Mahdor D 405',
            'platform'   => 'Visual / Desktop',
            'hadir'      => 34,
            'total_mhs'  => 36,
            'status'     => 'Terlaksana',
            'deskripsi'  => 'Data contoh mode demo portofolio. Praktikum pembuatan aplikasi kalkulator dan formulir desktop berbasis JavaFX 21 serta komparasi arsitektur MVVM pada C# WPF.',
            'kendala'    => 'Beberapa komputer lab perlu penyesuaian PATH JDK 21 dan berhasil diselesaikan di awal sesi.',
            'repo_url'   => 'https://github.com/adin07-code/asdos-pbp-web-mobile-visual',
            'asdos_nama' => 'Adin Nugraha',
            'asdos_nim'  => '230511143',
            'dosen_nama' => 'Dr. Sugiyanto, M.Kom.',
            'dosen_nidn' => '0404067905',
            'photos'     => [],
            'docs'       => [],
            'wa_status'  => 'ready_manual',
            'wa_log'     => 'Mode Demo Sandbox',
            'created_at' => date('Y-m-d H:i:s', strtotime('-3 days')),
            'updated_at' => date('Y-m-d H:i:s', strtotime('-3 days')),
            'view_url'   => '',
            'wa_url'     => '',
        ],
    ];
    foreach ($demoReports as &$dr) {
        $dr['wa_message'] = build_wa_message($dr, $demoSettings);
    }
    unset($dr);

    return [
        'ok'               => true,
        'demo'             => true,
        'authenticated'    => is_authenticated(),
        'reports'          => $demoReports,
        'settings'         => $demoSettings,
        'schedule_presets' => get_schedule_presets(),
        'other_courses'    => get_other_courses(),
        'stats'            => [
            'total_reports'   => count($demoReports),
            'total_photos'    => 0,
            'total_docs'      => 0,
            'wa_sent_auto'    => 1,
            'wa_configured'   => true,
            'persistent_safe' => true,
            'storage'         => [
                'photos_human'     => '0 B (Demo)',
                'docs_human'       => '0 B (Demo)',
                'app_total_human'  => 'Sandbox',
                'app_total_bytes'  => 0,
                'disk_available'   => false,
                'disk_free_human'  => 'Mode Demo',
                'disk_total_human' => 'Mode Demo',
                'disk_used_pct'    => 1,
                'outside_git'      => true,
            ],
        ],
    ];
}

// =========================================================================
// AUTH & PUBLIC DEMO ROUTES
// =========================================================================
if ($action === 'auth_status') {
    respond(['ok' => true, 'authenticated' => is_authenticated()]);
}

if ($action === 'demo') {
    respond(build_demo_payload());
}

if ($action === 'login') {
    $lockUntil = (int)($_SESSION['pbp_lock_until'] ?? 0);
    if ($lockUntil > time()) {
        $wait = $lockUntil - time();
        respond(['ok' => false, 'error' => "Terlalu banyak percobaan salah. Coba lagi dalam {$wait} detik."], 429);
    }
    $in = get_json_input();
    $pin = trim((string)($in['pin'] ?? ''));
    $settings = get_settings();
    if ($pin === '' || !verify_operator_pin($pin, $settings)) {
        $fails = (int)($_SESSION['pbp_fails'] ?? 0) + 1;
        $_SESSION['pbp_fails'] = $fails;
        if ($fails >= 5) {
            $_SESSION['pbp_lock_until'] = time() + 60;
            $_SESSION['pbp_fails'] = 0;
            respond(['ok' => false, 'error' => 'PIN salah 5x. Akses dikunci sementara selama 60 detik.'], 429);
        }
        $sisa = 5 - $fails;
        respond(['ok' => false, 'error' => "PIN tidak valid (sisa percobaan: {$sisa})."], 401);
    }
    $_SESSION['pbp_auth'] = true;
    $_SESSION['pbp_fails'] = 0;
    unset($_SESSION['pbp_lock_until']);
    session_regenerate_id(true);
    respond(['ok' => true, 'authenticated' => true]);
}

if ($action === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
    respond(['ok' => true, 'authenticated' => false]);
}

// Semua rute data & aksi produksi wajib terautentikasi PIN Asisten Dosen
if (!is_authenticated()) {
    respond([
        'ok'            => false,
        'auth_required' => true,
        'error'         => 'Autentikasi PIN Asisten Dosen diperlukan untuk mengakses data produksi.',
    ], 401);
}

// =========================================================================
// PROTECTED PRODUCTION ROUTES (TERPROTEKSI PIN ASISTEN DOSEN)
// =========================================================================
if ($action === 'list') {
    $reports  = read_json_file(REPORTS_FILE, []);
    $settings = get_settings();

    // Sort terbaru di atas
    usort($reports, static fn($a, $b) => strcmp((string)($b['created_at'] ?? ''), (string)($a['created_at'] ?? '')));

    $totalPhotos = 0;
    $totalDocs   = 0;
    $waSentCount = 0;
    foreach ($reports as &$r) {
        if (empty($r['share_key'])) {
            $r['share_key'] = bin2hex(random_bytes(10));
        }
        $totalPhotos += count($r['photos'] ?? []);
        $totalDocs   += count($r['docs'] ?? []);
        if (($r['wa_status'] ?? '') === 'sent_auto') {
            $waSentCount++;
        }
        $r['wa_message'] = build_wa_message($r, $settings);
        $r['wa_url']     = build_wa_url((string)($settings['dosen_wa'] ?? ''), $r['wa_message']);
        $r['view_url']   = detect_base_url($settings) . '/view.php?id=' . rawurlencode((string)$r['id']) . '&k=' . rawurlencode((string)$r['share_key']);
    }
    unset($r);

    // Jangan kirim token penuh ke frontend secara terbuka, cukup status + masked hint
    $safeSettings = $settings;
    $rawToken = trim((string)($settings['fonnte_token'] ?? ''));
    $safeSettings['has_fonnte_token'] = $rawToken !== '';
    $safeSettings['fonnte_token_masked'] = $rawToken !== ''
        ? substr($rawToken, 0, 4) . str_repeat('•', max(4, strlen($rawToken) - 6)) . substr($rawToken, -2)
        : '';
    $safeSettings['fonnte_token'] = '';

    respond([
        'ok'               => true,
        'reports'          => $reports,
        'settings'         => $safeSettings,
        'schedule_presets' => get_schedule_presets(),
        'other_courses'    => get_other_courses(),
        'stats'            => [
            'total_reports'   => count($reports),
            'total_photos'    => $totalPhotos,
            'total_docs'      => $totalDocs,
            'wa_sent_auto'    => $waSentCount,
            'wa_configured'   => normalize_wa_number((string)($settings['dosen_wa'] ?? '')) !== '',
            'persistent_safe' => PERSISTENT_OUTSIDE_GIT,
            'storage'         => get_storage_metrics(),
        ],
    ]);
}

if ($action === 'create') {
    $settings = get_settings();

    $judul     = trim((string)($_POST['judul'] ?? ''));
    $pertemuan = trim((string)($_POST['pertemuan'] ?? 'Pertemuan 9'));
    $tanggal   = trim((string)($_POST['tanggal'] ?? date('Y-m-d')));
    $hari      = trim((string)($_POST['hari'] ?? 'Senin'));
    $kelas     = strtoupper(trim((string)($_POST['kelas'] ?? '')));
    $jam       = trim((string)($_POST['jam'] ?? ''));
    $ruangan   = trim((string)($_POST['ruangan'] ?? ''));
    $platform  = trim((string)($_POST['platform'] ?? 'Visual / Desktop'));
    $hadir     = max(0, intval($_POST['hadir'] ?? 0));
    $totalMhs  = max($hadir, intval($_POST['total_mhs'] ?? 0));
    $status    = trim((string)($_POST['status'] ?? 'Terlaksana'));
    $deskripsi = trim((string)($_POST['deskripsi'] ?? ''));
    $kendala   = trim((string)($_POST['kendala'] ?? ''));
    $repoUrl   = trim((string)($_POST['repo_url'] ?? ''));
    $sendWaNow = (string)($_POST['send_wa'] ?? '1') === '1';

    if ($judul === '' || $kelas === '' || $jam === '' || $ruangan === '' || $deskripsi === '') {
        respond(['ok' => false, 'error' => 'Judul, Kelas, Jam, Ruangan, dan Keterangan/Deskripsi wajib diisi.'], 400);
    }

    [$photos, $photoErrs] = process_uploads('photos', 'photo');
    [$docs,   $docErrs]   = process_uploads('docs',   'doc');
    $uploadWarnings = array_merge($photoErrs, $docErrs);

    $pTag = preg_replace('/[^A-Za-z0-9]/', '', str_replace('Pertemuan ', 'P', $pertemuan));
    $kTag = preg_replace('/[^A-Za-z0-9]/', '', $kelas);
    $id   = 'LAP-' . date('Ymd-His') . '-' . ($pTag ?: 'PBP') . '-' . ($kTag ?: 'KLS');
    $now  = date('Y-m-d H:i:s');

    $record = [
        'id'         => $id,
        'share_key'  => bin2hex(random_bytes(10)),
        'judul'      => $judul,
        'pertemuan'  => $pertemuan,
        'tanggal'    => $tanggal,
        'hari'       => $hari,
        'kelas'      => $kelas,
        'jam'        => $jam,
        'ruangan'    => $ruangan,
        'platform'   => $platform,
        'hadir'      => $hadir,
        'total_mhs'  => $totalMhs,
        'status'     => $status,
        'deskripsi'  => $deskripsi,
        'kendala'    => $kendala,
        'repo_url'   => $repoUrl,
        'asdos_nama' => $settings['asdos_nama'],
        'asdos_nim'  => $settings['asdos_nim'],
        'dosen_nama' => $settings['dosen_nama'],
        'dosen_nidn' => $settings['dosen_nidn'],
        'photos'     => $photos,
        'docs'       => $docs,
        'wa_status'  => 'ready_manual',
        'wa_log'     => '',
        'created_at' => $now,
        'updated_at' => $now,
    ];

    $waResult = $sendWaNow
        ? dispatch_wa_notification($record, $settings)
        : [
            'wa_status'  => 'ready_manual',
            'wa_log'     => 'Disimpan tanpa kirim WA otomatis (dapat dikirim kapan saja).',
            'wa_url'     => build_wa_url((string)($settings['dosen_wa'] ?? ''), build_wa_message($record, $settings)),
            'wa_message' => build_wa_message($record, $settings),
            'sent_auto'  => false,
        ];

    $record['wa_status'] = $waResult['wa_status'];
    $record['wa_log']    = $waResult['wa_log'];

    $reports = read_json_file(REPORTS_FILE, []);
    array_unshift($reports, $record);
    if (!write_json_file(REPORTS_FILE, $reports)) {
        respond(['ok' => false, 'error' => 'Gagal menyimpan data laporan ke server.'], 500);
    }

    $record['wa_url']     = $waResult['wa_url'];
    $record['wa_message'] = $waResult['wa_message'];
    $record['view_url']   = detect_base_url($settings) . '/view.php?id=' . rawurlencode($id) . '&k=' . rawurlencode($record['share_key']);

    respond([
        'ok'              => true,
        'report'          => $record,
        'wa'              => $waResult,
        'upload_warnings' => $uploadWarnings,
    ]);
}

if ($action === 'update') {
    $id = trim((string)($_POST['id'] ?? ''));
    if ($id === '') {
        respond(['ok' => false, 'error' => 'ID laporan tidak ditemukan.'], 400);
    }

    $reports  = read_json_file(REPORTS_FILE, []);
    $settings = get_settings();
    $foundIdx = -1;
    foreach ($reports as $idx => $r) {
        if (($r['id'] ?? '') === $id) {
            $foundIdx = $idx;
            break;
        }
    }
    if ($foundIdx < 0) {
        respond(['ok' => false, 'error' => 'Laporan tidak ditemukan.'], 404);
    }

    $rec = $reports[$foundIdx];
    foreach (['judul', 'pertemuan', 'tanggal', 'hari', 'kelas', 'jam', 'ruangan', 'platform', 'status', 'deskripsi', 'kendala', 'repo_url'] as $field) {
        if (isset($_POST[$field])) {
            $val = trim((string)$_POST[$field]);
            $rec[$field] = $field === 'kelas' ? strtoupper($val) : $val;
        }
    }
    if (isset($_POST['hadir'])) {
        $rec['hadir'] = max(0, intval($_POST['hadir']));
    }
    if (isset($_POST['total_mhs'])) {
        $rec['total_mhs'] = max(intval($rec['hadir'] ?? 0), intval($_POST['total_mhs']));
    }

    // Hapus lampiran terpilih jika ada
    $removeIds = json_decode((string)($_POST['remove_file_ids'] ?? '[]'), true);
    if (is_array($removeIds) && count($removeIds) > 0) {
        foreach (['photos', 'docs'] as $bucket) {
            $kept = [];
            foreach (($rec[$bucket] ?? []) as $item) {
                if (in_array($item['id'] ?? '', $removeIds, true)) {
                    $abs = __DIR__ . '/' . ltrim((string)($item['path'] ?? ''), '/');
                    if (is_file($abs)) {
                        @unlink($abs);
                    }
                    $pDir = $bucket === 'photos' ? PERSIST_UPLOAD_PHOTOS : PERSIST_UPLOAD_DOCS;
                    $pAbs = $pDir . '/' . basename((string)($item['stored_name'] ?? $item['path'] ?? ''));
                    if (is_file($pAbs)) {
                        @unlink($pAbs);
                    }
                } else {
                    $kept[] = $item;
                }
            }
            $rec[$bucket] = $kept;
        }
    }

    [$newPhotos, $photoErrs] = process_uploads('photos', 'photo');
    [$newDocs,   $docErrs]   = process_uploads('docs',   'doc');
    $rec['photos'] = array_merge($rec['photos'] ?? [], $newPhotos);
    $rec['docs']   = array_merge($rec['docs']   ?? [], $newDocs);
    $rec['updated_at'] = date('Y-m-d H:i:s');

    $reports[$foundIdx] = $rec;
    write_json_file(REPORTS_FILE, $reports);

    $rec['wa_message'] = build_wa_message($rec, $settings);
    $rec['wa_url']     = build_wa_url((string)($settings['dosen_wa'] ?? ''), $rec['wa_message']);
    $rec['view_url']   = detect_base_url($settings) . '/view.php?id=' . rawurlencode($id) . '&k=' . rawurlencode((string)($rec['share_key'] ?? ''));

    respond([
        'ok'              => true,
        'report'          => $rec,
        'upload_warnings' => array_merge($photoErrs, $docErrs),
    ]);
}

if ($action === 'delete') {
    $in = get_json_input();
    $id = trim((string)($in['id'] ?? ''));
    if ($id === '') {
        respond(['ok' => false, 'error' => 'ID laporan wajib diisi.'], 400);
    }

    $reports = read_json_file(REPORTS_FILE, []);
    $kept    = [];
    $deleted = null;
    foreach ($reports as $r) {
        if (($r['id'] ?? '') === $id) {
            $deleted = $r;
            continue;
        }
        $kept[] = $r;
    }
    if ($deleted === null) {
        respond(['ok' => false, 'error' => 'Laporan tidak ditemukan.'], 404);
    }

    // Bersihkan file fisik dari server & salinan permanen
    foreach (['photos', 'docs'] as $bucket) {
        foreach (($deleted[$bucket] ?? []) as $item) {
            $abs = __DIR__ . '/' . ltrim((string)($item['path'] ?? ''), '/');
            if (is_file($abs)) {
                @unlink($abs);
            }
            $pDir = $bucket === 'photos' ? PERSIST_UPLOAD_PHOTOS : PERSIST_UPLOAD_DOCS;
            $pAbs = $pDir . '/' . basename((string)($item['stored_name'] ?? $item['path'] ?? ''));
            if (is_file($pAbs)) {
                @unlink($pAbs);
            }
        }
    }

    write_json_file(REPORTS_FILE, $kept);
    respond(['ok' => true, 'deleted_id' => $id]);
}

if ($action === 'resend_wa') {
    $in = get_json_input();
    $id = trim((string)($in['id'] ?? ''));
    $reports  = read_json_file(REPORTS_FILE, []);
    $settings = get_settings();

    foreach ($reports as $idx => $r) {
        if (($r['id'] ?? '') === $id) {
            $wa = dispatch_wa_notification($r, $settings);
            $reports[$idx]['wa_status']  = $wa['wa_status'];
            $reports[$idx]['wa_log']     = $wa['wa_log'];
            $reports[$idx]['updated_at'] = date('Y-m-d H:i:s');
            write_json_file(REPORTS_FILE, $reports);
            respond(['ok' => true, 'wa' => $wa]);
        }
    }
    respond(['ok' => false, 'error' => 'Laporan tidak ditemukan.'], 404);
}

if ($action === 'save_settings') {
    $in = get_json_input();
    $current = get_settings();

    $current['dosen_nama']         = trim((string)($in['dosen_nama'] ?? $current['dosen_nama'])) ?: 'Dr. Sugiyanto, M.Kom.';
    $current['dosen_nidn']         = trim((string)($in['dosen_nidn'] ?? $current['dosen_nidn'])) ?: '0404067905';
    $current['dosen_wa']           = normalize_wa_number((string)($in['dosen_wa'] ?? $current['dosen_wa']));
    $current['asdos_nama']         = trim((string)($in['asdos_nama'] ?? $current['asdos_nama'])) ?: 'Adin Nugraha';
    $current['asdos_nim']          = trim((string)($in['asdos_nim'] ?? $current['asdos_nim'])) ?: '230511143';
    $mode = (string)($in['wa_mode'] ?? $current['wa_mode']);
    $current['wa_mode']            = in_array($mode, ['hybrid', 'wa_me', 'fonnte'], true) ? $mode : 'hybrid';
    $current['auto_open_wa']       = !empty($in['auto_open_wa']);
    $current['custom_webhook_url'] = trim((string)($in['custom_webhook_url'] ?? $current['custom_webhook_url']));
    $pub = trim((string)($in['public_base_url'] ?? $current['public_base_url']));
    if ($pub !== '') {
        $current['public_base_url'] = rtrim($pub, '/');
    }

    if (!empty($in['clear_fonnte_token'])) {
        $current['fonnte_token'] = '';
    } elseif (isset($in['fonnte_token']) && trim((string)$in['fonnte_token']) !== '') {
        $current['fonnte_token'] = trim((string)$in['fonnte_token']);
    }

    $current['updated_at'] = date('Y-m-d H:i:s');
    write_json_file(SETTINGS_FILE, $current);

    respond(['ok' => true, 'message' => 'Pengaturan WhatsApp & Pelapor berhasil disimpan.']);
}

if ($action === 'test_wa') {
    $settings = get_settings();
    $phone = normalize_wa_number((string)($settings['dosen_wa'] ?? ''));
    $dummy = [
        'id'         => 'TEST-' . date('His'),
        'share_key'  => '',
        'judul'      => 'Uji Koneksi Notifikasi WhatsApp E-Laporan PBP',
        'pertemuan'  => 'Uji Sistem',
        'tanggal'    => date('Y-m-d'),
        'hari'       => 'Hari Ini',
        'kelas'      => 'TI24A–TI24F',
        'jam'        => date('H.i'),
        'ruangan'    => 'Gedung Mahdor D 404–406',
        'platform'   => 'Web / Mobile / Visual',
        'hadir'      => 1,
        'total_mhs'  => 1,
        'status'     => 'Koneksi Aktif',
        'deskripsi'  => 'Pesan ini adalah uji coba otomatis dari Portal E-Laporan Praktikum PBP milik Adin Nugraha (NIM. 230511143) ke WhatsApp Dr. Sugiyanto, M.Kom.',
        'kendala'    => '',
        'repo_url'   => 'https://pbp.adinnugraha.site/',
        'asdos_nama' => $settings['asdos_nama'],
        'asdos_nim'  => $settings['asdos_nim'],
        'dosen_nama' => $settings['dosen_nama'],
        'dosen_nidn' => $settings['dosen_nidn'],
        'photos'     => [],
        'docs'       => [],
    ];
    $wa = dispatch_wa_notification($dummy, $settings);
    respond(['ok' => true, 'phone' => $phone, 'wa' => $wa]);
}

respond(['ok' => false, 'error' => 'Aksi API tidak dikenal.'], 404);
