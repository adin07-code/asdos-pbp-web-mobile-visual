/**
 * ClassCard.js
 * Navigasi 3 Angkatan (2024, 2025, 2026) x 5 Kelas (15 Kelas total)
 * dengan Segmented Control Angkatan + Card Grid informatif (kapasitas 30–50, rata-rata, IP, dosen).
 */

import { evaluateStudent, convertScoreToGrade, angkatanBadgeClass, gradeBadgeClass, escapeHtml } from './GradeCalculationHelper.js';
import { ANGKATAN_LIST } from './SeedDataGenerator.js';

export function renderAngkatanSegmented(activeAngkatan, students) {
  const tabs = [
    { key: 'Semua', label: 'Semua Angkatan', count: students.length },
    ...ANGKATAN_LIST.map((a) => ({
      key: a,
      label: `Angkatan ${a}`,
      count: students.filter((s) => String(s.angkatan) === a).length,
    })),
  ];

  return `
    <div class="seg-control" role="tablist" aria-label="Filter Angkatan">
      ${tabs
        .map(
          (t) => `
          <button type="button" class="seg-btn ${activeAngkatan === t.key ? 'active' : ''}" data-seg-ang="${t.key}">
            <span>${t.label}</span>
            <span class="seg-count tabular">${t.count}</span>
          </button>`
        )
        .join('')}
    </div>
  `;
}

export function renderClassCardGrid(classes, students, weights, activeAngkatan = 'Semua') {
  const filteredClasses = classes.filter((c) => activeAngkatan === 'Semua' || String(c.angkatan) === activeAngkatan);

  if (filteredClasses.length === 0) {
    return `<div class="empty-state">Tidak ada kelas yang cocok dengan filter angkatan.</div>`;
  }

  return `
    <div class="class-grid">
      ${filteredClasses
        .map((c) => {
          const list = students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas);
          const count = list.length;
          const evals = list.map((s) => evaluateStudent(s, weights));
          const avgScore = count ? evals.reduce((acc, e) => acc + e.nilaiAkhir, 0) / count : 0;
          const avgIp = count ? evals.reduce((acc, e) => acc + e.bobot, 0) / count : 0;
          const grade = convertScoreToGrade(avgScore);
          const capPct = Math.min(100, Math.round((count / (c.kapasitasMax || 50)) * 100));

          return `
            <article class="card class-card">
              <div class="class-card-top">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="badge ${angkatanBadgeClass(c.angkatan)}">Angkatan ${c.angkatan}</span>
                  <h4 class="class-name">${escapeHtml(c.kelas)}</h4>
                </div>
                <span class="badge ${gradeBadgeClass(grade.huruf)}">${grade.huruf} · ${avgScore.toFixed(1)}</span>
              </div>

              <div class="class-meta-list">
                <div class="cm-row">
                  <span>Dosen Pengampu</span>
                  <strong>${escapeHtml(c.dosenNama)}</strong>
                </div>
                <div class="cm-row">
                  <span>NIDN Dosen</span>
                  <span class="mono-sm">${escapeHtml(c.dosenNip)}</span>
                </div>
                <div class="cm-row">
                  <span>Jadwal &amp; Lab</span>
                  <span>${escapeHtml(c.jadwal)}</span>
                </div>
              </div>

              <div class="cap-wrap">
                <div class="cap-head">
                  <span>Kapasitas Kelas (30–50 mhs)</span>
                  <strong class="tabular">${count} / ${c.kapasitasMax || 50} mhs</strong>
                </div>
                <div class="cap-track">
                  <div class="cap-fill" style="width:${capPct}%;"></div>
                </div>
              </div>

              <div class="class-card-foot">
                <span class="muted-sm">IP Kelas: <strong class="tabular">${avgIp.toFixed(2)}</strong></span>
                <button type="button" class="btn btn-outline btn-sm" data-open-class="${c.angkatan}|${escapeHtml(c.kelas)}">
                  Masuk Kelas &rarr;
                </button>
              </div>
            </article>`;
        })
        .join('')}
    </div>
  `;
}
