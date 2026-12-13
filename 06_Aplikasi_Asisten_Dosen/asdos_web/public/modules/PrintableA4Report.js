/**
 * PrintableA4Report.js
 * Pratinjau & Cetak Laporan A4 Resmi (Portrait / Landscape):
 * - Kop Laporan Resmi (Logo UMC, Judul, Metadata Filter Aktif, Ringkasan Bobot Rubrik, Total Data, Tanggal/Jam Cetak)
 * - Opsional sertakan grafik SVG high-DPI (dengan data labels langsung di grafik & break-inside: avoid)
 * - Tabel multi-halaman anti-terpotong (thead berulang di tiap halaman, cetak SELURUH baris sesuai filter)
 * - Legenda Skala Nilai A–E baku (85-100 s/d 0-39) & Blok Pengesahan Tanda Tangan Resmi
 */

import { GRADE_SCALE, evaluateStudent, escapeHtml } from './GradeCalculationHelper.js';
import {
  renderClassesBarChart,
  renderGradeDistChart,
  renderCompositionDonuts,
  renderDosenWorkloadChart,
  renderSwotSummaryChart,
} from './AnalyticsChartsSection.js';

function formatPrintDateTime() {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatSignatureDate() {
  return new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function renderGradeLegendBlock() {
  return `
    <div class="print-legend-box">
      <strong>Keterangan Skala Konversi Nilai Mutu Baku:</strong>
      <div class="print-legend-items tabular">
        ${GRADE_SCALE.map((g) => `<span><strong>${g.huruf}</strong> (${g.bobot.toFixed(2)}) : ${g.range} (${g.predikat})</span>`).join('')}
      </div>
    </div>
  `;
}

function renderSignatureBlock(signerName = 'Adin Nugraha', signerId = 'Asisten Dosen PBP — Semester 7') {
  return `
    <div class="signature-block">
      <div class="sig-col">
        <div>Mengetahui,<br />Dosen Pengampu Mata Kuliah</div>
        <div class="sig-gap"></div>
        <strong>Dr. H. Ahmad Fauzi, M.Kom.</strong>
        <div class="mono-sm">NIP. 198405122015041001</div>
      </div>
      <div class="sig-col">
        <div>Cirebon, ${formatSignatureDate()}<br />Dilaporkan oleh Asisten Dosen / Operator</div>
        <div class="sig-gap"></div>
        <strong>${escapeHtml(signerName)}</strong>
        <div class="mono-sm">${escapeHtml(signerId)}</div>
      </div>
    </div>
  `;
}

export function buildPrintableHtml(opts) {
  const {
    moduleType,
    orientation = 'landscape',
    includeCharts = true,
    filterDesc = 'Semua Data',
    weights,
    students = [],
    classes = [],
    dosen = [],
    accounts = [],
    swot = [],
    currentUser = null,
  } = opts;

  let title = 'LAPORAN REKAPITULASI PENILAIAN PRAKTIKUM';
  let totalCountLabel = `${students.length} Mahasiswa`;
  let bodyContent = '';
  let showGradeLegend = false;

  if (moduleType === 'dashboard') {
    title = 'LAPORAN DASHBOARD & ANALITIK PRAKTIKUM (3 ANGKATAN · 15 KELAS)';
    totalCountLabel = `${students.length} Mahasiswa · ${classes.length} Kelas · ${dosen.length} Dosen`;
    showGradeLegend = true;
    const chartsHtml = includeCharts
      ? `<div class="print-charts-grid">
          ${renderClassesBarChart(students)}
          ${renderGradeDistChart(students, weights, 'Semua', 'Semua', false)}
          ${renderCompositionDonuts(accounts, students)}
          ${renderDosenWorkloadChart(dosen, classes, students)}
        </div>`
      : '';

    const classRows = classes
      .map((c, idx) => {
        const list = students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas);
        const evals = list.map((s) => evaluateStudent(s, weights));
        const avg = list.length ? (evals.reduce((a, e) => a + e.nilaiAkhir, 0) / list.length).toFixed(2) : '0.00';
        const ip = list.length ? (evals.reduce((a, e) => a + e.bobot, 0) / list.length).toFixed(2) : '0.00';
        const cntA = evals.filter((e) => e.huruf === 'A').length;
        const cntE = evals.filter((e) => e.huruf === 'E').length;
        return `<tr>
          <td class="tabular">${idx + 1}</td>
          <td class="tabular">${c.angkatan}</td>
          <td>${escapeHtml(c.kelas)}</td>
          <td>${escapeHtml(c.dosenNama)}</td>
          <td class="mono-sm">${escapeHtml(c.dosenNip)}</td>
          <td class="tabular">${list.length}</td>
          <td class="tabular"><strong>${avg}</strong></td>
          <td class="tabular">${ip}</td>
          <td class="tabular">${cntA} / ${cntE}</td>
        </tr>`;
      })
      .join('');

    bodyContent = `
      ${chartsHtml}
      <h4 class="print-sec-title">Ringkasan Performa 15 Kelas (Angkatan 2024–2026)</h4>
      <table class="print-table">
        <thead>
          <tr><th>No</th><th>Angkatan</th><th>Kelas</th><th>Dosen Pengampu</th><th>NIP Dosen</th><th>Jml Mhs</th><th>Rata-rata</th><th>IP Kelas</th><th>A / E</th></tr>
        </thead>
        <tbody>${classRows}</tbody>
      </table>
    `;
  } else if (moduleType === 'grading' || moduleType === 'classes' || moduleType === 'students') {
    title = moduleType === 'students' ? 'LAPORAN DATA MAHASISWA & REKAP NILAI PRAKTIKUM' : 'LAPORAN REKAPITULASI NILAI PRAKTIKUM (RUBRIK FLEKSIBEL A–E)';
    totalCountLabel = `${students.length} Mahasiswa`;
    showGradeLegend = true;
    const chartsHtml = includeCharts ? `<div class="print-charts-single">${renderGradeDistChart(students, weights, 'Semua', 'Semua', false)}</div>` : '';
    const rows = students
      .map((s, idx) => {
        const r = s.rubric || { func: 0, code: 0, ui: 0, doc: 0 };
        const ev = evaluateStudent(s, weights);
        return `<tr>
          <td class="tabular">${idx + 1}</td>
          <td class="mono-sm">${escapeHtml(s.nim)}</td>
          <td>${escapeHtml(s.nama)}</td>
          <td class="tabular">${s.angkatan}</td>
          <td>${escapeHtml(s.kelas)}</td>
          <td class="tabular">${r.func}</td>
          <td class="tabular">${r.code}</td>
          <td class="tabular">${r.ui}</td>
          <td class="tabular">${r.doc}</td>
          <td class="tabular"><strong>${ev.nilaiFormatted}</strong></td>
          <td class="tabular"><strong>${ev.huruf}</strong></td>
          <td class="tabular">${ev.bobotFormatted}</td>
          <td>${ev.predikat}</td>
        </tr>`;
      })
      .join('');

    bodyContent = `
      ${chartsHtml}
      <table class="print-table">
        <thead>
          <tr>
            <th>No</th><th>NIM</th><th>Nama Lengkap</th><th>Angk.</th><th>Kelas</th>
            <th>Fungsi (${weights.func}%)</th><th>Kode (${weights.code}%)</th><th>UI/UX (${weights.ui}%)</th><th>Dok (${weights.doc}%)</th>
            <th>Akhir</th><th>Mutu</th><th>Bobot</th><th>Predikat</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="13" style="text-align:center;">Tidak ada data mahasiswa.</td></tr>'}</tbody>
      </table>
    `;
  } else if (moduleType === 'dosen') {
    title = 'LAPORAN DATA DOSEN PENGAMPU & BEBAN MENGAJAR';
    totalCountLabel = `${dosen.length} Dosen Pengampu`;
    const chartsHtml = includeCharts ? `<div class="print-charts-single">${renderDosenWorkloadChart(dosen, classes, students)}</div>` : '';
    const rows = dosen
      .map((d, idx) => {
        const myCls = classes.filter((c) => c.dosenNip === d.nip);
        const totalStu = myCls.reduce((sum, c) => sum + students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas).length, 0);
        const clsNames = myCls.map((c) => `${c.angkatan}-${c.kelas.replace('Kelas ', '')}`).join(', ') || '-';
        return `<tr>
          <td class="tabular">${idx + 1}</td>
          <td class="mono-sm">${escapeHtml(d.nip)}</td>
          <td><strong>${escapeHtml(d.nama)}</strong></td>
          <td>${escapeHtml(d.bidang || '-')}</td>
          <td>${escapeHtml(clsNames)}</td>
          <td class="tabular">${myCls.length}</td>
          <td class="tabular"><strong>${totalStu}</strong></td>
        </tr>`;
      })
      .join('');
    bodyContent = `
      ${chartsHtml}
      <table class="print-table">
        <thead><tr><th>No</th><th>NIP</th><th>Nama Dosen</th><th>Bidang Keahlian</th><th>Daftar Kelas Diampu</th><th>Jml Kelas</th><th>Total Mhs</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  } else if (moduleType === 'admin') {
    title = 'LAPORAN DAFTAR AKUN SISTEM — ADMIN MASTER SIA';
    totalCountLabel = `${accounts.length} Akun Terdaftar`;
    const chartsHtml = includeCharts ? `<div class="print-charts-single">${renderCompositionDonuts(accounts, students)}</div>` : '';
    const rows = accounts
      .map(
        (u, idx) => `<tr>
          <td class="tabular">${idx + 1}</td>
          <td class="mono-sm">${escapeHtml(u.username)}</td>
          <td><strong>${escapeHtml(u.nama)}</strong></td>
          <td>${escapeHtml(u.prodi || '-')}</td>
          <td>${escapeHtml(String(u.role || '').toUpperCase())}</td>
          <td class="mono-sm">${escapeHtml(u.tgl_lahir || '-')}</td>
          <td>${escapeHtml(u.dibuat_oleh || 'Admin Master')}</td>
        </tr>`
      )
      .join('');
    bodyContent = `
      ${chartsHtml}
      <table class="print-table">
        <thead><tr><th>No</th><th>NIM / NIP / Username</th><th>Nama Lengkap</th><th>Prodi / Unit</th><th>Role</th><th>Tgl Lahir (SIA)</th><th>Sumber Akun</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  } else if (moduleType === 'swot') {
    title = 'LAPORAN ANALISIS SWOT GLOBAL — PORTAL ASISTEN DOSEN PBP';
    totalCountLabel = `${swot.length} Poin Strategis SWOT`;
    const chartsHtml = includeCharts ? `<div class="print-charts-single">${renderSwotSummaryChart(swot, filterDesc)}</div>` : '';
    const quadMap = { S: 'Strengths (Kekuatan)', W: 'Weaknesses (Kelemahan)', O: 'Opportunities (Peluang)', T: 'Threats (Ancaman)' };
    const rows = swot
      .map(
        (it, idx) => `<tr>
          <td class="tabular">${idx + 1}</td>
          <td><strong>${quadMap[it.quadrant] || it.quadrant}</strong></td>
          <td>${escapeHtml(it.scope)}</td>
          <td><strong>${escapeHtml(it.title)}</strong></td>
          <td>${escapeHtml(it.desc)}</td>
          <td class="tabular">${it.weight}/5</td>
          <td>${escapeHtml(it.tag || '-')}</td>
        </tr>`
      )
      .join('');
    bodyContent = `
      ${chartsHtml}
      <table class="print-table">
        <thead><tr><th>No</th><th>Kuadran</th><th>Cakupan Entitas</th><th>Judul Poin</th><th>Uraian &amp; Strategi</th><th>Bobot</th><th>Tag</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  return `
    <div class="a4-print-doc orientation-${orientation}">
      <header class="print-kop">
        <img src="logo-umc.png" alt="Logo UMC" class="print-kop-logo" />
        <div class="print-kop-text">
          <div class="print-inst">UNIVERSITAS MUHAMMADIYAH CIREBON &bull; FAKULTAS TEKNIK</div>
          <h2>${title}</h2>
          <div class="print-sub">Portal Asisten Dosen — Pemrograman Berbasis Platform (Web, Mobile &amp; Visual)</div>
        </div>
      </header>

      <div class="print-meta-bar">
        <div><strong>Cakupan / Filter:</strong> ${escapeHtml(filterDesc)}</div>
        <div><strong>Total Data:</strong> <span class="tabular">${escapeHtml(totalCountLabel)}</span></div>
        <div><strong>Bobot Rubrik Aktif:</strong> <span class="tabular">Fungsi ${weights.func}% · Kode ${weights.code}% · UI/UX ${weights.ui}% · Dok ${weights.doc}%</span></div>
        <div><strong>Waktu Cetak:</strong> ${formatPrintDateTime()}</div>
      </div>

      ${bodyContent}
      ${showGradeLegend ? renderGradeLegendBlock() : ''}
      ${renderSignatureBlock(currentUser?.nama || 'Adin Nugraha', currentUser?.username ? `Akun: ${currentUser.username}` : 'Asisten Dosen PBP — Semester 7')}
    </div>
  `;
}

export function renderPrintPreviewModal(previewState, reportHtml) {
  if (!previewState || !previewState.open) return '';
  return `
    <div class="modal-backdrop no-print" data-close-print></div>
    <div class="print-preview-modal no-print" role="dialog" aria-modal="true" aria-label="Pratinjau Cetak Laporan A4">
      <div class="ppm-head">
        <div>
          <h3>Pratinjau Cetak Laporan A4</h3>
          <p class="muted-sm">Seluruh baris sesuai filter ditampilkan utuh. Pilih orientasi kertas dan opsi grafik sebelum mencetak.</p>
        </div>
        <div class="ppm-controls">
          <select id="ppScope" class="select-sm">
            <option value="active" ${previewState.scope === 'active' ? 'selected' : ''}>Sesuai Filter Aktif</option>
            <option value="all" ${previewState.scope === 'all' ? 'selected' : ''}>Semua Data (Lengkap)</option>
          </select>
          <select id="ppOrientation" class="select-sm">
            <option value="portrait" ${previewState.orientation === 'portrait' ? 'selected' : ''}>A4 Portrait</option>
            <option value="landscape" ${previewState.orientation === 'landscape' ? 'selected' : ''}>A4 Landscape</option>
          </select>
          <label class="chk-inline">
            <input type="checkbox" id="ppIncludeCharts" ${previewState.includeCharts ? 'checked' : ''} />
            Sertakan Grafik
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="btnTriggerBrowserPrint">🖨 Cetak / Simpan PDF</button>
          <button type="button" class="icon-close-btn" data-close-print>&times;</button>
        </div>
      </div>
      <div class="ppm-scroll">
        <div class="ppm-sheet-wrap orientation-${previewState.orientation}">
          ${reportHtml}
        </div>
      </div>
    </div>
  `;
}

export function applyDynamicPrintPageStyle(orientation = 'portrait') {
  let tag = document.getElementById('dynamicPrintPageStyle');
  if (!tag) {
    tag = document.createElement('style');
    tag.id = 'dynamicPrintPageStyle';
    document.head.appendChild(tag);
  }
  tag.textContent = `@media print { @page { size: A4 ${orientation}; margin: 15mm 15mm 18mm 15mm; } }`;
}
