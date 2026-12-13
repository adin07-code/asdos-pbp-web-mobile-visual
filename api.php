<?php
/**
 * Mini SIA Mahasiswa UMC — Multi-Role REST API (Hostinger Shared Hosting PHP 8.x)
 * Peran: Mahasiswa, Dosen, Asdos (Operator) + Dual-Verification KRS & Komplain/Perbaikan
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/sia_data.json';
if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

$DEMO_ACCOUNTS = [
    ['username' => '230511007', 'password' => 'mhs123', 'role' => 'mahasiswa', 'nama' => 'Adin Nugraha', 'label' => 'Mahasiswa (S1 Teknik Informatika)'],
    ['username' => 'dosen.pbp', 'password' => 'dosen123', 'role' => 'dosen', 'nama' => 'Dosen Pengampu PBP, M.Kom.', 'label' => 'Dosen Wali & Pengampu'],
    ['username' => 'asdos.adin', 'password' => 'asdos123', 'role' => 'asdos', 'nama' => 'Adin Nugraha (Asdos)', 'label' => 'Asisten Dosen / Operator'],
];

function gradeFromScore(int $score): array {
    $s = max(0, min(100, $score));
    if ($s >= 85) return ['huruf' => 'A', 'bobot' => 4.0];
    if ($s >= 80) return ['huruf' => 'A-', 'bobot' => 3.7];
    if ($s >= 75) return ['huruf' => 'B+', 'bobot' => 3.3];
    if ($s >= 70) return ['huruf' => 'B', 'bobot' => 3.0];
    if ($s >= 65) return ['huruf' => 'C+', 'bobot' => 2.7];
    if ($s >= 60) return ['huruf' => 'C', 'bobot' => 2.3];
    if ($s >= 50) return ['huruf' => 'D', 'bobot' => 1.0];
    return ['huruf' => 'E', 'bobot' => 0.0];
}

function computeKrsStatus(array $mk): array {
    if (($mk['status_krs'] ?? '') === 'Ditolak') {
        return ['status_krs' => 'Ditolak', 'disetujui_oleh' => $mk['disetujui_oleh'] ?? 'Ditolak'];
    }
    $va = !empty($mk['verifikasi_asdos']);
    $ad = !empty($mk['acc_dosen']);
    if ($va && $ad) return ['status_krs' => 'Disetujui', 'disetujui_oleh' => 'Asdos ✓ • Dosen Wali ✓'];
    if ($va && !$ad) return ['status_krs' => 'Diverifikasi Asdos', 'disetujui_oleh' => 'Asdos ✓ • Menunggu ACC Dosen'];
    if (!$va && $ad) return ['status_krs' => 'Disetujui', 'disetujui_oleh' => 'Dosen Wali ✓ (Direct ACC)'];
    return ['status_krs' => 'Menunggu Verifikasi', 'disetujui_oleh' => 'Belum diverifikasi Asdos & Dosen'];
}

function computeTicketStatus(array $t): string {
    if (($t['status'] ?? '') === 'Ditolak') return 'Ditolak';
    $a = !empty($t['acc_asdos']);
    $d = !empty($t['acc_dosen']);
    if ($a && $d) return 'Selesai (ACC Asdos ✓ & Dosen ✓)';
    if ($a && !$d) return 'Diverifikasi Asdos (Menunggu ACC Dosen)';
    if (!$a && $d) return 'ACC Dosen (Menunggu Verifikasi Asdos)';
    return 'Menunggu Verifikasi Asdos & Dosen';
}

function computeSummary(array $data): array {
    $list = $data['mata_kuliah'] ?? [];
    $komp = $data['komplain'] ?? [];
    $totalSks = 0; $totalMutu = 0.0; $acc = 0;
    foreach ($list as $mk) {
        $sks = (int)($mk['sks'] ?? 0);
        $bobot = (float)($mk['bobot'] ?? 0);
        $totalSks += $sks;
        $totalMutu += $sks * $bobot;
        if (($mk['status_krs'] ?? '') === 'Disetujui') $acc++;
    }
    $pendingK = 0;
    foreach ($komp as $k) {
        if (!( !empty($k['acc_asdos']) && !empty($k['acc_dosen']) ) && ($k['status'] ?? '') !== 'Ditolak') {
            $pendingK++;
        }
    }
    return [
        'total_mk' => count($list),
        'total_sks' => $totalSks,
        'disetujui' => $acc,
        'ipk' => $totalSks > 0 ? round($totalMutu / $totalSks, 2) : 0.0,
        'total_komplain' => count($komp),
        'pending_komplain' => $pendingK,
    ];
}

function readSia(string $file): array {
    if (!file_exists($file)) return ['mahasiswa' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []];
    $d = json_decode(file_get_contents($file), true);
    if (!is_array($d)) $d = ['mahasiswa' => [], 'mata_kuliah' => [], 'komplain' => [], 'pengumuman' => []];
    if (!isset($d['komplain'])) $d['komplain'] = [];
    return $d;
}

function writeSia(string $file, array $data): void {
    file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function sendJson(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$route = trim($_GET['route'] ?? '', '/');

if ($route === 'health' && $method === 'GET') {
    sendJson(200, ['status' => 'ok', 'service' => 'Mini SIA UMC Multi-Role API (Hostinger PHP)', 'timestamp' => gmdate('c')]);
}

if ($route === 'login' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $u = strtolower(trim((string)($body['username'] ?? '')));
    $p = (string)($body['password'] ?? '');
    foreach ($DEMO_ACCOUNTS as $acc) {
        if (strtolower($acc['username']) === $u && $acc['password'] === $p) {
            sendJson(200, [
                'message' => 'Login berhasil sebagai ' . $acc['label'],
                'user' => ['username' => $acc['username'], 'role' => $acc['role'], 'nama' => $acc['nama'], 'label' => $acc['label']],
            ]);
        }
    }
    sendJson(401, ['error' => 'Username atau password salah. Gunakan akun demo Mahasiswa, Dosen, atau Asdos.']);
}

if (($route === 'sia' || $route === '') && $method === 'GET') {
    $data = readSia($dataFile);
    $data['ringkasan'] = computeSummary($data);
    sendJson(200, $data);
}

if ($route === 'krs') {
    if ($method === 'GET') {
        $data = readSia($dataFile);
        sendJson(200, ['ringkasan' => computeSummary($data), 'data' => $data['mata_kuliah'] ?? []]);
    }
    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body) || empty(trim($body['kode'] ?? '')) || empty(trim($body['nama'] ?? ''))) {
            sendJson(400, ['error' => 'Field "kode" dan "nama" wajib diisi.']);
        }
        $data = readSia($dataFile);
        $list = $data['mata_kuliah'] ?? [];
        $maxId = 0;
        foreach ($list as $m) if (($m['id'] ?? 0) > $maxId) $maxId = (int)$m['id'];
        $nilaiAngka = max(0, min(100, (int)($body['nilai_angka'] ?? 85)));
        $g = gradeFromScore($nilaiAngka);

        $newMk = [
            'id' => $maxId + 1,
            'kode' => strtoupper(trim($body['kode'])),
            'nama' => trim($body['nama']),
            'sks' => max(1, min(6, (int)($body['sks'] ?? 3))),
            'semester' => (int)($body['semester'] ?? 7),
            'dosen' => trim($body['dosen'] ?? 'Dosen Pengampu UMC'),
            'jadwal' => trim($body['jadwal'] ?? 'Sabtu, 09:00 - 11:30 • Lab TI'),
            'verifikasi_asdos' => !empty($body['verifikasi_asdos']),
            'acc_dosen' => !empty($body['acc_dosen']),
            'nilai_angka' => $nilaiAngka,
            'nilai_huruf' => $g['huruf'],
            'bobot' => $g['bobot'],
        ];
        $newMk = array_merge($newMk, computeKrsStatus($newMk));
        $list[] = $newMk;
        $data['mata_kuliah'] = $list;
        writeSia($dataFile, $data);
        sendJson(201, ['message' => 'MK ditambahkan ke KRS', 'data' => $newMk, 'ringkasan' => computeSummary($data)]);
    }
}

if (preg_match('#^krs/(\d+)$#', $route, $m)) {
    $id = (int)$m[1];
    $data = readSia($dataFile);
    $list = $data['mata_kuliah'] ?? [];
    $found = -1;
    foreach ($list as $idx => $mk) if ((int)($mk['id'] ?? 0) === $id) { $found = $idx; break; }
    if ($found === -1) sendJson(404, ['error' => "MK ID $id tidak ditemukan."]);

    if ($method === 'PUT' || $method === 'PATCH') {
        $body = json_decode(file_get_contents('php://input'), true) ?: [];
        $cur = $list[$found];
        if (isset($body['kode'])) $cur['kode'] = strtoupper(trim((string)$body['kode']));
        if (isset($body['nama'])) $cur['nama'] = trim((string)$body['nama']);
        if (isset($body['sks'])) $cur['sks'] = max(1, min(6, (int)$body['sks']));
        if (isset($body['dosen'])) $cur['dosen'] = trim((string)$body['dosen']);
        if (isset($body['jadwal'])) $cur['jadwal'] = trim((string)$body['jadwal']);
        if (isset($body['nilai_angka'])) {
            $cur['nilai_angka'] = max(0, min(100, (int)$body['nilai_angka']));
            $g = gradeFromScore($cur['nilai_angka']);
            $cur['nilai_huruf'] = $g['huruf'];
            $cur['bobot'] = $g['bobot'];
        }
        if (array_key_exists('verifikasi_asdos', $body)) $cur['verifikasi_asdos'] = (bool)$body['verifikasi_asdos'];
        if (array_key_exists('acc_dosen', $body)) $cur['acc_dosen'] = (bool)$body['acc_dosen'];

        if (($body['status_krs'] ?? '') === 'Ditolak') {
            $cur['status_krs'] = 'Ditolak';
            $cur['verifikasi_asdos'] = false;
            $cur['acc_dosen'] = false;
            $cur['disetujui_oleh'] = $body['disetujui_oleh'] ?? 'Ditolak';
        } elseif (($body['status_krs'] ?? '') === 'Disetujui' && !array_key_exists('verifikasi_asdos', $body) && !array_key_exists('acc_dosen', $body)) {
            $cur['verifikasi_asdos'] = true;
            $cur['acc_dosen'] = true;
            $cur['status_krs'] = 'Disetujui';
            $cur['disetujui_oleh'] = $body['disetujui_oleh'] ?? 'Asdos ✓ • Dosen Wali ✓';
        } else {
            $cur['status_krs'] = '';
            $cur = array_merge($cur, computeKrsStatus($cur));
        }
        $list[$found] = $cur;
        $data['mata_kuliah'] = $list;
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'Data KRS/KHS diperbarui', 'data' => $cur, 'ringkasan' => computeSummary($data)]);
    }

    if ($method === 'DELETE') {
        $removed = $list[$found];
        array_splice($list, $found, 1);
        $data['mata_kuliah'] = array_values($list);
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'MK dihapus', 'data' => $removed, 'ringkasan' => computeSummary($data)]);
    }
}

if ($route === 'komplain') {
    if ($method === 'GET') {
        $data = readSia($dataFile);
        sendJson(200, ['data' => $data['komplain'] ?? []]);
    }
    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body) || empty(trim($body['deskripsi'] ?? ''))) {
            sendJson(400, ['error' => 'Deskripsi komplain/perbaikan wajib diisi.']);
        }
        $data = readSia($dataFile);
        $list = $data['komplain'] ?? [];
        $maxId = 0;
        foreach ($list as $k) if (($k['id'] ?? 0) > $maxId) $maxId = (int)$k['id'];
        $ticket = [
            'id' => $maxId + 1,
            'tanggal' => date('Y-m-d'),
            'pengaju' => trim($body['pengaju'] ?? 'Mahasiswa (Adin Nugraha)'),
            'kode_mk' => strtoupper(trim($body['kode_mk'] ?? 'UMUM')),
            'kategori' => trim($body['kategori'] ?? 'Perbaikan Nilai / KRS'),
            'deskripsi' => trim($body['deskripsi']),
            'acc_asdos' => !empty($body['acc_asdos']),
            'catatan_asdos' => trim($body['catatan_asdos'] ?? ''),
            'acc_dosen' => !empty($body['acc_dosen']),
            'catatan_dosen' => trim($body['catatan_dosen'] ?? ''),
            'status' => '',
        ];
        $ticket['status'] = computeTicketStatus($ticket);
        array_unshift($list, $ticket);
        $data['komplain'] = $list;
        writeSia($dataFile, $data);
        sendJson(201, ['message' => 'Tiket komplain berhasil diajukan', 'data' => $ticket]);
    }
}

if (preg_match('#^komplain/(\d+)$#', $route, $m)) {
    $id = (int)$m[1];
    $data = readSia($dataFile);
    $list = $data['komplain'] ?? [];
    $found = -1;
    foreach ($list as $idx => $k) if ((int)($k['id'] ?? 0) === $id) { $found = $idx; break; }
    if ($found === -1) sendJson(404, ['error' => "Tiket ID $id tidak ditemukan."]);

    if ($method === 'PUT' || $method === 'PATCH') {
        $body = json_decode(file_get_contents('php://input'), true) ?: [];
        $cur = $list[$found];
        if (array_key_exists('acc_asdos', $body)) $cur['acc_asdos'] = (bool)$body['acc_asdos'];
        if (isset($body['catatan_asdos'])) $cur['catatan_asdos'] = trim((string)$body['catatan_asdos']);
        if (array_key_exists('acc_dosen', $body)) $cur['acc_dosen'] = (bool)$body['acc_dosen'];
        if (isset($body['catatan_dosen'])) $cur['catatan_dosen'] = trim((string)$body['catatan_dosen']);
        if (($body['status'] ?? '') === 'Ditolak') {
            $cur['status'] = 'Ditolak';
        } else {
            $cur['status'] = '';
            $cur['status'] = computeTicketStatus($cur);
        }
        $list[$found] = $cur;
        $data['komplain'] = $list;
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'Tiket komplain diperbarui', 'data' => $cur]);
    }

    if ($method === 'DELETE') {
        $removed = $list[$found];
        array_splice($list, $found, 1);
        $data['komplain'] = array_values($list);
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'Tiket dihapus', 'data' => $removed]);
    }
}

sendJson(404, ['error' => 'Endpoint SIA tidak ditemukan.']);
