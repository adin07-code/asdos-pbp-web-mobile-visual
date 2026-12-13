/**
 * SwotMatrixBoard.js
 * Modul Analisis SWOT Global mencakup semua entitas data:
 * - Filter entitas: Keseluruhan Sistem, Angkatan & Kelas (2024–2026), Data Mahasiswa & Nilai, Data Dosen, Data Akun Admin Master
 * - Grafik ringkasan SWOT + Matriks 2x2 Responsif (S Emerald, W Amber, O Biru, T Rose) + Full CRUD
 */

import { escapeHtml } from './GradeCalculationHelper.js';
import { renderSwotSummaryChart } from './AnalyticsChartsSection.js';
import { SWOT_SCOPES } from './EntityDrawerForm.js';

const QUADRANTS = [
  { key: 'S', title: 'Strengths (Kekuatan)', sub: 'Faktor internal positif', cls: 'swot-s', pill: 'badge-swot-s' },
  { key: 'W', title: 'Weaknesses (Kelemahan)', sub: 'Area perbaikan internal', cls: 'swot-w', pill: 'badge-swot-w' },
  { key: 'O', title: 'Opportunities (Peluang)', sub: 'Potensi pengembangan eksternal', cls: 'swot-o', pill: 'badge-swot-o' },
  { key: 'T', title: 'Threats (Ancaman)', sub: 'Risiko & tantangan eksternal', cls: 'swot-t', pill: 'badge-swot-t' },
];

export function filterSwotItems(swot, activeScope) {
  if (!activeScope || activeScope === 'Semua') return swot;
  return swot.filter((item) => item.scope === activeScope);
}

export function renderSwotMatrixBoard(swot, activeScope = 'Semua') {
  const filtered = filterSwotItems(swot, activeScope);
  const scopeTabs = ['Semua', ...SWOT_SCOPES];

  return `
    <div class="swot-toolbar-row">
      <div class="scope-pills">
        ${scopeTabs
          .map(
            (sc) => `
            <button type="button" class="scope-pill ${activeScope === sc ? 'active' : ''}" data-swot-scope="${escapeHtml(sc)}">
              ${escapeHtml(sc === 'Semua' ? 'Semua Cakupan' : sc)}
            </button>`
          )
          .join('')}
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="btnAddSwot">+ Tambah Poin SWOT</button>
    </div>

    ${renderSwotSummaryChart(filtered, activeScope === 'Semua' ? 'Semua Entitas' : activeScope)}

    <div class="swot-matrix-grid">
      ${QUADRANTS.map((q) => {
        const items = filtered.filter((x) => x.quadrant === q.key).sort((a, b) => (Number(b.weight) || 0) - (Number(a.weight) || 0));
        const totalWeight = items.reduce((s, x) => s + (Number(x.weight) || 1), 0);
        return `
          <section class="swot-card ${q.cls}">
            <div class="swot-card-head">
              <div>
                <h4>${q.title}</h4>
                <small>${q.sub}</small>
              </div>
              <span class="badge ${q.pill} tabular">${items.length} poin · Skor ${totalWeight}</span>
            </div>
            <div class="swot-items">
              ${
                items.length === 0
                  ? `<div class="empty-state-sm">Belum ada poin ${q.title} pada cakupan ini.</div>`
                  : items
                      .map(
                        (it) => `
                        <div class="swot-item">
                          <div class="swot-item-top">
                            <strong>${escapeHtml(it.title)}</strong>
                            <span class="priority-chip tabular">Bobot ${it.weight}/5</span>
                          </div>
                          <p>${escapeHtml(it.desc)}</p>
                          <div class="swot-item-foot">
                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                              <span class="badge badge-neutral">${escapeHtml(it.scope)}</span>
                              ${it.tag ? `<span class="badge ${q.pill}">${escapeHtml(it.tag)}</span>` : ''}
                            </div>
                            <div class="action-btns">
                              <button type="button" class="btn btn-ghost btn-xs" data-swot-edit="${it.id}">Edit</button>
                              <button type="button" class="btn btn-danger btn-xs" data-swot-del="${it.id}">Hapus</button>
                            </div>
                          </div>
                        </div>`
                      )
                      .join('')
              }
            </div>
          </section>`;
      }).join('')}
    </div>
  `;
}
