<?php
declare(strict_types=1);

/**
 * Pratinjau & Cetak ISO A4 Baca-Saja (Tautan WhatsApp untuk Dr. Sugiyanto, M.Kom. & Preview di PWA)
 */
date_default_timezone_set('Asia/Jakarta');

$reportsPath = is_file(__DIR__ . '/storage/reports.json')
    ? __DIR__ . '/storage/reports.json'
    : __DIR__ . '/data/reports.json';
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
       . '<style>body{font-family:-apple-system,Segoe UI,Arial,sans-serif;background:#F3F5F9;color:#0F172A;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}'
       . '.box{background:#fff;border:1px solid #E2E8F0;border-top:4px solid #991B1B;border-radius:14px;max-width:420px;width:100%;padding:24px;text-align:center;box-shadow:0 10px 25px rgba(15,23,42,.06)}'
       . 'h1{font-size:17px;margin:0 0 8px;color:#991B1B}p{color:#475569;font-size:13.5px;line-height:1.5;margin:0 0 14px}'
       . 'a{display:inline-block;background:#991B1B;color:#fff;padding:9px 16px;border-radius:10px;text-decoration:none;font-weight:700;font-size:13px}</style></head>'
       . '<body><div class="box"><h1>Laporan Tidak Ditemukan</h1><p>Tautan laporan tidak valid atau laporan sudah dihapus.</p><a href="./">&larr; Kembali ke Aplikasi</a></div></body></html>';
    exit;
}

$photos = is_array($rep['photos'] ?? null) ? $rep['photos'] : [];
$docs   = is_array($rep['docs']   ?? null) ? $rep['docs']   : [];
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#991B1B">
  <title><?= e($rep['id']) ?> — Laporan Praktikum PBP UMC</title>
  <link rel="icon" type="image/png" href="logo-umc.png">
  <style>
    @page { size: A4 portrait; margin: 12mm 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      max-width: 100%;
      overflow-x: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #F3F5F9;
      color: #0F172A;
      line-height: 1.45;
    }

    /* TOPBAR RESPONSIF & RAMAH PWA/APK */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: linear-gradient(135deg, #991B1B 0%, #7F1D1D 100%);
      color: #FFFFFF;
      padding: calc(10px + env(safe-area-inset-top)) 14px 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      box-shadow: 0 4px 14px rgba(127, 29, 29, 0.22);
    }
    .tb-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .tb-title {
      font-size: 13.5px;
      font-weight: 800;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .btn {
      background: #FFFFFF;
      color: #991B1B;
      border: none;
      padding: 7px 12px;
      border-radius: 9px;
      font-weight: 700;
      font-size: 12.5px;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .btn-back {
      background: rgba(255, 255, 255, 0.16);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.3);
    }

    /* SHEET KERTAS A4 RESPONSIF ANTI-OVERFLOW */
    .sheet-wrap {
      width: 100%;
      max-width: 210mm;
      margin: 14px auto 28px;
      padding: 0 10px;
    }
    .sheet {
      background: #FFFFFF;
      width: 100%;
      padding: 18px 16px 22px;
      border-radius: 14px;
      border: 1px solid #E2E8F0;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
      overflow: hidden;
    }

    .kop {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-bottom: 10px;
      border-bottom: 2.5px solid #991B1B;
      margin-bottom: 12px;
    }
    .kop img { width: 46px; height: 46px; object-fit: contain; flex-shrink: 0; }
    .kop-t { flex: 1; text-align: center; min-width: 0; }
    .kop-u { font-size: 13px; font-weight: 800; color: #991B1B; line-height: 1.2; }
    .kop-f { font-size: 10.5px; font-weight: 700; color: #1E293B; margin-top: 2px; }
    .kop-a { font-size: 9.5px; color: #475569; margin-top: 2px; }

    .title-box {
      background: #FEF2F2;
      border: 1px solid #FECACA;
      border-left: 4px solid #991B1B;
      padding: 10px 12px;
      border-radius: 8px;
      margin-bottom: 12px;
    }
    .title-box h1 {
      margin: 0;
      font-size: 14.5px;
      color: #7F1D1D;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .title-box .meta-id {
      font-size: 10.5px;
      color: #475569;
      font-family: ui-monospace, Consolas, monospace;
      margin-top: 3px;
      overflow-wrap: anywhere;
    }

    table.info {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      font-size: 12px;
      margin-bottom: 12px;
    }
    table.info td {
      border: 1px solid #CBD5E1;
      padding: 6px 8px;
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    table.info td.k {
      width: 34%;
      background: #F8FAFC;
      font-weight: 700;
      color: #1E293B;
    }
    table.info a { color: #2563EB; overflow-wrap: anywhere; word-break: break-all; }

    h2 {
      font-size: 12.5px;
      font-weight: 800;
      color: #991B1B;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 4px;
      margin: 14px 0 8px;
    }
    .prose {
      font-size: 12.5px;
      line-height: 1.55;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
      color: #1E293B;
    }

    /* FOTO RESPONSIF */
    .photo-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
      margin-top: 8px;
    }
    .photo-card {
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      overflow: hidden;
      background: #F8FAFC;
      break-inside: avoid;
      width: 100%;
    }
    .photo-card img {
      width: 100%;
      max-height: 280px;
      object-fit: contain;
      background: #F1F5F9;
      display: block;
    }
    .photo-card .cap {
      padding: 7px 10px;
      font-size: 11px;
      color: #475569;
      background: #FFFFFF;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .photo-card .cap .fname {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }
    .photo-card .cap .fsize { flex-shrink: 0; font-family: ui-monospace, Consolas, monospace; }

    /* DOKUMEN PDF/ZIP ANTI-OVERFLOW */
    .doc-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
    .doc-item {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      padding: 10px 12px;
      background: #F8FAFC;
      width: 100%;
      overflow: hidden;
    }
    .doc-meta {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      min-width: 0;
      font-size: 12px;
      color: #1E293B;
    }
    .doc-ext {
      flex-shrink: 0;
      background: #FEE2E2;
      color: #991B1B;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 6px;
      text-transform: uppercase;
      margin-top: 1px;
    }
    .doc-ext.zip { background: #FEF3C7; color: #92400E; }
    .doc-name {
      min-width: 0;
      flex: 1;
      font-weight: 700;
      overflow-wrap: anywhere;
      word-break: break-all;
      line-height: 1.35;
    }
    .doc-size { display: block; font-size: 11px; font-weight: 500; color: #64748B; margin-top: 2px; }
    .doc-dl-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: #991B1B;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 700;
      font-size: 12px;
      padding: 8px 12px;
      border-radius: 8px;
      text-align: center;
    }

    /* TANDA TANGAN RAPI DI MOBILE & CETAK */
    .sig {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px dashed #E2E8F0;
      text-align: center;
      font-size: 11px;
      break-inside: avoid;
    }
    .sig > div { min-width: 0; overflow-wrap: break-word; }
    .sig .gap { height: 44px; }
    .sig .nm { font-weight: 800; text-decoration: underline; font-size: 11.5px; }
    .sig .id { font-family: ui-monospace, Consolas, monospace; font-size: 10.5px; color: #475569; margin-top: 2px; }

    @media (min-width: 640px) {
      .sheet-wrap { margin: 20px auto 32px; padding: 0 16px; }
      .sheet { padding: 14mm 16mm 18mm; }
      .kop img { width: 58px; height: 58px; }
      .kop-u { font-size: 15px; }
      .kop-f { font-size: 12px; }
      .kop-a { font-size: 10.5px; }
      table.info { font-size: 12.5px; }
      table.info td.k { width: 28%; }
      .photo-grid { grid-template-columns: repeat(2, 1fr); }
      .doc-item { flex-direction: row; align-items: center; justify-content: space-between; }
      .doc-dl-btn { flex-shrink: 0; }
      .sig { font-size: 12.5px; gap: 24px; }
      .sig .nm { font-size: 13px; }
      .sig .gap { height: 54px; }
    }

    @media print {
      body { background: #FFFFFF; }
      .topbar, .no-print, .doc-dl-btn { display: none !important; }
      .sheet-wrap { margin: 0; padding: 0; max-width: none; }
      .sheet { box-shadow: none; border: none; border-radius: 0; padding: 0; }
      .photo-grid { grid-template-columns: repeat(2, 1fr); }
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="tb-left">
      <a href="./" class="btn btn-back" onclick="if(history.length>1){history.back();return false;}">&larr; Kembali</a>
      <span class="tb-title">Pratinjau Laporan A4</span>
    </div>
    <button class="btn" onclick="window.print()">🖨️ Cetak PDF</button>
  </div>

  <div class="sheet-wrap">
    <div class="sheet">
      <div class="kop">
        <img src="logo-umc.png" alt="Logo UMC">
        <div class="kop-t">
          <div class="kop-u">UNIVERSITAS MUHAMMADIYAH CIREBON</div>
          <div class="kop-f">FAKULTAS TEKNIK — PRODI S1 TEKNIK INFORMATIKA</div>
          <div class="kop-a">Berita Acara &amp; Laporan Praktikum Pemrograman Berbasis Platform (PBP)</div>
        </div>
      </div>

      <div class="title-box">
        <h1><?= e($rep['judul']) ?></h1>
        <div class="meta-id">Kode: <?= e($rep['id']) ?> &bull; <?= e($rep['created_at']) ?> WIB</div>
      </div>

      <table class="info">
        <tr><td class="k">Dosen Pengampu</td><td><strong><?= e($rep['dosen_nama']) ?></strong><br><span style="font-size:11px;color:#475569;">NIDN. <?= e($rep['dosen_nidn']) ?></span></td></tr>
        <tr><td class="k">Asisten Dosen</td><td><strong><?= e($rep['asdos_nama']) ?></strong><br><span style="font-size:11px;color:#475569;">NIM. <?= e($rep['asdos_nim']) ?></span></td></tr>
        <tr><td class="k">Pertemuan / Topik</td><td><?= e($rep['pertemuan']) ?> &bull; <?= e($rep['platform']) ?></td></tr>
        <tr><td class="k">Kelas / Ruangan</td><td><strong><?= e($rep['kelas']) ?></strong> &bull; <?= e($rep['ruangan']) ?></td></tr>
        <tr><td class="k">Hari, Tgl &amp; Jam</td><td><?= e($rep['hari']) ?>, <?= e($rep['tanggal']) ?><br><?= e($rep['jam']) ?> WIB</td></tr>
        <tr><td class="k">Kehadiran &amp; Status</td><td><?= intval($rep['hadir']) ?> / <?= intval($rep['total_mhs']) ?> mahasiswa &bull; <strong><?= e($rep['status']) ?></strong></td></tr>
        <?php if (!empty($rep['repo_url'])): ?>
        <tr><td class="k">Link GitHub</td><td><a href="<?= e($rep['repo_url']) ?>" target="_blank" rel="noopener"><?= e($rep['repo_url']) ?></a></td></tr>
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
          <div class="cap">
            <span class="fname"><?= e($p['original_name']) ?></span>
            <span class="fsize"><?= e($p['size_human'] ?? '') ?></span>
          </div>
        </div>
        <?php endforeach; ?>
      </div>
      <?php endif; ?>

      <?php if (count($docs) > 0): ?>
      <h2>Dokumen Lampiran PDF / ZIP (<?= count($docs) ?>)</h2>
      <div class="doc-list">
        <?php foreach ($docs as $d):
          $ext = strtolower((string)($d['ext'] ?? 'file'));
          $eCls = ($ext === 'zip' || $ext === 'rar') ? 'zip' : '';
        ?>
        <div class="doc-item">
          <div class="doc-meta">
            <span class="doc-ext <?= $eCls ?>"><?= e($ext) ?></span>
            <div class="doc-name">
              <?= e($d['original_name']) ?>
              <span class="doc-size"><?= e($d['size_human'] ?? '') ?></span>
            </div>
          </div>
          <a class="doc-dl-btn" href="<?= e($d['path']) ?>" target="_blank" download>⬇️ Unduh Lampiran</a>
        </div>
        <?php endforeach; ?>
      </div>
      <?php endif; ?>

      <div class="sig">
        <div>
          Mengetahui &amp; Menyetujui,<br><strong>Dosen Pengampu</strong>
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
  </div>
</body>
</html>
