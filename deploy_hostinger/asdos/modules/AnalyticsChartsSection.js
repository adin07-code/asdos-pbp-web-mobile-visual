/**
 * AnalyticsChartsSection.js
 * 5 Visualisasi Grafik & Diagram SVG High-DPI (tajam di layar & @media print):
 * 1. Grouped Bar Chart: Distribusi 15 Kelas (5 kelas x 3 angkatan 2024, 2025, 2026)
 * 2. Bar + Donut Chart: Sebaran Nilai Mutu A–E (Sangat Baik s/d Gagal) dinamis ikut bobot
 * 3. Donut Chart: Komposisi Akun (Mahasiswa, Dosen, Asdos) & Proporsi Angkatan
 * 4. Horizontal Bar Chart: Beban Mengajar Dosen (Jumlah Kelas & Total Mahasiswa, berbasis NIDN)
 * 5. SWOT Radar / Bar Chart: Ringkasan bobot & poin 4 kuadran SWOT
 */

import { GRADE_SCALE, evaluateStudent, escapeHtml } from './GradeCalculationHelper.js';
import { ANGKATAN_LIST, KELAS_LIST } from './SeedDataGenerator.js';

const ANG_COLORS = { '2024': '#2563EB', '2025': '#059669', '2026': '#D97706' };

function buildDonutSvg(segments, centerTop, centerBottom, size = 176) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (!total) {
    return `<div class="empty-chart">Belum ada data untuk divisualisasikan.</div>`;
  }
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = segments
    .filter((seg) => seg.value > 0)
    .map((seg) => {
      const pct = seg.value / total;
      const dash = pct * circ;
      const html = `<circle
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="${seg.color}"
        stroke-width="22"
        stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}"
        transform="rotate(-90 ${cx} ${cy})"
        class="chart-slice"
        data-tip="${escapeHtml(seg.label)}: ${seg.value} (${(pct * 100).toFixed(1)}%)"
      />`;
      offset += dash;
      return html;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${size} ${size}" class="svg-donut" role="img" aria-label="${escapeHtml(centerBottom)}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F1F5F9" stroke-width="22" />
      ${circles}
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" class="donut-val tabular">${escapeHtml(centerTop)}</text>
      <text x="${cx}" y="${cy + 15}" text-anchor="middle" class="donut-sub">${escapeHtml(centerBottom)}</text>
    </svg>
  `;
}

/** 1. Grouped Bar Chart: 15 Kelas (5 Kelas x 3 Angkatan) */
export function renderClassesBarChart(students, hiddenAngkatan = new Set()) {
  const activeAng = ANGKATAN_LIST.filter((a) => !hiddenAngkatan.has(a));
  const counts = {};
  let maxVal = 10;
  for (const k of KELAS_LIST) {
    counts[k] = {};
    for (const a of ANGKATAN_LIST) {
      const c = students.filter((s) => s.kelas === k && String(s.angkatan) === a).length;
      counts[k][a] = c;
      if (c > maxVal) maxVal = c;
    }
  }
  const yMax = Math.ceil(maxVal / 10) * 10 || 50;
  const W = 620, H = 240, padL = 38, padR = 16, padT = 22, padB = 38;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const groupW = chartW / KELAS_LIST.length;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = padT + chartH * (1 - f);
      const val = Math.round(yMax * f);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" class="axis-lbl tabular">${val}</text>`;
    })
    .join('');

  const bars = KELAS_LIST.map((k, gi) => {
    const gx = padL + gi * groupW;
    const bw = activeAng.length ? Math.min(26, (groupW - 22) / activeAng.length) : 20;
    const innerW = bw * activeAng.length + Math.max(0, activeAng.length - 1) * 5;
    const startX = gx + (groupW - innerW) / 2;

    const rects = activeAng
      .map((a, ai) => {
        const val = counts[k][a] || 0;
        const bh = (val / yMax) * chartH;
        const x = startX + ai * (bw + 5);
        const y = padT + chartH - bh;
        return `
          <rect x="${x}" y="${y}" width="${bw}" height="${Math.max(1, bh)}" rx="4" fill="${ANG_COLORS[a]}" class="chart-bar"
            data-tip="Angkatan ${a} · ${k}: ${val} mahasiswa" />
          <text x="${x + bw / 2}" y="${Math.max(padT + 10, y - 4)}" text-anchor="middle" class="bar-val tabular">${val}</text>`;
      })
      .join('');

    return `
      ${rects}
      <text x="${gx + groupW / 2}" y="${H - 12}" text-anchor="middle" class="axis-cat">${k}</text>`;
  }).join('');

  const legend = ANGKATAN_LIST.map((a) => {
    const off = hiddenAngkatan.has(a);
    return `
      <button type="button" class="legend-chip ${off ? 'is-off' : ''}" data-toggle-ang="${a}">
        <span class="leg-dot" style="background:${ANG_COLORS[a]};"></span> Angkatan ${a}
      </button>`;
  }).join('');

  return `
    <div class="card chart-card">
      <div class="chart-head">
        <div>
          <h3 class="card-title">Distribusi Mahasiswa 15 Kelas (3 Angkatan)</h3>
          <p class="card-sub">Klik legenda angkatan untuk menyaring seri grafik</p>
        </div>
        <div class="legend-row">${legend}</div>
      </div>
      ${
        students.length === 0
          ? '<div class="empty-chart">Belum ada data mahasiswa.</div>'
          : `<div class="svg-wrap"><svg viewBox="0 0 ${W} ${H}" class="svg-chart">${gridLines}${bars}</svg></div>`
      }
    </div>
  `;
}

/** 2. Sebaran Nilai Mutu A–E (Bar + Proporsi dinamis mengikuti bobot aktif) */
export function renderGradeDistChart(students, weights, filterAng = 'Semua', filterKls = 'Semua', interactive = true) {
  const filtered = students.filter(
    (s) => (filterAng === 'Semua' || String(s.angkatan) === filterAng) && (filterKls === 'Semua' || s.kelas === filterKls)
  );
  const counts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  filtered.forEach((s) => {
    const ev = evaluateStudent(s, weights);
    counts[ev.huruf] = (counts[ev.huruf] || 0) + 1;
  });

  const total = filtered.length;
  const maxC = Math.max(5, ...Object.values(counts));
  const W = 500, H = 220, padL = 36, padR = 14, padT = 26, padB = 42;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const slotW = chartW / GRADE_SCALE.length;

  const bars = GRADE_SCALE.map((g, i) => {
    const val = counts[g.huruf] || 0;
    const pct = total ? ((val / total) * 100).toFixed(1) : '0.0';
    const bh = (val / maxC) * chartH;
    const bw = 44;
    const x = padL + i * slotW + (slotW - bw) / 2;
    const y = padT + chartH - bh;
    return `
      <rect x="${x}" y="${y}" width="${bw}" height="${Math.max(2, bh)}" rx="6" fill="${g.hex}" class="chart-bar"
        data-tip="Mutu ${g.huruf} (${g.predikat}): ${val} mahasiswa (${pct}%)" />
      <text x="${x + bw / 2}" y="${Math.max(14, y - 6)}" text-anchor="middle" class="bar-val tabular">${val} (${pct}%)</text>
      <text x="${x + bw / 2}" y="${H - 22}" text-anchor="middle" class="axis-cat-bold">${g.huruf}</text>
      <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="axis-sub">${g.predikat}</text>`;
  }).join('');

  return `
    <div class="card chart-card">
      <div class="chart-head">
        <div>
          <h3 class="card-title">Sebaran Nilai Mutu (A–E)</h3>
          <p class="card-sub">Bobot aktif: ${weights.func}/${weights.code}/${weights.ui}/${weights.doc}% · Total <strong class="tabular">${total}</strong> mhs</p>
        </div>
        ${
          interactive
            ? `<div class="chart-filters no-print">
                <select id="chartGradeAng" class="select-sm">
                  <option value="Semua" ${filterAng === 'Semua' ? 'selected' : ''}>Semua Angkatan</option>
                  ${ANGKATAN_LIST.map((a) => `<option value="${a}" ${filterAng === a ? 'selected' : ''}>${a}</option>`).join('')}
                </select>
                <select id="chartGradeKls" class="select-sm">
                  <option value="Semua" ${filterKls === 'Semua' ? 'selected' : ''}>Semua Kelas</option>
                  ${KELAS_LIST.map((k) => `<option value="${k}" ${filterKls === k ? 'selected' : ''}>${k}</option>`).join('')}
                </select>
              </div>`
            : ''
        }
      </div>
      ${
        total === 0
          ? '<div class="empty-chart">Tidak ada data mahasiswa untuk filter ini.</div>'
          : `<div class="svg-wrap"><svg viewBox="0 0 ${W} ${H}" class="svg-chart">
              <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="#CBD5E1" />
              ${bars}
            </svg></div>`
      }
    </div>
  `;
}

/** 3. Donut Chart Komposisi Akun & Proporsi Angkatan */
export function renderCompositionDonuts(accounts, students) {
  const mhs = accounts.filter((a) => a.role === 'mahasiswa').length;
  const dos = accounts.filter((a) => a.role === 'dosen').length;
  const asd = accounts.filter((a) => a.role === 'asdos').length;

  const roleSegs = [
    { label: 'Mahasiswa', value: mhs, color: '#2563EB' },
    { label: 'Dosen', value: dos, color: '#059669' },
    { label: 'Asdos / Operator', value: asd, color: '#D97706' },
  ];

  const angSegs = ANGKATAN_LIST.map((a) => ({
    label: `Angkatan ${a}`,
    value: students.filter((s) => String(s.angkatan) === a).length,
    color: ANG_COLORS[a],
  }));

  const legHtml = (segs, total) =>
    segs
      .map((s) => {
        const pct = total ? ((s.value / total) * 100).toFixed(1) : '0.0';
        return `<div class="donut-leg-item">
          <span class="leg-dot" style="background:${s.color};"></span>
          <span class="leg-name">${escapeHtml(s.label)}</span>
          <strong class="tabular">${s.value} <small>(${pct}%)</small></strong>
        </div>`;
      })
      .join('');

  return `
    <div class="card chart-card">
      <div class="chart-head">
        <div>
          <h3 class="card-title">Komposisi Akun Sistem &amp; Proporsi Angkatan</h3>
          <p class="card-sub">Perbandingan peran di Admin Master serta sebaran 3 angkatan</p>
        </div>
      </div>
      <div class="donut-pair">
        <div class="donut-box">
          ${buildDonutSvg(roleSegs, accounts.length, 'Total Akun')}
          <div class="donut-legend">${legHtml(roleSegs, accounts.length)}</div>
        </div>
        <div class="donut-box">
          ${buildDonutSvg(angSegs, students.length, 'Mahasiswa')}
          <div class="donut-legend">${legHtml(angSegs, students.length)}</div>
        </div>
      </div>
    </div>
  `;
}

/** 4. Horizontal Bar Chart Beban Mengajar Dosen (NIDN) */
export function renderDosenWorkloadChart(dosen, classes, students) {
  const rows = dosen
    .map((d) => {
      const myClasses = classes.filter((c) => c.dosenNip === d.nip);
      const myStu = myClasses.reduce((sum, c) => sum + students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas).length, 0);
      return { ...d, classCount: myClasses.length, stuCount: myStu };
    })
    .sort((a, b) => b.stuCount - a.stuCount);

  const maxStu = Math.max(40, ...rows.map((r) => r.stuCount));

  return `
    <div class="card chart-card">
      <div class="chart-head">
        <div>
          <h3 class="card-title">Beban Mengajar Dosen (Berbasis NIDN)</h3>
          <p class="card-sub">Total kelas &amp; mahasiswa praktikum yang diampu tiap dosen</p>
        </div>
      </div>
      ${
        rows.length === 0
          ? '<div class="empty-chart">Belum ada data dosen.</div>'
          : `<div class="hbar-list">
              ${rows
                .map((r) => {
                  const pct = Math.round((r.stuCount / maxStu) * 100);
                  return `
                    <div class="hbar-row" data-tip="${escapeHtml(r.nama)} (NIDN ${r.nip}): ${r.classCount} kelas · ${r.stuCount} mahasiswa">
                      <div class="hbar-meta">
                        <div>
                          <strong>${escapeHtml(r.nama)}</strong>
                          <span class="mono-nip">NIDN ${escapeHtml(r.nip)}</span>
                        </div>
                        <span class="tabular hbar-num"><strong>${r.stuCount}</strong> mhs · ${r.classCount} kelas</span>
                      </div>
                      <div class="hbar-track">
                        <div class="hbar-fill" style="width:${Math.max(4, pct)}%;"></div>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}

/** 5. SWOT Summary Chart (Weighted Score & Count per Quadrant) */
export function renderSwotSummaryChart(swotItems, activeScope = 'Semua') {
  const quads = [
    { key: 'S', label: 'Strengths (Kekuatan)', color: '#059669' },
    { key: 'W', label: 'Weaknesses (Kelemahan)', color: '#D97706' },
    { key: 'O', label: 'Opportunities (Peluang)', color: '#2563EB' },
    { key: 'T', label: 'Threats (Ancaman)', color: '#E11D48' },
  ];

  const stats = quads.map((q) => {
    const items = swotItems.filter((x) => x.quadrant === q.key);
    const score = items.reduce((s, x) => s + (Number(x.weight) || 1), 0);
    return { ...q, count: items.length, score };
  });

  const maxScore = Math.max(10, ...stats.map((x) => x.score));

  // Build clean 4-axis SVG Radar + Bar breakdown side-by-side
  const cx = 115, cy = 115, maxR = 78;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // S (top), O (right), W (bottom), T (left)
  const ordered = [stats[0], stats[2], stats[1], stats[3]];
  const rings = [0.25, 0.5, 0.75, 1]
    .map((f) => {
      const pts = angles.map((a) => `${(cx + Math.cos(a) * maxR * f).toFixed(1)},${(cy + Math.sin(a) * maxR * f).toFixed(1)}`).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#E2E8F0" stroke-width="1" />`;
    })
    .join('');

  const polyPts = ordered
    .map((st, idx) => {
      const r = (st.score / maxScore) * maxR;
      return `${(cx + Math.cos(angles[idx]) * r).toFixed(1)},${(cy + Math.sin(angles[idx]) * r).toFixed(1)}`;
    })
    .join(' ');

  const radarLabels = [
    { x: cx, y: 20, txt: `S (${stats[0].score})`, color: stats[0].color },
    { x: cx + maxR + 12, y: cy + 4, txt: `O (${stats[2].score})`, color: stats[2].color, anchor: 'start' },
    { x: cx, y: 218, txt: `W (${stats[1].score})`, color: stats[1].color },
    { x: cx - maxR - 12, y: cy + 4, txt: `T (${stats[3].score})`, color: stats[3].color, anchor: 'end' },
  ];

  return `
    <div class="card chart-card">
      <div class="chart-head">
        <div>
          <h3 class="card-title">Ringkasan Grafik SWOT (${escapeHtml(activeScope)})</h3>
          <p class="card-sub">Perbandingan total bobot prioritas &amp; jumlah poin di 4 kuadran SWOT</p>
        </div>
      </div>
      <div class="swot-chart-grid">
        <div class="swot-radar-box">
          <svg viewBox="0 0 230 230" class="svg-radar">
            ${rings}
            <line x1="${cx}" y1="${cy - maxR}" x2="${cx}" y2="${cy + maxR}" stroke="#CBD5E1" />
            <line x1="${cx - maxR}" y1="${cy}" x2="${cx + maxR}" y2="${cy}" stroke="#CBD5E1" />
            <polygon points="${polyPts}" fill="rgba(37,99,235,0.18)" stroke="#2563EB" stroke-width="2.2" />
            ${radarLabels
              .map((l) => `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || 'middle'}" fill="${l.color}" class="radar-lbl tabular">${l.txt}</text>`)
              .join('')}
          </svg>
        </div>
        <div class="hbar-list">
          ${stats
            .map((st) => {
              const pct = Math.round((st.score / maxScore) * 100);
              return `
                <div class="hbar-row" data-tip="${st.label}: ${st.count} poin · Bobot ${st.score}">
                  <div class="hbar-meta">
                    <strong style="color:${st.color};">${st.label}</strong>
                    <span class="tabular hbar-num"><strong>${st.count}</strong> poin · Skor <strong>${st.score}</strong></span>
                  </div>
                  <div class="hbar-track">
                    <div class="hbar-fill" style="width:${Math.max(4, pct)}%;background:${st.color};"></div>
                  </div>
                </div>`;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}

/** Tooltip interaktif global untuk semua elemen SVG [data-tip] */
export function initChartTooltips() {
  let tip = document.getElementById('chartTooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'chartTooltip';
    tip.className = 'chart-tooltip hidden';
    document.body.appendChild(tip);
  }
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    tip.textContent = el.getAttribute('data-tip');
    tip.classList.remove('hidden');
  });
  document.addEventListener('mousemove', (e) => {
    if (tip.classList.contains('hidden')) return;
    tip.style.left = `${Math.min(window.innerWidth - 240, e.clientX + 14)}px`;
    tip.style.top = `${Math.max(10, e.clientY - 36)}px`;
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('[data-tip]')) tip.classList.add('hidden');
  });
}
