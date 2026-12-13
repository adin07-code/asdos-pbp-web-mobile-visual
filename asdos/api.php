<?php
/**
 * AsdosHub PBP API — Hostinger Shared Hosting (PHP 8.x + JSON Storage)
 * Portal Operasional Asisten Dosen — Adin Nugraha (adin.nugraha31@gmail.com)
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
if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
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
    echo json_encode(['message' => 'Database AsdosHub berhasil disimpan.', 'status' => 'ok']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
