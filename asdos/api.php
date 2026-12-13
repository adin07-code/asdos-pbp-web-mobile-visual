<?php
/**
 * AsdosHub PBP v2 API — Hostinger Shared Hosting (PHP 8.x)
 * Full CRUD persisten tanpa penguncian akun demo/dosen/asdos:
 * - GET                         : ambil state AsdosHub (weights, classes, dosen, students, swot, logs)
 * - POST                        : simpan state AsdosHub (persisten penuh)
 * - GET  ?action=sia_full       : ambil seluruh data SIA (users, mata_kuliah, komplain, pengumuman)
 * - POST ?action=login          : autentikasi NIM/NIDN/Username + Password Tanggal Lahir
 * - POST ?action=save_user      : tambah / edit akun SIA (semua role)
 * - DELETE ?action=delete_user  : hapus permanen akun mana pun (termasuk Sistem Demo, Dosen, Asdos)
 * - POST ?action=bulk_delete_users : hapus massal permanen akun
 * - POST ?action=bulk_reset_dob : reset massal password ke Tanggal Lahir SIA
 * - POST ?action=sync_accounts  : sinkronisasi seed awal / Reset Data Demo eksplisit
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

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ==================== ACTION: LOGIN ====================
if ($action === 'login' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $u = strtolower(trim((string)($body['username'] ?? '')));
    $p = trim((string)($body['password'] ?? ''));
    $expectedRole = trim((string)($body['role'] ?? ''));

    $sia = readJsonFile($siaFile, ['users' => []]);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];

    foreach ($users as $acc) {
        if (strtolower(trim((string)($acc['username'] ?? ''))) === $u) {
            if ($expectedRole !== '' && ($acc['role'] ?? '') !== $expectedRole) {
                http_response_code(403);
                echo json_encode(['error' => 'Akun ditemukan, tetapi terdaftar sebagai role "' . strtoupper((string)$acc['role']) . '", bukan "' . strtoupper($expectedRole) . '".']);
                exit;
            }
            if ((string)($acc['password'] ?? '') !== $p) {
                http_response_code(401);
                echo json_encode(['error' => 'Password salah. Gunakan Tanggal Lahir format DDMMYYYY sesuai standar SIA.']);
                exit;
            }
            $safe = $acc;
            unset($safe['password']);
            echo json_encode(['status' => 'ok', 'message' => 'Login berhasil!', 'user' => $safe], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    http_response_code(404);
    echo json_encode(['error' => 'NIM / NIDN / Username tidak terdaftar di database SIA.']);
    exit;
}

// ==================== ACTION: SIA FULL VIEW ====================
if ($action === 'sia_full' && $method === 'GET') {
    $sia = readJsonFile($siaFile, ['users' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []]);
    if (!isset($sia['users']) || !is_array($sia['users'])) $sia['users'] = [];
    echo json_encode($sia, JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: SAVE / EDIT USER ====================
if ($action === 'save_user' && ($method === 'POST' || $method === 'PUT')) {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) {
        http_response_code(400);
        echo json_encode(['error' => 'Format JSON tidak valid.']);
        exit;
    }
    $username = trim((string)($body['username'] ?? ''));
    $nama = trim((string)($body['nama'] ?? ''));
    $tglLahir = trim((string)($body['tgl_lahir'] ?? ''));
    $password = trim((string)($body['password'] ?? $tglLahir));
    $role = in_array($body['role'] ?? '', ['mahasiswa', 'dosen', 'asdos'], true) ? $body['role'] : 'mahasiswa';
    $prodi = trim((string)($body['prodi'] ?? 'S1 Teknik Informatika'));
    $angkatan = trim((string)($body['angkatan'] ?? ''));
    $kelas = trim((string)($body['kelas'] ?? ''));
    $semester = (int)($body['semester'] ?? ($role === 'mahasiswa' ? 5 : 0));
    $dibuatOleh = trim((string)($body['dibuat_oleh'] ?? 'Admin Master'));
    $editId = (int)($body['id'] ?? 0);

    if ($username === '' || $nama === '' || strlen($password) < 4) {
        http_response_code(400);
        echo json_encode(['error' => 'NIM/NIDN/Username, Nama Lengkap, dan Password (min 4 karakter / DDMMYYYY) wajib diisi.']);
        exit;
    }

    $sia = readJsonFile($siaFile, ['users' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []]);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];

    if ($editId > 0) {
        $found = -1;
        foreach ($users as $i => $u) if ((int)($u['id'] ?? 0) === $editId) { $found = $i; break; }
        if ($found === -1) {
            http_response_code(404);
            echo json_encode(['error' => 'Akun tidak ditemukan.']);
            exit;
        }
        foreach ($users as $i => $u) {
            if ($i !== $found && strtolower((string)($u['username'] ?? '')) === strtolower($username)) {
                http_response_code(409);
                echo json_encode(['error' => "NIM/NIDN/Username \"$username\" sudah dipakai akun lain."]);
                exit;
            }
        }
        $users[$found]['username'] = $username;
        $users[$found]['nama'] = $nama;
        $users[$found]['password'] = $password;
        $users[$found]['tgl_lahir'] = $tglLahir !== '' ? $tglLahir : ($users[$found]['tgl_lahir'] ?? $password);
        $users[$found]['role'] = $role;
        $users[$found]['prodi'] = $prodi;
        $users[$found]['angkatan'] = $angkatan;
        $users[$found]['kelas'] = $kelas;
        $users[$found]['semester'] = $semester;
        if (!empty($body['dibuat_oleh'])) $users[$found]['dibuat_oleh'] = $dibuatOleh;
        $saved = $users[$found];
        $msg = "Akun $username berhasil diperbarui!";
    } else {
        foreach ($users as $u) {
            if (strtolower((string)($u['username'] ?? '')) === strtolower($username)) {
                http_response_code(409);
                echo json_encode(['error' => "NIM/NIDN/Username \"$username\" sudah terdaftar."]);
                exit;
            }
        }
        $maxId = 0;
        foreach ($users as $u) if ((int)($u['id'] ?? 0) > $maxId) $maxId = (int)$u['id'];
        $saved = [
            'id' => $maxId + 1,
            'username' => $username,
            'password' => $password,
            'tgl_lahir' => $tglLahir !== '' ? $tglLahir : $password,
            'role' => $role,
            'nama' => $nama,
            'prodi' => $prodi,
            'angkatan' => $angkatan,
            'kelas' => $kelas,
            'semester' => $semester,
            'dibuat_oleh' => $dibuatOleh,
        ];
        $users[] = $saved;
        $msg = "Akun baru $username berhasil ditambahkan!";
    }

    $sia['users'] = array_values($users);
    writeJsonFile($siaFile, $sia);
    echo json_encode(['status' => 'ok', 'message' => $msg, 'user' => $saved, 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: DELETE ANY USER (NO LOCKS!) ====================
if ($action === 'delete_user' && $method === 'DELETE') {
    $id = (int)($_GET['id'] ?? 0);
    $sia = readJsonFile($siaFile, ['users' => []]);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];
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

    // Hapus juga record terkait di asdos_db.json agar tidak sinkron balik
    $adb = readJsonFile($dataFile, []);
    $unameLower = strtolower(trim((string)($removed['username'] ?? '')));
    if (isset($adb['students']) && is_array($adb['students'])) {
        $adb['students'] = array_values(array_filter($adb['students'], function($st) use ($unameLower) {
            return strtolower(trim((string)($st['nim'] ?? ''))) !== $unameLower;
        }));
    }
    if (isset($adb['dosen']) && is_array($adb['dosen'])) {
        $adb['dosen'] = array_values(array_filter($adb['dosen'], function($d) use ($unameLower) {
            return strtolower(trim((string)($d['nip'] ?? ''))) !== $unameLower;
        }));
    }
    if (!empty($adb)) writeJsonFile($dataFile, $adb);

    echo json_encode(['status' => 'ok', 'message' => 'Akun ' . $removed['username'] . ' dihapus permanen.', 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: BULK DELETE USERS ====================
if ($action === 'bulk_delete_users' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $ids = array_map('intval', is_array($body['ids'] ?? null) ? $body['ids'] : []);
    $idSet = array_flip($ids);

    $sia = readJsonFile($siaFile, ['users' => []]);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];
    $removedUsernames = [];
    $kept = [];
    foreach ($users as $u) {
        if (isset($idSet[(int)($u['id'] ?? 0)])) {
            $removedUsernames[strtolower(trim((string)($u['username'] ?? '')))] = true;
        } else {
            $kept[] = $u;
        }
    }
    $sia['users'] = array_values($kept);
    writeJsonFile($siaFile, $sia);

    $adb = readJsonFile($dataFile, []);
    if (isset($adb['students']) && is_array($adb['students'])) {
        $adb['students'] = array_values(array_filter($adb['students'], function($st) use ($removedUsernames) {
            return !isset($removedUsernames[strtolower(trim((string)($st['nim'] ?? '')))]);
        }));
    }
    if (isset($adb['dosen']) && is_array($adb['dosen'])) {
        $adb['dosen'] = array_values(array_filter($adb['dosen'], function($d) use ($removedUsernames) {
            return !isset($removedUsernames[strtolower(trim((string)($d['nip'] ?? '')))]);
        }));
    }
    if (!empty($adb)) writeJsonFile($dataFile, $adb);

    echo json_encode(['status' => 'ok', 'deleted' => count($removedUsernames), 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: BULK RESET PASSWORD TO DOB ====================
if ($action === 'bulk_reset_dob' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $ids = array_map('intval', is_array($body['ids'] ?? null) ? $body['ids'] : []);
    $idSet = array_flip($ids);

    $sia = readJsonFile($siaFile, ['users' => []]);
    $users = is_array($sia['users'] ?? null) ? $sia['users'] : [];
    $count = 0;
    foreach ($users as &$u) {
        if (isset($idSet[(int)($u['id'] ?? 0)])) {
            $dob = trim((string)($u['tgl_lahir'] ?? ''));
            if ($dob === '') $dob = '01012005';
            $u['tgl_lahir'] = $dob;
            $u['password'] = $dob;
            $count++;
        }
    }
    unset($u);
    $sia['users'] = array_values($users);
    writeJsonFile($siaFile, $sia);
    echo json_encode(['status' => 'ok', 'reset_count' => $count, 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== ACTION: EXPLICIT SEED / RESET ACCOUNTS ====================
if ($action === 'sync_accounts' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $incoming = is_array($body['users'] ?? null) ? $body['users'] : [];
    $sia = readJsonFile($siaFile, ['users' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []]);
    $sia['users'] = array_values($incoming);
    writeJsonFile($siaFile, $sia);
    echo json_encode(['status' => 'ok', 'count' => count($sia['users']), 'users' => $sia['users']], JSON_UNESCAPED_UNICODE);
    exit;
}

// ==================== DEFAULT: ASDOS DB GET / POST ====================
if ($method === 'GET') {
    echo json_encode(readJsonFile($dataFile, ['version' => 0, 'seeded' => false, 'students' => [], 'dosen' => [], 'classes' => [], 'swot' => [], 'logs' => []]), JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'POST' || $method === 'PUT') {
    $decoded = json_decode(file_get_contents('php://input'), true);
    if (!is_array($decoded)) {
        http_response_code(400);
        echo json_encode(['error' => 'Format database AsdosHub tidak valid.']);
        exit;
    }
    writeJsonFile($dataFile, $decoded);
    echo json_encode(['status' => 'ok', 'message' => 'Database AsdosHub disimpan permanen.'], JSON_UNESCAPED_UNICODE);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
