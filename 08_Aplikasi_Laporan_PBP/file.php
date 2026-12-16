<?php
declare(strict_types=1);

/**
 * Fallback penyaji lampiran Foto/PDF/ZIP dari salinan permanen di luar folder Git.
 * Dipanggil otomatis oleh .htaccess jika file di uploads/ pernah terhapus saat re-deploy penuh,
 * sehingga seluruh link lampiran lama di WhatsApp tetap hidup selamanya.
 */
require_once __DIR__ . '/db_config.php';

$type = (string)($_GET['t'] ?? '');
$file = basename((string)($_GET['f'] ?? ''));

if (!in_array($type, ['photos', 'docs'], true) || $file === '' || $file[0] === '.') {
    http_response_code(404);
    exit;
}

$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
$mimeMap = [
    'jpg'  => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png'  => 'image/png',
    'webp' => 'image/webp',
    'pdf'  => 'application/pdf',
    'zip'  => 'application/zip',
    'rar'  => 'application/vnd.rar',
    'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'doc'  => 'application/msword',
    'xls'  => 'application/vnd.ms-excel',
    'ppt'  => 'application/vnd.ms-powerpoint',
];

if (!isset($mimeMap[$ext])) {
    http_response_code(403);
    exit;
}

$baseDir = $type === 'photos' ? PERSIST_UPLOAD_PHOTOS : PERSIST_UPLOAD_DOCS;
$target  = $baseDir . '/' . $file;

if (!is_file($target)) {
    http_response_code(404);
    exit;
}

header('Content-Type: ' . $mimeMap[$ext]);
header('Content-Length: ' . (string)filesize($target));
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=2592000');
readfile($target);
exit;
