/**
 * KpiSummaryGrid.js
 * 4 Kartu KPI Akademik Utama (tabular-nums, responsif, bersih).
 */

import { evaluateStudent, convertScoreToGrade, gradeBadgeClass } from './GradeCalculationHelper.js';

export function renderKpiSummaryGrid({ students, classes, dosen, accounts, weights }) {
  const totalStu = students.length;
  const c24 = students.filter((s) => String(s.angkatan) === '2024').length;
  const c25 = students.filter((s) => String(s.angkatan) === '2025').length;
  const c26 = students.filter((s) => String(s.angkatan) === '2026').length;

  const evals = students.map((s) => evaluateStudent(s, weights));
  const avgScore = totalStu ? evals.reduce((acc, e) => acc + e.nilaiAkhir, 0) / totalStu : 0;
  const avgIp = totalStu ? evals.reduce((acc, e) => acc + e.bobot, 0) / totalStu : 0;
  const avgGrade = convertScoreToGrade(avgScore);
  const avgPerClass = classes.length ? Math.round(totalStu / classes.length) : 0;

  return `
    <div class="kpi-grid-4">
      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Total Mahasiswa</span>
          <span class="kpi-icon kpi-ico-blue">👥</span>
        </div>
        <div class="kpi-value tabular">${totalStu.toLocaleString('id-ID')}</div>
        <div class="kpi-foot">
          <span class="badge badge-ang-2024">24: ${c24}</span>
          <span class="badge badge-ang-2025">25: ${c25}</span>
          <span class="badge badge-ang-2026">26: ${c26}</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Total Kelas Aktif</span>
          <span class="kpi-icon kpi-ico-emerald">🏫</span>
        </div>
        <div class="kpi-value tabular">${classes.length} <small class="kpi-unit">Kelas</small></div>
        <div class="kpi-foot muted-sm">3 Angkatan (2024–2026) · Rata-rata <strong class="tabular">${avgPerClass}</strong> mhs/kelas</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Rata-rata Nilai &amp; IP Mutu</span>
          <span class="kpi-icon kpi-ico-amber">📊</span>
        </div>
        <div class="kpi-value tabular">
          ${avgScore.toFixed(2)}
          <span class="badge ${gradeBadgeClass(avgGrade.huruf)}" style="font-size:0.78rem;vertical-align:middle;">${avgGrade.huruf}</span>
        </div>
        <div class="kpi-foot muted-sm">IP Rata-rata <strong class="tabular">${avgIp.toFixed(2)}</strong> / 4.00 · ${avgGrade.predikat}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Dosen &amp; Akun Master</span>
          <span class="kpi-icon kpi-ico-indigo">🔐</span>
        </div>
        <div class="kpi-value tabular">${dosen.length} <small class="kpi-unit">Dosen</small></div>
        <div class="kpi-foot muted-sm"><strong class="tabular">${accounts.length.toLocaleString('id-ID')}</strong> total akun di Admin Master</div>
      </div>
    </div>
  `;
}
