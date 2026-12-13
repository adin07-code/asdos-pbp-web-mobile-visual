<?php
/**
 * CampusTask REST API — Versi Hostinger Shared Hosting (PHP 8.x + JSON Storage)
 * Disusun oleh: Adin Nugraha (adin.nugraha31@gmail.com)
 *
 * Mendukung endpoint identik dengan server Node.js:
 *   GET    /api/health
 *   GET    /api/tasks
 *   POST   /api/tasks
 *   PUT    /api/tasks/{id}
 *   DELETE /api/tasks/{id}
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
$dataFile = $dataDir . '/tasks.json';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

if (!file_exists($dataFile)) {
    $seed = [
        [
            'id' => 1,
            'judul' => 'Modul 1: Responsive Landing Page & DOM',
            'platform' => 'Web',
            'prioritas' => 'Tinggi',
            'status' => 'Selesai',
            'deadline' => '2026-09-18',
            'catatan' => 'HTML5 Semantik, CSS Grid/Flexbox, dan Event Handling JS'
        ],
        [
            'id' => 2,
            'judul' => 'Modul 2: REST API CRUD (Node.js / PHP)',
            'platform' => 'Web',
            'prioritas' => 'Tinggi',
            'status' => 'Proses',
            'deadline' => '2026-10-02',
            'catatan' => 'Endpoint GET/POST/PUT/DELETE dengan penyimpanan JSON'
        ],
        [
            'id' => 3,
            'judul' => 'Modul 3: UI Material 3 & Navigasi Flutter',
            'platform' => 'Mobile',
            'prioritas' => 'Sedang',
            'status' => 'Proses',
            'deadline' => '2026-10-23',
            'catatan' => 'StatefulWidget, ListView.builder, dan konsumsi REST API'
        ],
        [
            'id' => 4,
            'judul' => 'Modul 4: Aplikasi Desktop GUI & Export CSV',
            'platform' => 'Visual',
            'prioritas' => 'Sedang',
            'status' => 'Belum Mulai',
            'deadline' => '2026-11-13',
            'catatan' => 'Python Tkinter ttk Treeview, validasi form, dan sinkronisasi API'
        ]
    ];
    file_put_contents($dataFile, json_encode($seed, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}

function readTasks(string $file): array {
    $raw = @file_get_contents($file);
    $decoded = json_decode($raw ?: '[]', true);
    return is_array($decoded) ? $decoded : [];
}

function writeTasks(string $file, array $tasks): void {
    file_put_contents($file, json_encode(array_values($tasks), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function sendJson(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$route = $_GET['route'] ?? '';
$route = trim($route, '/');

// GET /api/health
if ($route === 'health' && $method === 'GET') {
    sendJson(200, [
        'status' => 'ok',
        'service' => 'CampusTask Multi-Platform API (Hostinger PHP)',
        'timestamp' => gmdate('c'),
    ]);
}

// GET /api/tasks & POST /api/tasks
if ($route === 'tasks' || $route === '') {
    if ($method === 'GET') {
        $tasks = readTasks($dataFile);
        $platform = $_GET['platform'] ?? null;
        $status = $_GET['status'] ?? null;

        if ($platform && $platform !== 'Semua') {
            $tasks = array_values(array_filter($tasks, fn($t) => strcasecmp($t['platform'] ?? '', $platform) === 0));
        }
        if ($status && $status !== 'Semua') {
            $tasks = array_values(array_filter($tasks, fn($t) => strcasecmp($t['status'] ?? '', $status) === 0));
        }
        sendJson(200, ['total' => count($tasks), 'data' => $tasks]);
    }

    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body) || empty(trim($body['judul'] ?? ''))) {
            sendJson(400, ['error' => 'Field "judul" wajib diisi.']);
        }
        $tasks = readTasks($dataFile);
        $maxId = 0;
        foreach ($tasks as $t) {
            if (($t['id'] ?? 0) > $maxId) $maxId = (int)$t['id'];
        }
        $validPlatforms = ['Web', 'Mobile', 'Visual'];
        $validPriorities = ['Tinggi', 'Sedang', 'Rendah'];
        $validStatuses = ['Belum Mulai', 'Proses', 'Selesai'];

        $newTask = [
            'id' => $maxId + 1,
            'judul' => trim($body['judul']),
            'platform' => in_array($body['platform'] ?? '', $validPlatforms, true) ? $body['platform'] : 'Web',
            'prioritas' => in_array($body['prioritas'] ?? '', $validPriorities, true) ? $body['prioritas'] : 'Sedang',
            'status' => in_array($body['status'] ?? '', $validStatuses, true) ? $body['status'] : 'Belum Mulai',
            'deadline' => !empty($body['deadline']) ? $body['deadline'] : date('Y-m-d'),
            'catatan' => trim($body['catatan'] ?? ''),
        ];
        $tasks[] = $newTask;
        writeTasks($dataFile, $tasks);
        sendJson(201, ['message' => 'Tugas berhasil ditambahkan', 'data' => $newTask]);
    }
}

// PUT / PATCH / DELETE /api/tasks/{id}
if (preg_match('#^tasks/(\d+)$#', $route, $m)) {
    $id = (int)$m[1];
    $tasks = readTasks($dataFile);
    $foundIdx = -1;
    foreach ($tasks as $idx => $t) {
        if ((int)($t['id'] ?? 0) === $id) {
            $foundIdx = $idx;
            break;
        }
    }
    if ($foundIdx === -1) {
        sendJson(404, ['error' => "Tugas dengan ID $id tidak ditemukan."]);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!is_array($body)) {
            sendJson(400, ['error' => 'Format JSON tidak valid.']);
        }
        $current = $tasks[$foundIdx];
        $validPlatforms = ['Web', 'Mobile', 'Visual'];
        $validPriorities = ['Tinggi', 'Sedang', 'Rendah'];
        $validStatuses = ['Belum Mulai', 'Proses', 'Selesai'];

        if (isset($body['judul'])) $current['judul'] = trim((string)$body['judul']);
        if (isset($body['platform']) && in_array($body['platform'], $validPlatforms, true)) $current['platform'] = $body['platform'];
        if (isset($body['prioritas']) && in_array($body['prioritas'], $validPriorities, true)) $current['prioritas'] = $body['prioritas'];
        if (isset($body['status']) && in_array($body['status'], $validStatuses, true)) $current['status'] = $body['status'];
        if (isset($body['deadline'])) $current['deadline'] = (string)$body['deadline'];
        if (isset($body['catatan'])) $current['catatan'] = trim((string)$body['catatan']);

        $tasks[$foundIdx] = $current;
        writeTasks($dataFile, $tasks);
        sendJson(200, ['message' => 'Tugas berhasil diperbarui', 'data' => $current]);
    }

    if ($method === 'DELETE') {
        $removed = $tasks[$foundIdx];
        array_splice($tasks, $foundIdx, 1);
        writeTasks($dataFile, $tasks);
        sendJson(200, ['message' => 'Tugas berhasil dihapus', 'data' => $removed]);
    }
}

sendJson(404, ['error' => 'Endpoint tidak ditemukan.']);
