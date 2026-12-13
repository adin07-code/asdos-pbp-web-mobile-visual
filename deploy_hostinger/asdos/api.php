<?php
/**
 * AsdosHub PBP API — Hostinger Shared Hosting (PHP 8.x + Auto-Sync ke Database Akun SIA)
 * Setiap perubahan data mahasiswa di AsdosHub otomatis menyinkronkan akun login di ../data/sia_data.json!
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/asdos_db.json';
$siaFile = dirname(__DIR__) . '/data/sia_data.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

/**
 * Sinkronisasi otomatis daftar mahasiswa AsdosHub -> users[] di sia_data.json
 */
function syncStudentsToSia(array $students, string $siaFile): int {
    if (!file_exists($siaFile)) return 0;
    $sia = json_decode(file_get_contents($siaFile), true);
    if (!is_array($sia)) return 0;
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];

    // Petakan mahasiswa AsdosHub berdasarkan NIM (lowercase)
    $stuMap = [];
    foreach ($students as $s) {
        $nim = trim((string)($s['nim'] ?? ''));
        if ($nim !== '') $stuMap[strtolower($nim)] = $s;
    }

    // Pertahankan akun non-AsdosHub (akun demo, dosen, asdos, register mandiri) & update akun AsdosHub yang masih ada
    $kept = [];
    $existingUsernames = [];
    $maxId = 0;
    foreach ($users as $u) {
        $id = (int)($u['id'] ?? 0);
        if ($id > $maxId) $maxId = $id;
        $uname = strtolower(trim((string)($u['username'] ?? '')));
        $src = (string)($u['dibuat_oleh'] ?? '');
        $isFromAsdosHub = (stripos($src, 'AsdosHub') !== false);

        if ($isFromAsdosHub && !isset($stuMap[$uname])) {
            // Mahasiswa dihapus di AsdosHub -> hapus juga dari akun SIA
            continue;
        }
        if (isset($stuMap[$uname]) && ($u['role'] ?? '') === 'mahasiswa') {
            $st = $stuMap[$uname];
            $u['nama'] = trim((string)($st['nama'] ?? $u['nama']));
            $u['prodi'] = 'S1 Teknik Informatika (' . trim((string)($st['kelas'] ?? 'Kelas A')) . ')';
            if (!empty($st['password_sia'])) {
                $u['password'] = trim((string)$st['password_sia']);
            }
        }
        $kept[] = $u;
        $existingUsernames[$uname] = true;
    }

    // Tambahkan mahasiswa baru dari AsdosHub ke users[] SIA
    $syncedCount = 0;
    foreach ($stuMap as $unameLower => $st) {
        if (!isset($existingUsernames[$unameLower])) {
            $maxId++;
            $kept[] = [
                'id' => $maxId,
                'username' => trim((string)$st['nim']),
                'password' => !empty($st['password_sia']) ? trim((string)$st['password_sia']) : 'umc123',
                'role' => 'mahasiswa',
                'nama' => trim((string)$st['nama']),
                'prodi' => 'S1 Teknik Informatika (' . trim((string)($st['kelas'] ?? 'Kelas A')) . ')',
                'semester' => 7,
                'dibuat_oleh' => 'Auto-Sync AsdosHub',
            ];
            $syncedCount++;
        }
    }

    $sia['users'] = array_values($kept);
    file_put_contents($siaFile, json_encode($sia, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
    return count($stuMap);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    if (!file_exists($dataFile)) {
        echo json_encode(['meta' => [], 'students' => [], 'logs' => []]);
        exit;
    }
    echo file_get_contents($dataFile);
    exit;
}

if ($method === 'POST' || $method === 'PUT') {
    $raw = file_get_contents('php://input');
    $decoded = json_decode($raw, true);
    if (!is_array($decoded) || !isset($decoded['students']) || !isset($decoded['logs'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Format database AsdosHub tidak valid.']);
        exit;
    }
    file_put_contents(
        $dataFile,
        json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
    $synced = syncStudentsToSia($decoded['students'], $siaFile);
    echo json_encode([
        'message' => "Database AsdosHub disimpan & $synced akun mahasiswa otomatis tersinkron ke SIA!",
        'synced_sia_accounts' => $synced,
        'status' => 'ok',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
