<?php
/**
 * Mini SIA Mahasiswa UMC REST API — Hostinger Shared Hosting (PHP 8.x + JSON)
 * Disusun oleh: Adin Nugraha (adin.nugraha31@gmail.com)
 *
 * Endpoint:
 *   GET    /api/health
 *   GET    /api/sia
 *   GET    /api/krs
 *   POST   /api/krs
 *   PUT    /api/krs/{id}
 *   DELETE /api/krs/{id}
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
if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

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

function computeSummary(array $data): array {
    $list = $data['mata_kuliah'] ?? [];
    $totalSks = 0;
    $totalMutu = 0.0;
    $acc = 0;
    foreach ($list as $mk) {
        $sks = (int)($mk['sks'] ?? 0);
        $bobot = (float)($mk['bobot'] ?? 0);
        $totalSks += $sks;
        $totalMutu += $sks * $bobot;
        if (($mk['status_krs'] ?? '') === 'Disetujui') $acc++;
    }
    $ipk = $totalSks > 0 ? round($totalMutu / $totalSks, 2) : 0.0;
    return [
        'total_mk' => count($list),
        'total_sks' => $totalSks,
        'disetujui' => $acc,
        'ipk' => $ipk,
    ];
}

function readSia(string $file): array {
    if (!file_exists($file)) {
        return ['mahasiswa' => [], 'mata_kuliah' => [], 'pengumuman' => []];
    }
    $decoded = json_decode(file_get_contents($file), true);
    return is_array($decoded) ? $decoded : ['mahasiswa' => [], 'mata_kuliah' => [], 'pengumuman' => []];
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
    sendJson(200, [
        'status' => 'ok',
        'service' => 'Mini SIA Mahasiswa UMC Multi-Platform API (Hostinger PHP)',
        'timestamp' => gmdate('c'),
    ]);
}

if (($route === 'sia' || $route === '') && $method === 'GET') {
    $data = readSia($dataFile);
    $data['ringkasan'] = computeSummary($data);
    sendJson(200, $data);
}

if ($route === 'krs') {
    if ($method === 'GET') {
        $data = readSia($dataFile);
        sendJson(200, [
            'ringkasan' => computeSummary($data),
            'data' => $data['mata_kuliah'] ?? [],
        ]);
    }

    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body) || empty(trim($body['kode'] ?? '')) || empty(trim($body['nama'] ?? ''))) {
            sendJson(400, ['error' => 'Field "kode" dan "nama" mata kuliah wajib diisi.']);
        }
        $data = readSia($dataFile);
        $list = $data['mata_kuliah'] ?? [];
        $maxId = 0;
        foreach ($list as $m) {
            if (($m['id'] ?? 0) > $maxId) $maxId = (int)$m['id'];
        }
        $nilaiAngka = max(0, min(100, (int)($body['nilai_angka'] ?? 85)));
        $g = gradeFromScore($nilaiAngka);
        $validStatus = ['Disetujui', 'Menunggu ACC', 'Ditolak'];

        $newMk = [
            'id' => $maxId + 1,
            'kode' => strtoupper(trim($body['kode'])),
            'nama' => trim($body['nama']),
            'sks' => max(1, min(6, (int)($body['sks'] ?? 3))),
            'semester' => (int)($body['semester'] ?? 7),
            'dosen' => trim($body['dosen'] ?? 'Dosen Pengampu UMC'),
            'jadwal' => trim($body['jadwal'] ?? 'Sabtu, 09:00 - 11:30 • Lab TI'),
            'status_krs' => in_array($body['status_krs'] ?? '', $validStatus, true) ? $body['status_krs'] : 'Menunggu ACC',
            'nilai_angka' => $nilaiAngka,
            'nilai_huruf' => $g['huruf'],
            'bobot' => $g['bobot'],
        ];
        $list[] = $newMk;
        $data['mata_kuliah'] = $list;
        writeSia($dataFile, $data);
        sendJson(201, ['message' => 'Mata kuliah berhasil ditambahkan ke KRS', 'data' => $newMk, 'ringkasan' => computeSummary($data)]);
    }
}

if (preg_match('#^krs/(\d+)$#', $route, $m)) {
    $id = (int)$m[1];
    $data = readSia($dataFile);
    $list = $data['mata_kuliah'] ?? [];
    $found = -1;
    foreach ($list as $idx => $mk) {
        if ((int)($mk['id'] ?? 0) === $id) {
            $found = $idx;
            break;
        }
    }
    if ($found === -1) {
        sendJson(404, ['error' => "Mata kuliah ID $id tidak ditemukan."]);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body)) sendJson(400, ['error' => 'Format JSON tidak valid.']);
        $cur = $list[$found];
        $validStatus = ['Disetujui', 'Menunggu ACC', 'Ditolak'];

        if (isset($body['kode'])) $cur['kode'] = strtoupper(trim((string)$body['kode']));
        if (isset($body['nama'])) $cur['nama'] = trim((string)$body['nama']);
        if (isset($body['sks'])) $cur['sks'] = max(1, min(6, (int)$body['sks']));
        if (isset($body['dosen'])) $cur['dosen'] = trim((string)$body['dosen']);
        if (isset($body['jadwal'])) $cur['jadwal'] = trim((string)$body['jadwal']);
        if (isset($body['status_krs']) && in_array($body['status_krs'], $validStatus, true)) $cur['status_krs'] = $body['status_krs'];
        if (isset($body['disetujui_oleh'])) $cur['disetujui_oleh'] = trim((string)$body['disetujui_oleh']);
        if (isset($body['nilai_angka'])) {
            $cur['nilai_angka'] = max(0, min(100, (int)$body['nilai_angka']));
            $g = gradeFromScore($cur['nilai_angka']);
            $cur['nilai_huruf'] = $g['huruf'];
            $cur['bobot'] = $g['bobot'];
        }

        $list[$found] = $cur;
        $data['mata_kuliah'] = $list;
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'Data KRS/KHS berhasil diperbarui', 'data' => $cur, 'ringkasan' => computeSummary($data)]);
    }

    if ($method === 'DELETE') {
        $removed = $list[$found];
        array_splice($list, $found, 1);
        $data['mata_kuliah'] = array_values($list);
        writeSia($dataFile, $data);
        sendJson(200, ['message' => 'Mata kuliah berhasil dihapus dari KRS', 'data' => $removed, 'ringkasan' => computeSummary($data)]);
    }
}

sendJson(404, ['error' => 'Endpoint SIA tidak ditemukan.']);
