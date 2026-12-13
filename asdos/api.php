<?php
/**
 * AsdosHub PBP API — Hostinger Shared Hosting (PHP 8.x)
 * Terintegrasi penuh 2 arah dengan ../data/sia_data.json:
 * - GET                  : ambil data AsdosHub (students, logs)
 * - POST                 : simpan data AsdosHub + auto-sync students -> SIA users
 * - GET ?action=sia_full : ambil seluruh akun SIA (termasuk password untuk admin Asdos) & data KRS/KHS/Komplain
 * - POST ?action=save_user : tambah / edit / reset password akun SIA (+ sync mahasiswa ke AsdosHub)
 * - DELETE ?action=delete_user&id=X : hapus akun SIA non-demo
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/asdos_db.json';
$siaFile = dirname(__DIR__) . '/data/sia_data.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function readJsonFile(string $path, array $fallback = []): array {
    if (!file_exists($path)) return $fallback;
    $d = json_decode(file_get_contents($path), true);
    return is_array($d) ? $d : $fallback;
}

function writeJsonFile(string $path, array $data): void {
    file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function syncStudentsToSia(array $students, string $siaFile): int {
    if (!file_exists($siaFile)) return 0;
    $sia = readJsonFile($siaFile);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];

    $stuMap = [];
    foreach ($students as $s) {
        $nim = trim((string)($s['nim'] ?? ''));
        if ($nim !== '') $stuMap[strtolower($nim)] = $s;
    }

    $kept = [];
    $existingUsernames = [];
    $maxId = 0;
    foreach ($users as $u) {
        $id = (int)($u['id'] ?? 0);
        if ($id > $maxId) $maxId = $id;
        $uname = strtolower(trim((string)($u['username'] ?? '')));
        $src = (string)($u['dibuat_oleh'] ?? '');
        $isFromAsdosHub = (stripos($src, 'AsdosHub') !== false);

        if ($isFromAsdosHub && !isset($stuMap[$uname])) continue;
        if (isset($stuMap[$uname]) && ($u['role'] ?? '') === 'mahasiswa') {
            $st = $stuMap[$uname];
            $u['nama'] = trim((string)($st['nama'] ?? $u['nama']));
            $u['prodi'] = 'S1 Teknik Informatika (' . trim((string)($st['kelas'] ?? 'Kelas A')) . ')';
            if (!empty($st['password_sia'])) $u['password'] = trim((string)$st['password_sia']);
        }
        $kept[] = $u;
        $existingUsernames[$uname] = true;
    }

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
        }
    }

    $sia['users'] = array_values($kept);
    writeJsonFile($siaFile, $sia);
    return count($stuMap);
}

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ==================== ACTION: SIA FULL VIEW ====================
if ($action === 'sia_full' && $method === 'GET') {
    $sia = readJsonFile($siaFile, ['users' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []]);
    echo json_encode($sia, JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: SAVE / EDIT SIA USER ====================
if ($action === 'save_user' && ($method === 'POST' || $method === 'PUT')) {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) {
        http_response_code(400);
        echo json_encode(['error' => 'Format JSON tidak valid.']);
        exit;
    }
    $username = trim((string)($body['username'] ?? ''));
    $nama = trim((string)($body['nama'] ?? ''));
    $password = trim((string)($body['password'] ?? ''));
    $role = in_array($body['role'] ?? '', ['mahasiswa', 'dosen', 'asdos'], true) ? $body['role'] : 'mahasiswa';
    $prodi = trim((string)($body['prodi'] ?? 'S1 Teknik Informatika'));
    $semester = (int)($body['semester'] ?? ($role === 'mahasiswa' ? 7 : 0));
    $editId = (int)($body['id'] ?? 0);

    if ($username === '' || $nama === '' || strlen($password) < 4) {
        http_response_code(400);
        echo json_encode(['error' => 'Username/NIM, Nama Lengkap, dan Password (min 4 karakter) wajib diisi.']);
        exit;
    }

    $sia = readJsonFile($siaFile, ['users' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []]);
    $users = $sia['users'] ?? [];

    if ($editId > 0) {
        $found = -1;
        foreach ($users as $i => $u) if ((int)($u['id'] ?? 0) === $editId) { $found = $i; break; }
        if ($found === -1) {
            http_response_code(404);
            echo json_encode(['error' => 'Akun tidak ditemukan.']);
            exit;
        }
        $users[$found]['username'] = $username;
        $users[$found]['nama'] = $nama;
        $users[$found]['password'] = $password;
        $users[$found]['role'] = $role;
        $users[$found]['prodi'] = $prodi;
        $users[$found]['semester'] = $semester;
        $msg = "Akun $username berhasil diperbarui!";
    } else {
        foreach ($users as $u) {
            if (strtolower((string)$u['username']) === strtolower($username)) {
                http_response_code(409);
                echo json_encode(['error' => "Username/NIM \"$username\" sudah terdaftar."]);
                exit;
            }
        }
        $maxId = 0;
        foreach ($users as $u) if ((int)($u['id'] ?? 0) > $maxId) $maxId = (int)$u['id'];
        $users[] = [
            'id' => $maxId + 1,
            'username' => $username,
            'password' => $password,
            'role' => $role,
            'nama' => $nama,
            'prodi' => $prodi,
            'semester' => $semester,
            'dibuat_oleh' => 'AsdosHub (Operator)',
        ];
        $msg = "Akun baru $username berhasil dibuat!";
    }

    $sia['users'] = array_values($users);
    writeJsonFile($siaFile, $sia);

    // Jika role mahasiswa, sinkronkan juga ke tabel students AsdosHub
    if ($role === 'mahasiswa') {
        $adb = readJsonFile($dataFile, ['meta' => [], 'students' => [], 'logs' => []]);
        $exists = false;
        foreach ($adb['students'] as &$st) {
            if (strtolower((string)($st['nim'] ?? '')) === strtolower($username)) {
                $st['nama'] = $nama;
                $st['password_sia'] = $password;
                $exists = true;
                break;
            }
        }
        unset($st);
        if (!$exists) {
            $maxSid = 0;
            foreach ($adb['students'] as $st) if ((int)($st['id'] ?? 0) > $maxSid) $maxSid = (int)$st['id'];
            $adb['students'][] = [
                'id' => $maxSid + 1,
                'nim' => $username,
                'nama' => $nama,
                'kelas' => 'Kelas A',
                'github' => '',
                'password_sia' => $password,
                'presensi' => ['1' => 'H'],
                'nilai' => ['web' => 80, 'mobile' => 80, 'visual' => 80, 'proyek' => 80],
                'catatan' => 'Dibuat dari tab Akun & Data SIA (AsdosHub).',
            ];
        }
        writeJsonFile($dataFile, $adb);
    }

    echo json_encode(['status' => 'ok', 'message' => $msg, 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: DELETE SIA USER ====================
if ($action === 'delete_user' && $method === 'DELETE') {
    $id = (int)($_GET['id'] ?? 0);
    if (in_array($id, [1, 2, 3], true)) {
        http_response_code(400);
        echo json_encode(['error' => '3 akun utama sistem (ID 1–3) tidak dapat dihapus.']);
        exit;
    }
    $sia = readJsonFile($siaFile);
    $users = $sia['users'] ?? [];
    $found = -1;
    foreach ($users as $i => $u) if ((int)($u['id'] ?? 0) === $id) { $found = $i; break; }
    if ($found === -1) {
        http_response_code(404);
        echo json_encode(['error' => 'Akun tidak ditemukan.']);
        exit;
    }
    $removed = $users[$found];
    array_splice($users, $found, 1);
    $sia['users'] = array_values($users);
    writeJsonFile($siaFile, $sia);
    echo json_encode(['status' => 'ok', 'message' => 'Akun ' . $removed['username'] . ' dihapus.'], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== DEFAULT: ASDOS DB GET / POST ====================
if ($method === 'GET') {
    echo json_encode(readJsonFile($dataFile, ['meta' => [], 'students' => [], 'logs' => []]), JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'POST' || $method === 'PUT') {
    $decoded = json_decode(file_get_contents('php://input'), true);
    if (!is_array($decoded) || !isset($decoded['students']) || !isset($decoded['logs'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Format database AsdosHub tidak valid.']);
        exit;
    }
    writeJsonFile($dataFile, $decoded);
    $synced = syncStudentsToSia($decoded['students'], $siaFile);
    echo json_encode([
        'message' => "Database AsdosHub disimpan & $synced akun mahasiswa tersinkron ke SIA!",
        'synced_sia_accounts' => $synced,
        'status' => 'ok',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
