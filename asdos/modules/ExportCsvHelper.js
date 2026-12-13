/**
 * ExportCsvHelper.js
 * Standar Export Excel (CSV) bersih:
 * - UTF-8 BOM (\uFEFF) agar langsung terbaca rapi di Microsoft Excel Windows/Mac
 * - Proper RFC-4180 quote escaping
 * - Format teks Excel (="...") untuk NIM, NIDN, dan Tanggal Lahir (anti notasi ilmiah 2,40E+09 & anti hilang angka 0)
 * - Kolom lengkap & dinamis mengikuti bobot persentase rubrik aktif (tanpa kolom tombol aksi UI)
 * - Penamaan file deskriptif otomatis
 */

import { evaluateStudent } from './GradeCalculationHelper.js';

function todayStamp() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function cleanSlug(str) {
  return String(str || 'Semua').replace(/\s+/g, '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function csvCell(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

/** Paksa Excel memperlakukan kode angka panjang (NIM/NIDN/Tanggal Lahir) sebagai teks */
function excelText(val) {
  const s = String(val ?? '').trim();
  if (!s) return '""';
  return `"=""${s.replace(/"/g, '""')}"""`;
}

function triggerCsvDownload(headers, rows, filename) {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.join(','))];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function exportGradesCsv(students, weights, scopeTag = 'Semua') {
  const headers = [
    'No',
    'NIM',
    'Nama Lengkap',
    'Angkatan',
    'Kelas',
    `Fungsionalitas & Fitur (${weights.func}%)`,
    `Struktur Kode & Arsitektur (${weights.code}%)`,
    `UI/UX & Penanganan Error (${weights.ui}%)`,
    `Dokumentasi, Git & Demo (${weights.doc}%)`,
    'Nilai Akhir',
    'Huruf Mutu',
    'Bobot Mutu',
    'Predikat',
  ];

  const rows = students.map((s, idx) => {
    const r = s.rubric || { func: 0, code: 0, ui: 0, doc: 0 };
    const ev = evaluateStudent(s, weights);
    return [
      csvCell(idx + 1),
      excelText(s.nim),
      csvCell(s.nama),
      csvCell(s.angkatan),
      csvCell(s.kelas),
      csvCell(r.func),
      csvCell(r.code),
      csvCell(r.ui),
      csvCell(r.doc),
      csvCell(ev.nilaiFormatted),
      csvCell(ev.huruf),
      csvCell(ev.bobotFormatted),
      csvCell(ev.predikat),
    ];
  });

  const filename = `Rekap_Nilai_${cleanSlug(scopeTag)}_${todayStamp()}.csv`;
  return triggerCsvDownload(headers, rows, filename);
}

export function exportStudentsCsv(students, weights, scopeTag = 'Semua') {
  const headers = ['No', 'NIM', 'Nama Lengkap', 'Angkatan', 'Kelas', 'Tanggal Lahir (SIA)', 'Kehadiran (%)', 'Nilai Akhir', 'Huruf Mutu', 'Predikat', 'GitHub', 'Catatan'];
  const rows = students.map((s, idx) => {
    const ev = evaluateStudent(s, weights);
    return [
      csvCell(idx + 1),
      excelText(s.nim),
      csvCell(s.nama),
      csvCell(s.angkatan),
      csvCell(s.kelas),
      excelText(s.tgl_lahir || ''),
      csvCell(s.hadirPct ?? 0),
      csvCell(ev.nilaiFormatted),
      csvCell(ev.huruf),
      csvCell(ev.predikat),
      csvCell(s.github || ''),
      csvCell(s.catatan || ''),
    ];
  });
  return triggerCsvDownload(headers, rows, `Data_Mahasiswa_${cleanSlug(scopeTag)}_${todayStamp()}.csv`);
}

export function exportDosenCsv(dosen, classes, students) {
  const headers = ['No', 'NIDN', 'Nama Lengkap & Gelar', 'Program Studi', 'Bidang Keahlian', 'Tanggal Lahir (SIA)', 'Email', 'Jumlah Kelas', 'Total Mahasiswa'];
  const rows = dosen.map((d, idx) => {
    const myClasses = classes.filter((c) => c.dosenNip === d.nip);
    const totalStu = myClasses.reduce((sum, c) => sum + students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas).length, 0);
    return [
      csvCell(idx + 1),
      excelText(d.nip),
      csvCell(d.nama),
      csvCell(d.prodi),
      csvCell(d.bidang || ''),
      excelText(d.tgl_lahir || ''),
      csvCell(d.email || ''),
      csvCell(myClasses.length),
      csvCell(totalStu),
    ];
  });
  return triggerCsvDownload(headers, rows, `Data_Dosen_${todayStamp()}.csv`);
}

export function exportAccountsCsv(accounts, scopeTag = 'AdminMaster') {
  const headers = ['No', 'NIM / NIDN / Username', 'Nama Lengkap', 'Program Studi', 'Role', 'Angkatan', 'Kelas', 'Tanggal Lahir (SIA)', 'Password', 'Sumber Akun'];
  const rows = accounts.map((u, idx) => [
    csvCell(idx + 1),
    excelText(u.username),
    csvCell(u.nama),
    csvCell(u.prodi || ''),
    csvCell(String(u.role || '').toUpperCase()),
    csvCell(u.angkatan || '-'),
    csvCell(u.kelas || '-'),
    excelText(u.tgl_lahir || ''),
    excelText(u.password || ''),
    csvCell(u.dibuat_oleh || 'Admin Master'),
  ]);
  return triggerCsvDownload(headers, rows, `Data_Akun_${cleanSlug(scopeTag)}_${todayStamp()}.csv`);
}

export function exportSwotCsv(swotItems, scopeTag = 'Global') {
  const quadName = { S: 'Strengths', W: 'Weaknesses', O: 'Opportunities', T: 'Threats' };
  const headers = ['No', 'Kuadran', 'Cakupan Entitas', 'Judul Poin', 'Uraian & Strategi', 'Bobot Prioritas (1-5)', 'Tag Referensi'];
  const rows = swotItems.map((it, idx) => [
    csvCell(idx + 1),
    csvCell(quadName[it.quadrant] || it.quadrant),
    csvCell(it.scope),
    csvCell(it.title),
    csvCell(it.desc),
    csvCell(it.weight),
    csvCell(it.tag || ''),
  ]);
  return triggerCsvDownload(headers, rows, `Analisis_SWOT_${cleanSlug(scopeTag)}_${todayStamp()}.csv`);
}
