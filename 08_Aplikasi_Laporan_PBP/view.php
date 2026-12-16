<?php
declare(strict_types=1);

/**
 * Pratinjau & Cetak ISO A4 Baca-Saja (Khusus Tautan WhatsApp untuk Dr. Sugiyanto, M.Kom.)
 * Dilindungi kunci rahasia per laporan (?id=...&k=...) — tidak membuka akses ke dashboard privat Adin.
 */
date_default_timezone_set('Asia/Jakarta');

$reportsPath = __DIR__ . '/data/reports.json';
$id  = trim((string)($_GET['id'] ?? ''));
$key = trim((string)($_GET['k'] ?? ''));

$reports = [];
if (is_file($reportsPath)) {
    $raw = ltrim((string)file_get_contents($reportsPath), "\xEF\xBB\xBF");
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        $reports = $decoded;
    }
}

$rep = null;
foreach ($reports as $r) {
    if (($r['id'] ?? '') === $id && $key !== '' && hash_equals((string)($r['share_key'] ?? ''), $key)) {
        $rep = $r;
        break;
    }
}

function e(?string $v): string {
    return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
}

if ($rep === null) {
    http_response_code(404);
    echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tautan Laporan Tidak Valid</title>'
       . '<style>body{font-family:Segoe UI,Arial,sans-serif;background:#F8FAFC;color:#0F172A;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}'
       . '.box{background:#fff;border:1px solid #E2E8F0;border-top:4px solid #991B1B;border-radius:12px;max-width:440px;padding:28px;text-align:center;box-shadow:0 10px 25px rgba(15,23,42,.06)}'
       . 'h1{font-size:18px;margin:0 0 8px;color:#991B1B}p{color:#475569;font-size:14px;line-height:1.5;margin:0}</style></head>'
       . '<body><div class="box"><h1>Laporan Tidak Ditemukan</h1><p>Tautan laporan ini tidak valid, sudah dihapus, atau memerlukan kunci akses resmi dari pesan WhatsApp Asisten Dosen.</p></div></body></html>';
    exit;
}

$photos = is_array($rep['photos'] ?? null) ? $rep['photos'] : [];
$docs   = is_array($rep['docs']   ?? null) ? $rep['docs']   : [];
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($rep['id']) ?> — Laporan Praktikum PBP UMC</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font-family: "Segoe UI", Inter, Arial, sans-serif; background: #F1F5F9; color: #0F172A; }
    .topbar {
      background: #991B1B; color: #fff; padding: 12px 20px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
    }
    .topbar strong { font-size: 14px; }
    .btn {
      background: #fff; color: #991B1B; border: none; padding: 8px 14px; border-radius: 8px;
      font-weight: 700; font-size: 13px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
    }
    .sheet {
      background: #fff; max-width: 210mm; margin: 20px auto; padding: 16mm 16mm 18mm;
      border-radius: 10px; box-shadow: 0 12px 30px rgba(15,23,42,.08);
    }
    .kop { display: flex; align-items: center; gap: 14px; padding-bottom: 10px; border-bottom: 3px solid #991B1B; margin-bottom: 14px; }
    .kop img { width: 58px; height: 58px; object-fit: contain; }
    .kop-t { flex: 1; text-align: center; }
    .kop-u { font-size: 15px; font-weight: 800; color: #991B1B; }
    .kop-f { font-size: 12px; font-weight: 700; color: #1E293B; }
    .kop-a { font-size: 10px; color: #475569; margin-top: 2px; }
    .title-box { background: #FEF2F2; border-left: 4px solid #991B1B; padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; }
    .title-box h1 { margin: 0; font-size: 15px; color: #7F1D1D; }
    .title-box .meta-id { font-size: 11px; color: #475569; font-family: Consolas, monospace; margin-top: 3px; }
    table.info { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 14px; }
    table.info td { border: 1px solid #CBD5E1; padding: 6px 10px; vertical-align: top; }
    table.info td.k { width: 28%; background: #F8FAFC; font-weight: 700; color: #1E293B; }
    h2 { font-size: 13px; color: #991B1B; border-bottom: 1.5px solid #E2E8F0; padding-bottom: 4px; margin: 14px 0 8px; }
    .prose { font-size: 13px; line-height: 1.55; white-space: pre-wrap; color: #1E293B; }
    .photo-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 8px; }
    .photo-card { border: 1px solid #CBD5E1; border-radius: 8px; overflow: hidden; break-inside: avoid; }
    .photo-card img { width: 100%; height: 185px; object-fit: cover; display: block; }
    .photo-card .cap { padding: 6px 8px; font-size: 11px; color: #475569; background: #F8FAFC; display: flex; justify-content: space-between; }
    .doc-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
    .doc-item {
      display: flex; justify-content: space-between; align-items: center; gap: 10px;
      border: 1px solid #CBD5E1; border-radius: 8px; padding: 9px 12px; background: #F8FAFC;
    }
    .doc-item a { color: #991B1B; font-weight: 700; text-decoration: none; font-size: 12.5px; }
    .sig { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 26px; text-align: center; font-size: 12.5px; break-inside: avoid; }
    .sig .gap { height: 54px; }
    .sig .nm { font-weight: 800; text-decoration: underline; }
    .sig .id { font-family: Consolas, monospace; font-size: 11.5px; color: #475569; }
    @media (max-width: 640px) {
      .sheet { margin: 10px; padding: 16px; }
      .photo-grid { grid-template-columns: 1fr; }
    }
    @media print {
      body { background: #fff; }
      .topbar, .no-print { display: none !important; }
      .sheet { box-shadow: none; margin: 0; padding: 0; max-width: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="topbar">
    <strong>Pratinjau Resmi Laporan Praktikum PBP — UMC</strong>
    <button class="btn" onclick="window.print()">🖨️ Cetak / Simpan PDF (A4)</button>
  </div>
  <div class="sheet">
    <div class="kop">
      <img src="logo-umc.png" alt="Logo UMC">
      <div class="kop-t">
        <div class="kop-u">UNIVERSITAS MUHAMMADIYAH CIREBON</div>
        <div class="kop-f">FAKULTAS TEKNIK — PROGRAM STUDI S1 TEKNIK INFORMATIKA</div>
        <div class="kop-a">Berita Acara &amp; Laporan Pelaksanaan Praktikum Pemrograman Berbasis Platform (PBP)</div>
      </div>
    </div>

    <div class="title-box">
      <h1><?= e($rep['judul']) ?></h1>
      <div class="meta-id">Kode Laporan: <?= e($rep['id']) ?> &bull; Diunggah: <?= e($rep['created_at']) ?> WIB</div>
    </div>

    <table class="info">
      <tr><td class="k">Dosen Pengampu</td><td><strong><?= e($rep['dosen_nama']) ?></strong> (NIDN. <?= e($rep['dosen_nidn']) ?>)</td></tr>
      <tr><td class="k">Asisten Dosen</td><td><strong><?= e($rep['asdos_nama']) ?></strong> (NIM. <?= e($rep['asdos_nim']) ?>)</td></tr>
      <tr><td class="k">Pertemuan / Platform</td><td><?= e($rep['pertemuan']) ?> &bull; <?= e($rep['platform']) ?></td></tr>
      <tr><td class="k">Kelas / Ruangan</td><td><strong><?= e($rep['kelas']) ?></strong> &bull; <?= e($rep['ruangan']) ?></td></tr>
      <tr><td class="k">Hari, Tanggal &amp; Jam</td><td><?= e($rep['hari']) ?>, <?= e($rep['tanggal']) ?> &bull; <?= e($rep['jam']) ?> WIB</td></tr>
      <tr><td class="k">Kehadiran &amp; Status</td><td><?= intval($rep['hadir']) ?> / <?= intval($rep['total_mhs']) ?> mahasiswa &bull; <strong><?= e($rep['status']) ?></strong></td></tr>
      <?php if (!empty($rep['repo_url'])): ?>
      <tr><td class="k">Tautan GitHub / Referensi</td><td><a href="<?= e($rep['repo_url']) ?>" target="_blank" rel="noopener"><?= e($rep['repo_url']) ?></a></td></tr>
      <?php endif; ?>
    </table>

    <h2>1. Keterangan &amp; Deskripsi Kegiatan</h2>
    <div class="prose"><?= e($rep['deskripsi']) ?></div>

    <?php if (!empty($rep['kendala'])): ?>
    <h2>2. Kendala Teknis &amp; Solusi di Laboratorium</h2>
    <div class="prose"><?= e($rep['kendala']) ?></div>
    <?php endif; ?>

    <?php if (count($photos) > 0): ?>
    <h2>Dokumentasi Foto (<?= count($photos) ?>)</h2>
    <div class="photo-grid">
      <?php foreach ($photos as $p): ?>
      <div class="photo-card">
        <a href="<?= e($p['path']) ?>" target="_blank" rel="noopener"><img src="<?= e($p['path']) ?>" alt="<?= e($p['original_name']) ?>"></a>
        <div class="cap"><span><?= e($p['original_name']) ?></span><span><?= e($p['size_human'] ?? '') ?></span></div>
      </div>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>

    <?php if (count($docs) > 0): ?>
    <h2>Dokumen Lampiran PDF / ZIP (<?= count($docs) ?>)</h2>
    <div class="doc-list">
      <?php foreach ($docs as $d): ?>
      <div class="doc-item">
        <span><strong><?= strtoupper(e($d['ext'] ?? 'FILE')) ?></strong> &mdash; <?= e($d['original_name']) ?> (<?= e($d['size_human'] ?? '') ?>)</span>
        <a href="<?= e($d['path']) ?>" target="_blank" download>Unduh Lampiran &darr;</a>
      </div>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>

    <div class="sig">
      <div>
        Mengetahui &amp; Menyetujui,<br><strong>Dosen Pengampu Mata Kuliah</strong>
        <div class="gap"></div>
        <div class="nm"><?= e($rep['dosen_nama']) ?></div>
        <div class="id">NIDN. <?= e($rep['dosen_nidn']) ?></div>
      </div>
      <div>
        Cirebon, <?= e($rep['tanggal']) ?><br><strong>Asisten Dosen PBP</strong>
        <div class="gap"></div>
        <div class="nm"><?= e($rep['asdos_nama']) ?></div>
        <div class="id">NIM. <?= e($rep['asdos_nim']) ?></div>
      </div>
    </div>
  </div>
</body>
</html>
