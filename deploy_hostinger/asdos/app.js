/**
 * app.js — Orchestrator Modular AsdosHub PBP v2
 * Menggabungkan seluruh modul:
 * RoleLoginForm, GradingWeightConfig, GradeCalculationHelper, KpiSummaryGrid,
 * AnalyticsChartsSection, ClassCard, AdminMasterAccountTable, EntityDrawerForm,
 * SwotMatrixBoard, ExportCsvHelper, PrintableA4Report, ConfirmDeleteModal.
 */

import {
  DEFAULT_WEIGHTS,
  GRADE_SCALE,
  RUBRIC_META,
  clampScore,
  normalizeWeights,
  isWeightsValid,
  calculateFinalScore,
  convertScoreToGrade,
  evaluateStudent,
  detectAngkatanFromNim,
  angkatanBadgeClass,
  gradeBadgeClass,
  escapeHtml,
} from './modules/GradeCalculationHelper.js';
import { ANGKATAN_LIST, KELAS_LIST, generateSeedDataset } from './modules/SeedDataGenerator.js';
import { renderRoleLoginForm, bindRoleLoginEvents } from './modules/RoleLoginForm.js';
import { renderKpiSummaryGrid } from './modules/KpiSummaryGrid.js';
import { renderGradingWeightConfig, bindGradingWeightEvents } from './modules/GradingWeightConfig.js';
import {
  renderClassesBarChart,
  renderGradeDistChart,
  renderCompositionDonuts,
  renderDosenWorkloadChart,
  initChartTooltips,
} from './modules/AnalyticsChartsSection.js';
import { renderAngkatanSegmented, renderClassCardGrid } from './modules/ClassCard.js';
import { filterAndSortAccounts, renderAdminMasterAccountTable } from './modules/AdminMasterAccountTable.js';
import { renderEntityDrawer, bindDrawerEvents } from './modules/EntityDrawerForm.js';
import { filterSwotItems, renderSwotMatrixBoard } from './modules/SwotMatrixBoard.js';
import {
  exportGradesCsv,
  exportStudentsCsv,
  exportDosenCsv,
  exportAccountsCsv,
  exportSwotCsv,
} from './modules/ExportCsvHelper.js';
import { buildPrintableHtml, renderPrintPreviewModal, applyDynamicPrintPageStyle } from './modules/PrintableA4Report.js';
import { renderConfirmDeleteModal } from './modules/ConfirmDeleteModal.js';

const STORAGE_DB_KEY = 'asdoshub_pbp_v2_db';
const STORAGE_ACC_KEY = 'asdoshub_pbp_v2_accounts';
const SESSION_USER_KEY = 'asdoshub_pbp_v2_session';
const ENDPOINTS = ['/api/state', 'api.php'];

let activeApi = null;
let currentUser = null;
let loginRole = 'asdos';
let activeView = 'dashboard';
let sidebarCollapsed = false;

let db = {
  version: 2,
  seeded: false,
  weights: { ...DEFAULT_WEIGHTS },
  classes: [],
  dosen: [],
  students: [],
  swot: [],
  logs: [],
};
let accounts = [];
let draftWeights = { ...DEFAULT_WEIGHTS };

// UI Filter & Interactive States
const ui = {
  hiddenChartAng: new Set(),
  chartGradeAng: 'Semua',
  chartGradeKls: 'Semua',
  classAng: 'Semua',
  selectedClass: null, // { angkatan, kelas }
  classDetailSearch: '',
  gradingAng: 'Semua',
  gradingKls: 'Semua',
  gradingGrade: 'Semua',
  gradingSearch: '',
  gradingPage: 1,
  gradingStudentId: null,
  liveScores: { func: 85, code: 80, ui: 82, doc: 88 },
  stuAng: 'Semua',
  stuKls: 'Semua',
  stuGrade: 'Semua',
  stuSearch: '',
  stuPage: 1,
  amFilters: { search: '', role: 'Semua', angkatan: 'Semua', kelas: 'Semua', sortBy: 'id', sortDir: 'asc', page: 1, pageSize: 20 },
  amSelectedIds: new Set(),
  amShowPasswords: false,
  swotScope: 'Semua',
  drawer: { open: false, kind: null, mode: 'add', item: null },
  confirm: { open: false },
  printPreview: { open: false, scope: 'active', orientation: 'landscape', includeCharts: true },
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 3200);
}

// ==================== API & PERSISTENCE ====================
async function detectApi() {
  for (const ep of ENDPOINTS) {
    try {
      const r = await fetch(ep, { method: 'GET' });
      if (r.ok) {
        activeApi = ep;
        return await r.json();
      }
    } catch {}
  }
  return null;
}

function saveLocalCache() {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
    localStorage.setItem(STORAGE_ACC_KEY, JSON.stringify(accounts));
  } catch {}
}

async function persistDb(toastMsg) {
  db.updatedAt = new Date().toISOString();
  saveLocalCache();
  if (activeApi) {
    try {
      await fetch(activeApi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(db),
      });
    } catch {}
  }
  if (toastMsg) showToast(toastMsg);
}

async function persistAllAccountsToApi() {
  saveLocalCache();
  if (activeApi) {
    try {
      await fetch(`${activeApi}?action=sync_accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: accounts }),
      });
    } catch {}
  }
}

async function bootstrapData() {
  const remoteDb = await detectApi();
  let remoteSia = null;
  if (activeApi) {
    try {
      const r = await fetch(`${activeApi}?action=sia_full`);
      if (r.ok) remoteSia = await r.json();
    } catch {}
  }

  // Cek apakah sudah v2 & seeded (TIDAK pernah menimpa akun yang sudah dihapus!)
  if (remoteDb && remoteDb.version === 2 && remoteDb.seeded) {
    db = remoteDb;
    db.weights = normalizeWeights(db.weights);
    draftWeights = { ...db.weights };
    accounts = Array.isArray(remoteSia?.users) ? remoteSia.users : [];
    saveLocalCache();
  } else {
    const cachedDb = (() => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_DB_KEY) || 'null');
      } catch {
        return null;
      }
    })();
    const cachedAcc = (() => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_ACC_KEY) || 'null');
      } catch {
        return null;
      }
    })();

    if (cachedDb && cachedDb.version === 2 && cachedDb.seeded && Array.isArray(cachedAcc)) {
      db = cachedDb;
      accounts = cachedAcc;
      draftWeights = { ...normalizeWeights(db.weights) };
      await persistDb();
      await persistAllAccountsToApi();
    } else {
      const seed = generateSeedDataset();
      db = seed.db;
      accounts = seed.accounts;
      draftWeights = { ...db.weights };
      await persistDb();
      await persistAllAccountsToApi();
    }
  }

  if (db.students.length && !ui.gradingStudentId) {
    ui.gradingStudentId = db.students[0].id;
    ui.liveScores = { ...(db.students[0].rubric || { func: 85, code: 80, ui: 82, doc: 88 }) };
  }

  // Restore session (atau preview localhost khusus auto-thumbnail portofolio)
  const params = new URLSearchParams(window.location.search);
  const isLocalPreview = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && params.get('preview') === 'dashboard';
  if (isLocalPreview) {
    currentUser = accounts.find((a) => a.role === 'asdos') || { username: 'asdos.adin', nama: 'Adin Nugraha (Asdos)', role: 'asdos' };
  } else {
    try {
      const saved = sessionStorage.getItem(SESSION_USER_KEY);
      if (saved) currentUser = JSON.parse(saved);
    } catch {}
  }

  renderAppRoot();
}

// ==================== LOGIN / LOGOUT ====================
async function handleLoginSubmit({ role, username, password }) {
  // Autentikasi ke backend terlebih dulu, fallback ke array accounts sinkron
  if (activeApi) {
    try {
      const res = await fetch(`${activeApi}?action=login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, username, password }),
      });
      const json = await res.json();
      if (res.ok && json.user) {
        currentUser = json.user;
        sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(currentUser));
        renderAppRoot();
        showToast(`Selamat datang, ${currentUser.nama}!`);
        return null;
      }
      return json.error || 'Login gagal. Periksa kembali identitas & password Tanggal Lahir.';
    } catch {}
  }

  const acc = accounts.find((u) => String(u.username || '').trim().toLowerCase() === username.toLowerCase());
  if (!acc) return 'NIM / NIP / Username tidak terdaftar di database SIA.';
  if (acc.role !== role) return `Akun ditemukan, tetapi terdaftar sebagai role "${acc.role.toUpperCase()}", bukan "${role.toUpperCase()}".`;
  if (String(acc.password || '') !== password) return 'Password salah. Gunakan Tanggal Lahir format DDMMYYYY sesuai standar SIA.';
  const safe = { ...acc };
  delete safe.password;
  currentUser = safe;
  sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(currentUser));
  renderAppRoot();
  showToast(`Selamat datang, ${currentUser.nama}!`);
  return null;
}

function logoutSession(msg = 'Anda telah keluar dari portal.') {
  currentUser = null;
  sessionStorage.removeItem(SESSION_USER_KEY);
  renderAppRoot();
  showToast(msg);
}

// ==================== SIDEBAR & SHELL ====================
const NAV_ITEMS = [
  { id: 'dashboard', ico: '📊', label: 'Dashboard & Analitik', sub: 'Ringkasan 3 Angkatan (2024–2026) · 15 Kelas Praktikum' },
  { id: 'classes', ico: '🏫', label: 'Kelas & Angkatan', sub: 'Navigasi 3 Angkatan (2024, 2025, 2026) · 5 Kelas per Angkatan' },
  { id: 'grading', ico: '🧮', label: 'Penilaian & Rubrik', sub: 'Bobot Persentase Fleksibel & Konversi Skala Mutu Baku A–E' },
  { id: 'students', ico: '🎓', label: 'Data Mahasiswa', sub: 'Direktori Lengkap Mahasiswa Praktikum (Prefix NIM 24/25/26)' },
  { id: 'dosen', ico: '👨‍🏫', label: 'Data Dosen', sub: 'Daftar Dosen Pengampu Berbasis NIP & Distribusi Beban Kelas' },
  { id: 'admin', ico: '🔐', label: 'Admin Master', sub: 'Kontrol Penuh Seluruh Akun SIA (Full CRUD Tanpa Terkecuali)' },
  { id: 'swot', ico: '🧭', label: 'Analisis SWOT', sub: 'Evaluasi Strategis Global Lintas Entitas Data' },
];

function renderSidebar() {
  const counts = {
    classes: db.classes.length,
    students: db.students.length,
    dosen: db.dosen.length,
    admin: accounts.length,
    swot: db.swot.length,
  };
  $('sidebarNav').innerHTML =
    `<div class="sb-section-lbl">Menu Utama</div>` +
    NAV_ITEMS.map(
      (n) => `
      <button type="button" class="sb-nav-item ${activeView === n.id ? 'active' : ''}" data-nav="${n.id}" title="${n.label}">
        <span class="sb-ico">${n.ico}</span>
        <span class="sb-nav-label">${n.label}</span>
        ${counts[n.id] !== undefined ? `<span class="sb-nav-count tabular">${counts[n.id]}</span>` : ''}
      </button>`
    ).join('');

  $('sidebarNav').querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeView = btn.dataset.nav;
      if (activeView !== 'classes') ui.selectedClass = null;
      closeMobileSidebar();
      renderShellContent();
    });
  });

  const initials = (currentUser?.nama || 'AD').split(' ').slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
  $('sbUserCard').innerHTML = `
    <div class="sb-avatar">${escapeHtml(initials)}</div>
    <div class="sb-user-info">
      <strong>${escapeHtml(currentUser?.nama || 'Asdos')}</strong>
      <small class="mono-sm">${escapeHtml(currentUser?.username || '')} · ${String(currentUser?.role || '').toUpperCase()}</small>
    </div>
  `;

  $('topWeightChip').textContent = `Bobot: ${db.weights.func}/${db.weights.code}/${db.weights.ui}/${db.weights.doc}%`;
}

function closeMobileSidebar() {
  $('sidebar').classList.remove('mobile-open');
  $('sidebarBackdrop').classList.add('hidden');
}

// ==================== VIEW RENDERERS ====================
function renderDashboardView() {
  return `
    ${renderKpiSummaryGrid({ students: db.students, classes: db.classes, dosen: db.dosen, accounts, weights: db.weights })}
    <div class="charts-grid-2">
      ${renderClassesBarChart(db.students, ui.hiddenChartAng)}
      ${renderGradeDistChart(db.students, db.weights, ui.chartGradeAng, ui.chartGradeKls, true)}
    </div>
    <div class="charts-grid-2">
      ${renderCompositionDonuts(accounts, db.students)}
      ${renderDosenWorkloadChart(db.dosen, db.classes, db.students)}
    </div>
  `;
}

function renderClassesView() {
  if (ui.selectedClass) {
    const { angkatan, kelas } = ui.selectedClass;
    const clsMeta = db.classes.find((c) => String(c.angkatan) === String(angkatan) && c.kelas === kelas) || {};
    const q = ui.classDetailSearch.trim().toLowerCase();
    const list = db.students.filter(
      (s) =>
        String(s.angkatan) === String(angkatan) &&
        s.kelas === kelas &&
        (!q || s.nim.toLowerCase().includes(q) || s.nama.toLowerCase().includes(q))
    );

    return `
      <div class="card">
        <div class="card-header-row">
          <div>
            <button type="button" class="btn btn-outline btn-xs" id="btnBackClasses" style="margin-bottom:8px;">&larr; Kembali ke 15 Kelas</button>
            <h3 class="card-title" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="badge ${angkatanBadgeClass(angkatan)}">Angkatan ${angkatan}</span>
              <span>${escapeHtml(kelas)}</span>
              <span class="muted-sm">(${list.length} mahasiswa)</span>
            </h3>
            <p class="card-sub">Dosen Pengampu: <strong>${escapeHtml(clsMeta.dosenNama || '-')}</strong> (<span class="mono-sm">NIP ${escapeHtml(clsMeta.dosenNip || '-')}</span>) &bull; ${escapeHtml(clsMeta.jadwal || '')}</p>
          </div>
          <div class="toolbar-right">
            <input type="search" id="clsDetailSearch" class="search-input" placeholder="Cari NIM atau Nama..." value="${escapeHtml(ui.classDetailSearch)}" />
            <button type="button" class="btn btn-primary btn-sm" id="btnAddStuInClass">+ Tambah Mahasiswa</button>
          </div>
        </div>

        <div class="table-wrap desktop-table">
          <table class="data-table">
            <thead>
              <tr>
                <th>No</th><th>NIM &amp; Angkatan</th><th>Nama Lengkap</th>
                <th>Fungsi (${db.weights.func}%)</th><th>Kode (${db.weights.code}%)</th><th>UI/UX (${db.weights.ui}%)</th><th>Dok (${db.weights.doc}%)</th>
                <th>Nilai Akhir</th><th>Mutu &amp; Predikat</th><th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                list.length === 0
                  ? '<tr><td colspan="10"><div class="empty-state">Belum ada mahasiswa di kelas ini.</div></td></tr>'
                  : list
                      .map((s, idx) => {
                        const r = s.rubric || { func: 0, code: 0, ui: 0, doc: 0 };
                        const ev = evaluateStudent(s, db.weights);
                        return `<tr>
                          <td class="tabular">${idx + 1}</td>
                          <td>
                            <div class="mono-id">${escapeHtml(s.nim)}</div>
                            <span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan}</span>
                          </td>
                          <td><strong>${escapeHtml(s.nama)}</strong><div class="muted-xs">Hadir: ${s.hadirPct ?? 0}%</div></td>
                          <td class="tabular">${r.func}</td>
                          <td class="tabular">${r.code}</td>
                          <td class="tabular">${r.ui}</td>
                          <td class="tabular">${r.doc}</td>
                          <td class="tabular"><strong>${ev.nilaiFormatted}</strong></td>
                          <td>
                            <span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf} (${ev.bobotFormatted})</span>
                            <div class="muted-xs">${ev.predikat}</div>
                          </td>
                          <td>
                            <div class="action-btns">
                              <button type="button" class="btn btn-outline btn-xs" data-jump-grade="${s.id}">Nilai</button>
                              <button type="button" class="btn btn-outline btn-xs" data-stu-edit="${s.id}">Edit</button>
                              <button type="button" class="btn btn-danger btn-xs" data-stu-del="${s.id}">Hapus</button>
                            </div>
                          </td>
                        </tr>`;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>

        <div class="mobile-card-list">
          ${list
            .map((s) => {
              const ev = evaluateStudent(s, db.weights);
              return `<div class="m-card">
                <div class="m-card-head">
                  <div><div class="mono-id">${escapeHtml(s.nim)}</div><strong>${escapeHtml(s.nama)}</strong></div>
                  <span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf} · ${ev.nilaiFormatted}</span>
                </div>
                <div class="m-card-meta">
                  <span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan}</span>
                  <span>Predikat: ${ev.predikat}</span>
                  <span>IP: ${ev.bobotFormatted}</span>
                </div>
                <div class="m-card-actions">
                  <button type="button" class="btn btn-outline btn-xs" data-jump-grade="${s.id}">Input Nilai</button>
                  <button type="button" class="btn btn-outline btn-xs" data-stu-edit="${s.id}">Edit</button>
                  <button type="button" class="btn btn-danger btn-xs" data-stu-del="${s.id}">Hapus</button>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      ${renderAngkatanSegmented(ui.classAng, db.students)}
      <span class="muted-sm">Menampilkan <strong>${ui.classAng === 'Semua' ? db.classes.length : 5}</strong> kelas (kapasitas 30–50 mahasiswa/kelas)</span>
    </div>
    ${renderClassCardGrid(db.classes, db.students, db.weights, ui.classAng)}
  `;
}

function getFilteredGradingStudents() {
  const q = ui.gradingSearch.trim().toLowerCase();
  return db.students.filter((s) => {
    const ev = evaluateStudent(s, db.weights);
    return (
      (ui.gradingAng === 'Semua' || String(s.angkatan) === ui.gradingAng) &&
      (ui.gradingKls === 'Semua' || s.kelas === ui.gradingKls) &&
      (ui.gradingGrade === 'Semua' || ev.huruf === ui.gradingGrade) &&
      (!q || s.nim.toLowerCase().includes(q) || s.nama.toLowerCase().includes(q))
    );
  });
}

function renderGradingView() {
  const filtered = getFilteredGradingStudents();
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.max(1, Math.min(totalPages, ui.gradingPage));
  const start = (page - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);

  const selectedStu = db.students.find((s) => s.id === Number(ui.gradingStudentId)) || db.students[0];
  const activeW = isWeightsValid(draftWeights) ? draftWeights : db.weights;
  const previewScore = calculateFinalScore(ui.liveScores, activeW);
  const previewGrade = convertScoreToGrade(previewScore);

  return `
    ${renderGradingWeightConfig(draftWeights, db.weights)}

    <div class="grading-workspace">
      <div class="card">
        <div class="card-header-row">
          <div>
            <h3 class="card-title">Input &amp; Live Preview Nilai Praktikum</h3>
            <p class="card-sub">Ketik nilai 0–100 pada 4 komponen untuk melihat hasil konversi A–E secara real-time</p>
          </div>
        </div>

        <div class="fg">
          <label for="gradeStuSelect">Pilih Mahasiswa (${filtered.length} sesuai filter)</label>
          <select id="gradeStuSelect">
            ${(filtered.length ? filtered.slice(0, 120) : db.students.slice(0, 80))
              .map(
                (s) =>
                  `<option value="${s.id}" ${selectedStu && s.id === selectedStu.id ? 'selected' : ''}>${s.nim} — ${escapeHtml(s.nama)} (${s.angkatan} · ${s.kelas})</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="form-row-2">
          ${RUBRIC_META.map(
            (m) => `
            <div class="fg">
              <label for="scoreInp-${m.key}">${m.label} (<span class="tabular">${activeW[m.key]}%</span>)</label>
              <input type="number" id="scoreInp-${m.key}" class="live-score-inp tabular" data-skey="${m.key}" min="0" max="100" step="0.5" value="${ui.liveScores[m.key]}" />
            </div>`
          ).join('')}
        </div>

        <div class="live-preview-card" id="livePreviewCard">
          <div class="lp-top">
            <div>
              <div class="muted-xs" style="font-weight:700;text-transform:uppercase;">Live Preview Nilai Akhir</div>
              <div class="lp-score tabular" id="lpFinalVal">${previewScore.toFixed(2)}</div>
            </div>
            <span class="badge ${gradeBadgeClass(previewGrade.huruf)}" id="lpGradeBadge" style="font-size:1rem;padding:6px 14px;">
              Mutu ${previewGrade.huruf}
            </span>
          </div>
          <div class="lp-meta-grid">
            <div class="lp-meta-box"><span>Huruf Mutu</span><strong id="lpHuruf">${previewGrade.huruf}</strong></div>
            <div class="lp-meta-box"><span>Bobot Mutu</span><strong class="tabular" id="lpBobot">${previewGrade.bobot.toFixed(2)}</strong></div>
            <div class="lp-meta-box"><span>Predikat</span><strong id="lpPredikat">${previewGrade.predikat}</strong></div>
          </div>
        </div>

        <div style="margin-top:14px;display:flex;justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="btnSaveStudentScore" ${!selectedStu ? 'disabled' : ''}>
            Simpan Nilai Mahasiswa
          </button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        ${renderGradeDistChart(filtered, db.weights, ui.gradingAng, ui.gradingKls, false)}
        <div class="card">
          <h3 class="card-title">Standar Skala Konversi Nilai Baku (A–E)</h3>
          <p class="card-sub">Batas kontinu anti-celah desimal (misal 84.50 = B, 85.00 = A)</p>
          <table class="scale-mini-table">
            <thead><tr><th>Huruf</th><th>Bobot</th><th>Rentang</th><th>Predikat</th></tr></thead>
            <tbody>
              ${GRADE_SCALE.map(
                (g) => `<tr>
                  <td><span class="badge ${gradeBadgeClass(g.huruf)}">${g.huruf}</span></td>
                  <td class="tabular"><strong>${g.bobot.toFixed(2)}</strong></td>
                  <td class="tabular">${g.range}</td>
                  <td>${g.predikat}</td>
                </tr>`
              ).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <input type="search" id="grSearch" class="search-input" placeholder="Cari NIM / Nama..." value="${escapeHtml(ui.gradingSearch)}" />
          <select id="grAng" class="select-sm">
            <option value="Semua">Semua Angkatan</option>
            ${ANGKATAN_LIST.map((a) => `<option value="${a}" ${ui.gradingAng === a ? 'selected' : ''}>${a}</option>`).join('')}
          </select>
          <select id="grKls" class="select-sm">
            <option value="Semua">Semua Kelas</option>
            ${KELAS_LIST.map((k) => `<option value="${k}" ${ui.gradingKls === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
          <select id="grGrade" class="select-sm">
            <option value="Semua">Semua Mutu (A–E)</option>
            ${GRADE_SCALE.map((g) => `<option value="${g.huruf}" ${ui.gradingGrade === g.huruf ? 'selected' : ''}>Mutu ${g.huruf} (${g.predikat})</option>`).join('')}
          </select>
        </div>
        <span class="muted-sm">Total <strong class="tabular">${filtered.length}</strong> mahasiswa</span>
      </div>

      <div class="table-wrap desktop-table">
        <table class="data-table">
          <thead>
            <tr>
              <th>No</th><th>NIM</th><th>Nama Lengkap</th><th>Angkatan / Kelas</th>
              <th>Fungsi (${db.weights.func}%)</th><th>Kode (${db.weights.code}%)</th><th>UI/UX (${db.weights.ui}%)</th><th>Dok (${db.weights.doc}%)</th>
              <th>Nilai Akhir</th><th>Mutu</th><th>Bobot</th><th>Predikat</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${
              pageRows.length === 0
                ? '<tr><td colspan="13"><div class="empty-state">Tidak ada data nilai sesuai filter.</div></td></tr>'
                : pageRows
                    .map((s, idx) => {
                      const r = s.rubric || { func: 0, code: 0, ui: 0, doc: 0 };
                      const ev = evaluateStudent(s, db.weights);
                      return `<tr>
                        <td class="tabular">${start + idx + 1}</td>
                        <td class="mono-id">${escapeHtml(s.nim)}</td>
                        <td><strong>${escapeHtml(s.nama)}</strong></td>
                        <td><span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan}</span> <span class="muted-sm">${escapeHtml(s.kelas)}</span></td>
                        <td class="tabular">${r.func}</td>
                        <td class="tabular">${r.code}</td>
                        <td class="tabular">${r.ui}</td>
                        <td class="tabular">${r.doc}</td>
                        <td class="tabular"><strong>${ev.nilaiFormatted}</strong></td>
                        <td><span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf}</span></td>
                        <td class="tabular">${ev.bobotFormatted}</td>
                        <td>${ev.predikat}</td>
                        <td><button type="button" class="btn btn-outline btn-xs" data-pick-grade="${s.id}">Ubah</button></td>
                      </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div class="mobile-card-list">
        ${pageRows
          .map((s) => {
            const ev = evaluateStudent(s, db.weights);
            return `<div class="m-card">
              <div class="m-card-head">
                <div><div class="mono-id">${escapeHtml(s.nim)}</div><strong>${escapeHtml(s.nama)}</strong></div>
                <span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf} · ${ev.nilaiFormatted}</span>
              </div>
              <div class="m-card-meta">
                <span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan} · ${escapeHtml(s.kelas)}</span>
                <span>IP: ${ev.bobotFormatted} (${ev.predikat})</span>
              </div>
              <div class="m-card-actions">
                <button type="button" class="btn btn-outline btn-xs" data-pick-grade="${s.id}">Input Nilai</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>

      <div class="pagination-bar">
        <span class="muted-sm">Menampilkan <strong class="tabular">${filtered.length ? start + 1 : 0}–${Math.min(start + pageSize, filtered.length)}</strong> dari <strong class="tabular">${filtered.length}</strong> data</span>
        <div class="pag-controls">
          <button type="button" class="btn btn-outline btn-xs" id="grPrev" ${page <= 1 ? 'disabled' : ''}>&larr; Prev</button>
          <span class="pag-info tabular">Hal ${page} / ${totalPages}</span>
          <button type="button" class="btn btn-outline btn-xs" id="grNext" ${page >= totalPages ? 'disabled' : ''}>Next &rarr;</button>
        </div>
      </div>
    </div>
  `;
}

function getFilteredStudentsDir() {
  const q = ui.stuSearch.trim().toLowerCase();
  return db.students.filter((s) => {
    const ev = evaluateStudent(s, db.weights);
    return (
      (ui.stuAng === 'Semua' || String(s.angkatan) === ui.stuAng) &&
      (ui.stuKls === 'Semua' || s.kelas === ui.stuKls) &&
      (ui.stuGrade === 'Semua' || ev.huruf === ui.stuGrade) &&
      (!q || s.nim.toLowerCase().includes(q) || s.nama.toLowerCase().includes(q) || String(s.github || '').toLowerCase().includes(q))
    );
  });
}

function renderStudentsView() {
  const filtered = getFilteredStudentsDir();
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.max(1, Math.min(totalPages, ui.stuPage));
  const start = (page - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      ${renderAngkatanSegmented(ui.stuAng, db.students)}
      <button type="button" class="btn btn-primary btn-sm" id="btnAddStudent">+ Tambah Mahasiswa</button>
    </div>

    <div class="card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <input type="search" id="stuSearch" class="search-input" placeholder="Cari NIM, Nama, GitHub..." value="${escapeHtml(ui.stuSearch)}" />
          <select id="stuKls" class="select-sm">
            <option value="Semua">Semua Kelas</option>
            ${KELAS_LIST.map((k) => `<option value="${k}" ${ui.stuKls === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
          <select id="stuGrade" class="select-sm">
            <option value="Semua">Semua Mutu</option>
            ${GRADE_SCALE.map((g) => `<option value="${g.huruf}" ${ui.stuGrade === g.huruf ? 'selected' : ''}>Mutu ${g.huruf}</option>`).join('')}
          </select>
        </div>
        <span class="muted-sm">Total <strong class="tabular">${filtered.length}</strong> mahasiswa</span>
      </div>

      <div class="table-wrap desktop-table">
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>NIM</th><th>Nama Lengkap</th><th>Angkatan &amp; Kelas</th><th>Tgl Lahir (SIA)</th><th>Hadir</th><th>Nilai &amp; Mutu</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${
              rows.length === 0
                ? '<tr><td colspan="8"><div class="empty-state">Tidak ada mahasiswa yang cocok.</div></td></tr>'
                : rows
                    .map((s, idx) => {
                      const ev = evaluateStudent(s, db.weights);
                      return `<tr>
                        <td class="tabular">${start + idx + 1}</td>
                        <td class="mono-id">${escapeHtml(s.nim)}</td>
                        <td><strong>${escapeHtml(s.nama)}</strong>${s.github ? `<div class="muted-xs">@${escapeHtml(s.github)}</div>` : ''}</td>
                        <td><span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan}</span> <span class="muted-sm">${escapeHtml(s.kelas)}</span></td>
                        <td class="mono-sm">${escapeHtml(s.tgl_lahir || '-')}</td>
                        <td class="tabular">${s.hadirPct ?? 0}%</td>
                        <td>
                          <strong class="tabular">${ev.nilaiFormatted}</strong>
                          <span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf}</span>
                        </td>
                        <td>
                          <div class="action-btns">
                            <button type="button" class="btn btn-outline btn-xs" data-stu-edit="${s.id}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-stu-del="${s.id}">Hapus</button>
                          </div>
                        </td>
                      </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div class="mobile-card-list">
        ${rows
          .map((s) => {
            const ev = evaluateStudent(s, db.weights);
            return `<div class="m-card">
              <div class="m-card-head">
                <div><div class="mono-id">${escapeHtml(s.nim)}</div><strong>${escapeHtml(s.nama)}</strong></div>
                <span class="badge ${gradeBadgeClass(ev.huruf)}">${ev.huruf} · ${ev.nilaiFormatted}</span>
              </div>
              <div class="m-card-meta">
                <span class="badge ${angkatanBadgeClass(s.angkatan)}">${s.angkatan} · ${escapeHtml(s.kelas)}</span>
                <span>DOB: ${escapeHtml(s.tgl_lahir || '-')}</span>
              </div>
              <div class="m-card-actions">
                <button type="button" class="btn btn-outline btn-xs" data-stu-edit="${s.id}">Edit</button>
                <button type="button" class="btn btn-danger btn-xs" data-stu-del="${s.id}">Hapus</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>

      <div class="pagination-bar">
        <span class="muted-sm">Menampilkan <strong class="tabular">${filtered.length ? start + 1 : 0}–${Math.min(start + pageSize, filtered.length)}</strong> dari <strong class="tabular">${filtered.length}</strong> mahasiswa</span>
        <div class="pag-controls">
          <button type="button" class="btn btn-outline btn-xs" id="stuPrev" ${page <= 1 ? 'disabled' : ''}>&larr; Prev</button>
          <span class="pag-info tabular">Hal ${page} / ${totalPages}</span>
          <button type="button" class="btn btn-outline btn-xs" id="stuNext" ${page >= totalPages ? 'disabled' : ''}>Next &rarr;</button>
        </div>
      </div>
    </div>
  `;
}

function renderDosenView() {
  return `
    ${renderDosenWorkloadChart(db.dosen, db.classes, db.students)}

    <div class="card">
      <div class="card-header-row">
        <div>
          <h3 class="card-title">Daftar Dosen Pengampu (Identitas NIP)</h3>
          <p class="card-sub">Kelola data dosen, NIP, bidang keahlian, dan jadwal kelas praktikum</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnAddDosen">+ Tambah Dosen</button>
      </div>

      <div class="table-wrap desktop-table">
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>NIP</th><th>Nama Lengkap &amp; Gelar</th><th>Bidang Keahlian</th><th>Kelas Diampu</th><th>Total Mhs</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${
              db.dosen.length === 0
                ? '<tr><td colspan="7"><div class="empty-state">Belum ada data dosen.</div></td></tr>'
                : db.dosen
                    .map((d, idx) => {
                      const myCls = db.classes.filter((c) => c.dosenNip === d.nip);
                      const totalStu = myCls.reduce((sum, c) => sum + db.students.filter((s) => String(s.angkatan) === String(c.angkatan) && s.kelas === c.kelas).length, 0);
                      return `<tr>
                        <td class="tabular">${idx + 1}</td>
                        <td class="mono-id">${escapeHtml(d.nip)}</td>
                        <td><strong>${escapeHtml(d.nama)}</strong><div class="muted-xs">${escapeHtml(d.email || d.prodi)}</div></td>
                        <td>${escapeHtml(d.bidang || '-')}</td>
                        <td>${myCls.map((c) => `<span class="badge ${angkatanBadgeClass(c.angkatan)}" style="margin:2px;">${c.angkatan}-${c.kelas.replace('Kelas ', '')}</span>`).join('') || '<span class="muted-xs">Belum ditugaskan</span>'}</td>
                        <td class="tabular"><strong>${totalStu}</strong> mhs</td>
                        <td>
                          <div class="action-btns">
                            <button type="button" class="btn btn-outline btn-xs" data-dos-edit="${d.id}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-dos-del="${d.id}">Hapus</button>
                          </div>
                        </td>
                      </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div class="mobile-card-list">
        ${db.dosen
          .map((d) => {
            const myCls = db.classes.filter((c) => c.dosenNip === d.nip);
            return `<div class="m-card">
              <div class="m-card-head">
                <div><div class="mono-id">NIP ${escapeHtml(d.nip)}</div><strong>${escapeHtml(d.nama)}</strong></div>
                <span class="badge badge-role-dosen">${myCls.length} Kelas</span>
              </div>
              <div class="m-card-meta"><span>${escapeHtml(d.bidang || '-')}</span></div>
              <div class="m-card-actions">
                <button type="button" class="btn btn-outline btn-xs" data-dos-edit="${d.id}">Edit</button>
                <button type="button" class="btn btn-danger btn-xs" data-dos-del="${d.id}">Hapus</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderAdminMasterView() {
  return renderAdminMasterAccountTable({
    accounts,
    filters: ui.amFilters,
    selectedIds: ui.amSelectedIds,
    showPasswords: ui.amShowPasswords,
    currentUser,
  });
}

function renderSwotView() {
  return renderSwotMatrixBoard(db.swot, ui.swotScope);
}

// ==================== CSV POPOVER & PRINT ENGINE ====================
function renderCsvPopoverContent() {
  const scopeItems =
    activeView === 'admin'
      ? `
        <div class="pop-title">Export Akun Admin Master (CSV)</div>
        <button type="button" class="pop-item" data-csv-exp="active">📥 Sesuai Filter Aktif</button>
        <button type="button" class="pop-item" data-csv-exp="all">📥 Semua Akun (${accounts.length} akun)</button>`
      : activeView === 'dosen'
      ? `
        <div class="pop-title">Export Data Dosen (CSV)</div>
        <button type="button" class="pop-item" data-csv-exp="all">📥 Semua Data Dosen (${db.dosen.length} dosen)</button>`
      : activeView === 'swot'
      ? `
        <div class="pop-title">Export Analisis SWOT (CSV)</div>
        <button type="button" class="pop-item" data-csv-exp="active">📥 Sesuai Cakupan Aktif (${escapeHtml(ui.swotScope)})</button>
        <button type="button" class="pop-item" data-csv-exp="all">📥 Semua Poin SWOT (${db.swot.length} poin)</button>`
      : `
        <div class="pop-title">Pilih Cakupan Export Excel (CSV)</div>
        <button type="button" class="pop-item" data-csv-exp="active">📥 Sesuai Filter / Kelas Aktif</button>
        <button type="button" class="pop-item" data-csv-exp="ang-2024">📥 Per Angkatan — Angkatan 2024</button>
        <button type="button" class="pop-item" data-csv-exp="ang-2025">📥 Per Angkatan — Angkatan 2025</button>
        <button type="button" class="pop-item" data-csv-exp="ang-2026">📥 Per Angkatan — Angkatan 2026</button>
        <div class="pop-divider"></div>
        <button type="button" class="pop-item" data-csv-exp="all">📥 Semua Data Lengkap (${db.students.length} mhs)</button>`;

  $('csvPopover').innerHTML = scopeItems;
  $('csvPopover').querySelectorAll('[data-csv-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('csvPopover').classList.add('hidden');
      runCsvExport(btn.dataset.csvExp);
    });
  });
}

function runCsvExport(scopeKey) {
  const sp = $('csvBtnSpinner');
  if (sp) sp.classList.remove('hidden');

  setTimeout(() => {
    let fname = '';
    if (activeView === 'admin') {
      const list = scopeKey === 'all' ? accounts : filterAndSortAccounts(accounts, ui.amFilters);
      fname = exportAccountsCsv(list, scopeKey === 'all' ? 'AdminMaster_Semua' : 'AdminMaster_Filter');
    } else if (activeView === 'dosen') {
      fname = exportDosenCsv(db.dosen, db.classes, db.students);
    } else if (activeView === 'swot') {
      const list = scopeKey === 'all' ? db.swot : filterSwotItems(db.swot, ui.swotScope);
      fname = exportSwotCsv(list, scopeKey === 'all' ? 'Global' : ui.swotScope);
    } else {
      let target = db.students;
      let tag = 'Semua';
      if (scopeKey.startsWith('ang-')) {
        const ang = scopeKey.replace('ang-', '');
        target = db.students.filter((s) => String(s.angkatan) === ang);
        tag = `Angkatan_${ang}`;
      } else if (scopeKey === 'active') {
        if (activeView === 'classes' && ui.selectedClass) {
          target = db.students.filter((s) => String(s.angkatan) === String(ui.selectedClass.angkatan) && s.kelas === ui.selectedClass.kelas);
          tag = `${ui.selectedClass.angkatan}_${ui.selectedClass.kelas}`;
        } else if (activeView === 'classes' && ui.classAng !== 'Semua') {
          target = db.students.filter((s) => String(s.angkatan) === ui.classAng);
          tag = `Angkatan_${ui.classAng}`;
        } else if (activeView === 'grading') {
          target = getFilteredGradingStudents();
          tag = `${ui.gradingAng}_${ui.gradingKls}`;
        } else if (activeView === 'students') {
          target = getFilteredStudentsDir();
          tag = `${ui.stuAng}_${ui.stuKls}`;
        }
      }
      fname = activeView === 'students' ? exportStudentsCsv(target, db.weights, tag) : exportGradesCsv(target, db.weights, tag);
    }
    if (sp) sp.classList.add('hidden');
    showToast(`Berhasil mengunduh ${fname}`);
  }, 180);
}

function getPrintReportHtml() {
  const { scope, orientation, includeCharts } = ui.printPreview;
  let studentsForPrint = db.students;
  let accountsForPrint = accounts;
  let swotForPrint = db.swot;
  let filterDesc = 'Semua Data (3 Angkatan · 15 Kelas)';

  if (scope === 'active') {
    if (activeView === 'classes' && ui.selectedClass) {
      studentsForPrint = db.students.filter((s) => String(s.angkatan) === String(ui.selectedClass.angkatan) && s.kelas === ui.selectedClass.kelas);
      filterDesc = `Angkatan ${ui.selectedClass.angkatan} · ${ui.selectedClass.kelas}`;
    } else if (activeView === 'classes' && ui.classAng !== 'Semua') {
      studentsForPrint = db.students.filter((s) => String(s.angkatan) === ui.classAng);
      filterDesc = `Angkatan ${ui.classAng} (5 Kelas)`;
    } else if (activeView === 'grading') {
      studentsForPrint = getFilteredGradingStudents();
      filterDesc = `Angkatan: ${ui.gradingAng} · Kelas: ${ui.gradingKls} · Mutu: ${ui.gradingGrade}`;
    } else if (activeView === 'students') {
      studentsForPrint = getFilteredStudentsDir();
      filterDesc = `Angkatan: ${ui.stuAng} · Kelas: ${ui.stuKls} · Mutu: ${ui.stuGrade}`;
    } else if (activeView === 'admin') {
      accountsForPrint = filterAndSortAccounts(accounts, ui.amFilters);
      filterDesc = `Role: ${ui.amFilters.role} · Angkatan: ${ui.amFilters.angkatan} · Kelas: ${ui.amFilters.kelas}`;
    } else if (activeView === 'swot') {
      swotForPrint = filterSwotItems(db.swot, ui.swotScope);
      filterDesc = ui.swotScope === 'Semua' ? 'Semua Cakupan Entitas' : ui.swotScope;
    }
  }

  return buildPrintableHtml({
    moduleType: activeView,
    orientation,
    includeCharts,
    filterDesc,
    weights: db.weights,
    students: studentsForPrint,
    classes: db.classes,
    dosen: db.dosen,
    accounts: accountsForPrint,
    swot: swotForPrint,
    currentUser,
  });
}

function openPrintModal() {
  const defaultLandscape = ['dashboard', 'grading', 'classes', 'students', 'swot'].includes(activeView);
  ui.printPreview = {
    open: true,
    scope: 'active',
    orientation: defaultLandscape ? 'landscape' : 'portrait',
    includeCharts: true,
  };
  renderPrintPreview();
}

function renderPrintPreview() {
  if (!ui.printPreview.open) {
    $('printPreviewRoot').innerHTML = '';
    return;
  }
  const html = getPrintReportHtml();
  $('printMount').innerHTML = html;
  applyDynamicPrintPageStyle(ui.printPreview.orientation);
  $('printPreviewRoot').innerHTML = renderPrintPreviewModal(ui.printPreview, html);

  $('printPreviewRoot').querySelectorAll('[data-close-print]').forEach((el) =>
    el.addEventListener('click', () => {
      ui.printPreview.open = false;
      renderPrintPreview();
    })
  );
  $('ppScope')?.addEventListener('change', (e) => {
    ui.printPreview.scope = e.target.value;
    renderPrintPreview();
  });
  $('ppOrientation')?.addEventListener('change', (e) => {
    ui.printPreview.orientation = e.target.value;
    renderPrintPreview();
  });
  $('ppIncludeCharts')?.addEventListener('change', (e) => {
    ui.printPreview.includeCharts = e.target.checked;
    renderPrintPreview();
  });
  $('btnTriggerBrowserPrint')?.addEventListener('click', () => {
    applyDynamicPrintPageStyle(ui.printPreview.orientation);
    window.print();
  });
}

// ==================== DRAWER & CONFIRM MODAL ====================
function openDrawer(kind, mode = 'add', item = null) {
  ui.drawer = { open: true, kind, mode, item };
  renderDrawer();
}

function closeDrawer() {
  ui.drawer = { open: false, kind: null, mode: 'add', item: null };
  $('drawerRoot').innerHTML = '';
}

function renderDrawer() {
  $('drawerRoot').innerHTML = renderEntityDrawer(ui.drawer);
  if (ui.drawer.open) {
    bindDrawerEvents($('drawerRoot'), ui.drawer, closeDrawer, handleDrawerSave);
  }
}

async function handleDrawerSave(kind, mode, data) {
  if (kind === 'account') {
    const payload = {
      id: Number(data.id || 0),
      role: data.role,
      username: String(data.username || '').trim(),
      nama: String(data.nama || '').trim(),
      prodi: String(data.prodi || 'S1 Teknik Informatika').trim(),
      angkatan: String(data.angkatan || '').trim(),
      kelas: String(data.kelas || '').trim(),
      tgl_lahir: String(data.tgl_lahir || '').trim(),
      password: String(data.password || data.tgl_lahir || '').trim(),
      dibuat_oleh: String(data.dibuat_oleh || 'Admin Master').trim(),
    };
    if (activeApi) {
      const res = await fetch(`${activeApi}?action=save_user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) return showToast(json.error || 'Gagal menyimpan akun.');
      accounts = json.users || accounts;
    } else {
      if (payload.id > 0) {
        const idx = accounts.findIndex((u) => u.id === payload.id);
        if (idx !== -1) Object.assign(accounts[idx], payload);
      } else {
        const nextId = accounts.length ? Math.max(...accounts.map((u) => Number(u.id) || 0)) + 1 : 1;
        accounts.push({ ...payload, id: nextId });
      }
    }
    // Sinkronkan mahasiswa/dosen baru jika belum ada
    if (payload.role === 'mahasiswa' && !db.students.some((s) => s.nim.toLowerCase() === payload.username.toLowerCase())) {
      const nextSid = db.students.length ? Math.max(...db.students.map((s) => s.id)) + 1 : 1;
      db.students.push({
        id: nextSid,
        nim: payload.username,
        nama: payload.nama,
        angkatan: payload.angkatan || detectAngkatanFromNim(payload.username),
        kelas: payload.kelas || 'Kelas A',
        prodi: payload.prodi,
        tgl_lahir: payload.tgl_lahir,
        github: '',
        hadirPct: 90,
        rubric: { func: 80, code: 80, ui: 80, doc: 80 },
        catatan: 'Ditambahkan melalui Admin Master.',
      });
      await persistDb();
    }
    saveLocalCache();
    closeDrawer();
    showToast(`Akun ${payload.username} berhasil disimpan.`);
    renderShellContent();
    return;
  }

  if (kind === 'student') {
    const id = Number(data.id || 0);
    const nim = String(data.nim || '').trim();
    const angkatan = data.angkatan || detectAngkatanFromNim(nim);
    const stuObj = {
      nim,
      nama: String(data.nama || '').trim(),
      angkatan,
      kelas: data.kelas || 'Kelas A',
      prodi: 'S1 Teknik Informatika',
      tgl_lahir: String(data.tgl_lahir || '15082005').trim(),
      github: String(data.github || '').trim(),
      hadirPct: clampScore(data.hadirPct),
      rubric: {
        func: clampScore(data.func),
        code: clampScore(data.code),
        ui: clampScore(data.ui),
        doc: clampScore(data.doc),
      },
      catatan: String(data.catatan || '').trim(),
    };
    if (id > 0) {
      const idx = db.students.findIndex((s) => s.id === id);
      if (idx !== -1) Object.assign(db.students[idx], stuObj);
    } else {
      const nextId = db.students.length ? Math.max(...db.students.map((s) => s.id)) + 1 : 1;
      db.students.push({ id: nextId, ...stuObj });
      // Tambah akun SIA otomatis untuk mahasiswa baru
      if (!accounts.some((a) => String(a.username).toLowerCase() === nim.toLowerCase())) {
        const nextAccId = accounts.length ? Math.max(...accounts.map((a) => Number(a.id) || 0)) + 1 : 1;
        accounts.push({
          id: nextAccId,
          username: nim,
          password: stuObj.tgl_lahir,
          tgl_lahir: stuObj.tgl_lahir,
          role: 'mahasiswa',
          nama: stuObj.nama,
          prodi: `S1 Teknik Informatika (${angkatan} · ${stuObj.kelas})`,
          angkatan,
          kelas: stuObj.kelas,
          semester: angkatan === '2024' ? 5 : angkatan === '2025' ? 3 : 1,
          dibuat_oleh: 'Auto-Sync AsdosHub',
        });
        await persistAllAccountsToApi();
      }
    }
    await persistDb(`Data mahasiswa ${nim} tersimpan.`);
    closeDrawer();
    renderShellContent();
    return;
  }

  if (kind === 'dosen') {
    const id = Number(data.id || 0);
    const nip = String(data.nip || '').trim();
    const dosObj = {
      nip,
      nama: String(data.nama || '').trim(),
      prodi: String(data.prodi || 'S1 Teknik Informatika').trim(),
      bidang: String(data.bidang || '').trim(),
      email: String(data.email || '').trim(),
      tgl_lahir: String(data.tgl_lahir || '10051985').trim(),
    };
    if (id > 0) {
      const idx = db.dosen.findIndex((d) => d.id === id);
      if (idx !== -1) Object.assign(db.dosen[idx], dosObj);
    } else {
      const nextId = db.dosen.length ? Math.max(...db.dosen.map((d) => d.id)) + 1 : 1;
      db.dosen.push({ id: nextId, ...dosObj });
      if (!accounts.some((a) => String(a.username) === nip)) {
        const nextAccId = accounts.length ? Math.max(...accounts.map((a) => Number(a.id) || 0)) + 1 : 1;
        accounts.push({
          id: nextAccId,
          username: nip,
          password: dosObj.tgl_lahir,
          tgl_lahir: dosObj.tgl_lahir,
          role: 'dosen',
          nama: dosObj.nama,
          prodi: dosObj.prodi,
          angkatan: '',
          kelas: '',
          semester: 0,
          dibuat_oleh: 'Admin Master',
        });
        await persistAllAccountsToApi();
      }
    }
    await persistDb(`Data dosen NIP ${nip} tersimpan.`);
    closeDrawer();
    renderShellContent();
    return;
  }

  if (kind === 'swot') {
    const id = Number(data.id || 0);
    const item = {
      quadrant: data.quadrant || 'S',
      scope: data.scope || 'Keseluruhan Sistem',
      title: String(data.title || '').trim(),
      desc: String(data.desc || '').trim(),
      weight: Math.max(1, Math.min(5, Number(data.weight || 3))),
      tag: String(data.tag || '').trim(),
    };
    if (!item.title || !item.desc) return showToast('Judul dan uraian SWOT wajib diisi.');
    if (id > 0) {
      const idx = db.swot.findIndex((x) => x.id === id);
      if (idx !== -1) Object.assign(db.swot[idx], item);
    } else {
      const nextId = db.swot.length ? Math.max(...db.swot.map((x) => x.id)) + 1 : 1;
      db.swot.push({ id: nextId, ...item });
    }
    await persistDb('Poin analisis SWOT tersimpan.');
    closeDrawer();
    renderShellContent();
  }
}

function openConfirmModal(config, onConfirm) {
  ui.confirm = { open: true, ...config };
  $('confirmRoot').innerHTML = renderConfirmDeleteModal(ui.confirm);
  $('confirmRoot').querySelectorAll('[data-close-confirm]').forEach((el) =>
    el.addEventListener('click', () => {
      ui.confirm = { open: false };
      $('confirmRoot').innerHTML = '';
    })
  );
  $('btnConfirmExecute')?.addEventListener('click', async () => {
    ui.confirm = { open: false };
    $('confirmRoot').innerHTML = '';
    await onConfirm();
  });
}

// ==================== VIEW EVENT BINDING ====================
function bindCurrentViewEvents() {
  const root = $('viewContainer');

  // Chart legend toggles & grade chart filters
  root.querySelectorAll('[data-toggle-ang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = btn.dataset.toggleAng;
      if (ui.hiddenChartAng.has(a)) ui.hiddenChartAng.delete(a);
      else ui.hiddenChartAng.add(a);
      renderShellContent();
    });
  });
  $('chartGradeAng')?.addEventListener('change', (e) => {
    ui.chartGradeAng = e.target.value;
    renderShellContent();
  });
  $('chartGradeKls')?.addEventListener('change', (e) => {
    ui.chartGradeKls = e.target.value;
    renderShellContent();
  });

  // Angkatan Segmented Control
  root.querySelectorAll('[data-seg-ang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeView === 'classes') ui.classAng = btn.dataset.segAng;
      else if (activeView === 'students') {
        ui.stuAng = btn.dataset.segAng;
        ui.stuPage = 1;
      }
      renderShellContent();
    });
  });

  // Classes Grid & Detail
  root.querySelectorAll('[data-open-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [angkatan, kelas] = btn.dataset.openClass.split('|');
      ui.selectedClass = { angkatan, kelas };
      ui.classDetailSearch = '';
      renderShellContent();
    });
  });
  $('btnBackClasses')?.addEventListener('click', () => {
    ui.selectedClass = null;
    renderShellContent();
  });
  $('clsDetailSearch')?.addEventListener('input', (e) => {
    ui.classDetailSearch = e.target.value;
    renderShellContent();
    const inp = $('clsDetailSearch');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  });
  $('btnAddStuInClass')?.addEventListener('click', () => {
    openDrawer('student', 'add', { angkatan: ui.selectedClass?.angkatan || '2025', kelas: ui.selectedClass?.kelas || 'Kelas A' });
  });
  root.querySelectorAll('[data-jump-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stu = db.students.find((s) => s.id === Number(btn.dataset.jumpGrade));
      if (!stu) return;
      ui.gradingStudentId = stu.id;
      ui.liveScores = { ...(stu.rubric || { func: 80, code: 80, ui: 80, doc: 80 }) };
      ui.gradingAng = String(stu.angkatan);
      ui.gradingKls = stu.kelas;
      activeView = 'grading';
      renderShellContent();
    });
  });

  // Grading View
  if (activeView === 'grading') {
    bindGradingWeightEvents(
      root,
      () => draftWeights,
      (next, shouldRerender) => {
        draftWeights = next;
        if (shouldRerender) {
          renderShellContent();
        } else {
          // Update live total pill & live preview without losing input focus
          const total = +(next.func + next.code + next.ui + next.doc).toFixed(2);
          const valid = Math.abs(total - 100) < 0.001;
          const pill = $('weightTotalPill');
          if (pill) {
            pill.textContent = `Total: ${total}% ${valid ? '✓ Valid' : '(Harus tepat 100%)'}`;
            pill.className = `weight-total-pill tabular ${valid ? 'is-valid' : 'is-invalid'}`;
          }
          const saveBtn = $('btnSaveWeights');
          if (saveBtn) saveBtn.disabled = !valid;
          if (valid) updateLiveScorePreviewDom(next);
        }
      },
      async (validW) => {
        if (!isWeightsValid(validW)) return showToast('Total bobot harus tepat 100%!');
        db.weights = normalizeWeights(validW);
        draftWeights = { ...db.weights };
        await persistDb(`Bobot diperbarui (${db.weights.func}/${db.weights.code}/${db.weights.ui}/${db.weights.doc}%) & seluruh nilai dihitung ulang!`);
        renderShellContent();
      },
      async (defW) => {
        db.weights = { ...defW };
        draftWeights = { ...defW };
        await persistDb('Bobot dikembalikan ke default (40/25/20/15%) & seluruh nilai dihitung ulang.');
        renderShellContent();
      }
    );

    $('gradeStuSelect')?.addEventListener('change', (e) => {
      const stu = db.students.find((s) => s.id === Number(e.target.value));
      if (!stu) return;
      ui.gradingStudentId = stu.id;
      ui.liveScores = { ...(stu.rubric || { func: 80, code: 80, ui: 80, doc: 80 }) };
      renderShellContent();
    });

    root.querySelectorAll('.live-score-inp').forEach((inp) => {
      inp.addEventListener('input', () => {
        ui.liveScores[inp.dataset.skey] = clampScore(inp.value);
        updateLiveScorePreviewDom(isWeightsValid(draftWeights) ? draftWeights : db.weights);
      });
    });

    $('btnSaveStudentScore')?.addEventListener('click', async () => {
      const stu = db.students.find((s) => s.id === Number(ui.gradingStudentId));
      if (!stu) return;
      stu.rubric = {
        func: clampScore(ui.liveScores.func),
        code: clampScore(ui.liveScores.code),
        ui: clampScore(ui.liveScores.ui),
        doc: clampScore(ui.liveScores.doc),
      };
      const ev = evaluateStudent(stu, db.weights);
      await persistDb(`Nilai ${stu.nama} disimpan: ${ev.nilaiFormatted} (${ev.huruf} — ${ev.predikat}).`);
      renderShellContent();
    });

    $('grSearch')?.addEventListener('input', (e) => {
      ui.gradingSearch = e.target.value;
      ui.gradingPage = 1;
      renderShellContent();
      const inp = $('grSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    $('grAng')?.addEventListener('change', (e) => { ui.gradingAng = e.target.value; ui.gradingPage = 1; renderShellContent(); });
    $('grKls')?.addEventListener('change', (e) => { ui.gradingKls = e.target.value; ui.gradingPage = 1; renderShellContent(); });
    $('grGrade')?.addEventListener('change', (e) => { ui.gradingGrade = e.target.value; ui.gradingPage = 1; renderShellContent(); });
    $('grPrev')?.addEventListener('click', () => { ui.gradingPage = Math.max(1, ui.gradingPage - 1); renderShellContent(); });
    $('grNext')?.addEventListener('click', () => { ui.gradingPage++; renderShellContent(); });
    root.querySelectorAll('[data-pick-grade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stu = db.students.find((s) => s.id === Number(btn.dataset.pickGrade));
        if (!stu) return;
        ui.gradingStudentId = stu.id;
        ui.liveScores = { ...(stu.rubric || { func: 80, code: 80, ui: 80, doc: 80 }) };
        renderShellContent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // Students Directory
  $('btnAddStudent')?.addEventListener('click', () => openDrawer('student', 'add'));
  $('stuSearch')?.addEventListener('input', (e) => {
    ui.stuSearch = e.target.value;
    ui.stuPage = 1;
    renderShellContent();
    const inp = $('stuSearch');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  });
  $('stuKls')?.addEventListener('change', (e) => { ui.stuKls = e.target.value; ui.stuPage = 1; renderShellContent(); });
  $('stuGrade')?.addEventListener('change', (e) => { ui.stuGrade = e.target.value; ui.stuPage = 1; renderShellContent(); });
  $('stuPrev')?.addEventListener('click', () => { ui.stuPage = Math.max(1, ui.stuPage - 1); renderShellContent(); });
  $('stuNext')?.addEventListener('click', () => { ui.stuPage++; renderShellContent(); });

  root.querySelectorAll('[data-stu-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stu = db.students.find((s) => s.id === Number(btn.dataset.stuEdit));
      if (stu) openDrawer('student', 'edit', stu);
    });
  });
  root.querySelectorAll('[data-stu-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stu = db.students.find((s) => s.id === Number(btn.dataset.stuDel));
      if (!stu) return;
      openConfirmModal(
        {
          title: 'Hapus Data Mahasiswa?',
          message: 'Data mahasiswa beserta akun SIA terkait akan dihapus permanen.',
          details: [
            { label: 'Nama', value: stu.nama },
            { label: 'NIM', value: stu.nim },
            { label: 'Angkatan / Kelas', value: `${stu.angkatan} · ${stu.kelas}` },
          ],
        },
        async () => {
          db.students = db.students.filter((s) => s.id !== stu.id);
          const acc = accounts.find((a) => String(a.username).toLowerCase() === stu.nim.toLowerCase());
          if (acc) {
            accounts = accounts.filter((a) => a.id !== acc.id);
            if (activeApi) await fetch(`${activeApi}?action=delete_user&id=${acc.id}`, { method: 'DELETE' }).catch(() => {});
          }
          await persistDb(`Mahasiswa ${stu.nama} dihapus permanen.`);
          renderShellContent();
        }
      );
    });
  });

  // Dosen View
  $('btnAddDosen')?.addEventListener('click', () => openDrawer('dosen', 'add'));
  root.querySelectorAll('[data-dos-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = db.dosen.find((x) => x.id === Number(btn.dataset.dosEdit));
      if (d) openDrawer('dosen', 'edit', d);
    });
  });
  root.querySelectorAll('[data-dos-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = db.dosen.find((x) => x.id === Number(btn.dataset.dosDel));
      if (!d) return;
      const isSelf = currentUser && String(currentUser.username) === String(d.nip);
      openConfirmModal(
        {
          title: 'Hapus Data & Akun Dosen?',
          message: 'Data dosen dan akun SIA berbasis NIP terkait akan dihapus permanen.',
          isSelfWarning: isSelf,
          details: [
            { label: 'Nama Dosen', value: d.nama },
            { label: 'NIP', value: d.nip },
            { label: 'Role', value: 'DOSEN' },
          ],
        },
        async () => {
          db.dosen = db.dosen.filter((x) => x.id !== d.id);
          const acc = accounts.find((a) => String(a.username) === String(d.nip));
          if (acc) {
            accounts = accounts.filter((a) => a.id !== acc.id);
            if (activeApi) await fetch(`${activeApi}?action=delete_user&id=${acc.id}`, { method: 'DELETE' }).catch(() => {});
          }
          await persistDb(`Dosen ${d.nama} dihapus permanen.`);
          if (isSelf) logoutSession('Akun Anda telah dihapus.');
          else renderShellContent();
        }
      );
    });
  });

  // Admin Master View (FULL CRUD TANPA TERKECUALI!)
  if (activeView === 'admin') {
    $('amSearch')?.addEventListener('input', (e) => {
      ui.amFilters.search = e.target.value;
      ui.amFilters.page = 1;
      renderShellContent();
      const inp = $('amSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    $('amFilterRole')?.addEventListener('change', (e) => { ui.amFilters.role = e.target.value; ui.amFilters.page = 1; renderShellContent(); });
    $('amFilterAng')?.addEventListener('change', (e) => { ui.amFilters.angkatan = e.target.value; ui.amFilters.page = 1; renderShellContent(); });
    $('amFilterKls')?.addEventListener('change', (e) => { ui.amFilters.kelas = e.target.value; ui.amFilters.page = 1; renderShellContent(); });
    $('btnToggleAmPw')?.addEventListener('click', () => { ui.amShowPasswords = !ui.amShowPasswords; renderShellContent(); });
    $('btnAddAccountDrawer')?.addEventListener('click', () => openDrawer('account', 'add'));
    $('amPrevPage')?.addEventListener('click', () => { ui.amFilters.page = Math.max(1, ui.amFilters.page - 1); renderShellContent(); });
    $('amNextPage')?.addEventListener('click', () => { ui.amFilters.page++; renderShellContent(); });

    root.querySelectorAll('th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const col = th.dataset.sort;
        if (ui.amFilters.sortBy === col) ui.amFilters.sortDir = ui.amFilters.sortDir === 'asc' ? 'desc' : 'asc';
        else {
          ui.amFilters.sortBy = col;
          ui.amFilters.sortDir = 'asc';
        }
        renderShellContent();
      });
    });

    $('amCheckAll')?.addEventListener('change', (e) => {
      root.querySelectorAll('.am-row-check').forEach((chk) => {
        const uid = Number(chk.dataset.uid);
        if (e.target.checked) ui.amSelectedIds.add(uid);
        else ui.amSelectedIds.delete(uid);
      });
      renderShellContent();
    });
    root.querySelectorAll('.am-row-check').forEach((chk) => {
      chk.addEventListener('change', () => {
        const uid = Number(chk.dataset.uid);
        if (chk.checked) ui.amSelectedIds.add(uid);
        else ui.amSelectedIds.delete(uid);
        renderShellContent();
      });
    });
    $('btnBulkClear')?.addEventListener('click', () => { ui.amSelectedIds.clear(); renderShellContent(); });

    $('btnBulkResetDob')?.addEventListener('click', async () => {
      const ids = [...ui.amSelectedIds];
      if (!ids.length) return;
      if (activeApi) {
        const res = await fetch(`${activeApi}?action=bulk_reset_dob`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await res.json();
        if (res.ok && json.users) accounts = json.users;
      } else {
        const set = new Set(ids);
        accounts.forEach((u) => {
          if (set.has(Number(u.id))) {
            const dob = u.tgl_lahir || '01012005';
            u.tgl_lahir = dob;
            u.password = dob;
          }
        });
      }
      ui.amSelectedIds.clear();
      saveLocalCache();
      showToast(`Password ${ids.length} akun direset ke Tanggal Lahir SIA!`);
      renderShellContent();
    });

    $('btnBulkDelete')?.addEventListener('click', () => {
      const ids = [...ui.amSelectedIds];
      if (!ids.length) return;
      const isSelfIncluded = currentUser && accounts.some((u) => ids.includes(Number(u.id)) && String(u.username).toLowerCase() === String(currentUser.username).toLowerCase());
      openConfirmModal(
        {
          title: `Hapus Massal ${ids.length} Akun?`,
          message: 'Seluruh akun terpilih (termasuk akun Sistem Demo, Dosen, atau Asdos) akan dihapus permanen dan tidak akan muncul lagi saat refresh.',
          isSelfWarning: isSelfIncluded,
          details: [{ label: 'Jumlah Akun Terpilih', value: `${ids.length} Akun` }],
          confirmLabel: `Ya, Hapus ${ids.length} Akun`,
        },
        async () => {
          const idSet = new Set(ids);
          const removedUnames = new Set(accounts.filter((u) => idSet.has(Number(u.id))).map((u) => String(u.username).toLowerCase()));
          if (activeApi) {
            const res = await fetch(`${activeApi}?action=bulk_delete_users`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids }),
            });
            const json = await res.json();
            if (res.ok && json.users) accounts = json.users;
          } else {
            accounts = accounts.filter((u) => !idSet.has(Number(u.id)));
          }
          db.students = db.students.filter((s) => !removedUnames.has(String(s.nim).toLowerCase()));
          db.dosen = db.dosen.filter((d) => !removedUnames.has(String(d.nip).toLowerCase()));
          ui.amSelectedIds.clear();
          await persistDb(`${ids.length} akun berhasil dihapus permanen.`);
          if (isSelfIncluded) logoutSession('Akun yang Anda pakai ikut terhapus. Silakan login kembali.');
          else renderShellContent();
        }
      );
    });

    root.querySelectorAll('[data-am-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const u = accounts.find((x) => Number(x.id) === Number(btn.dataset.amEdit));
        if (u) openDrawer('account', 'edit', u);
      });
    });

    root.querySelectorAll('[data-am-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const u = accounts.find((x) => Number(x.id) === Number(btn.dataset.amDel));
        if (!u) return;
        const isSelf = currentUser && String(currentUser.username).toLowerCase() === String(u.username).toLowerCase();
        openConfirmModal(
          {
            title: 'Hapus Akun Permanen?',
            message: 'Akun ini akan dihapus permanen dari Admin Master dan database SIA (tidak muncul kembali setelah refresh).',
            isSelfWarning: isSelf,
            details: [
              { label: 'Nama', value: u.nama },
              { label: 'NIM / NIP / Username', value: u.username },
              { label: 'Role', value: String(u.role || '').toUpperCase() },
              { label: 'Sumber', value: u.dibuat_oleh || 'Admin Master' },
            ],
          },
          async () => {
            if (activeApi) {
              const res = await fetch(`${activeApi}?action=delete_user&id=${u.id}`, { method: 'DELETE' });
              const json = await res.json();
              if (res.ok && json.users) accounts = json.users;
              else accounts = accounts.filter((x) => Number(x.id) !== Number(u.id));
            } else {
              accounts = accounts.filter((x) => Number(x.id) !== Number(u.id));
            }
            const uLow = String(u.username).toLowerCase();
            db.students = db.students.filter((s) => String(s.nim).toLowerCase() !== uLow);
            db.dosen = db.dosen.filter((d) => String(d.nip).toLowerCase() !== uLow);
            ui.amSelectedIds.delete(Number(u.id));
            await persistDb(`Akun ${u.username} dihapus permanen.`);
            if (isSelf) logoutSession('Akun yang sedang login telah dihapus.');
            else renderShellContent();
          }
        );
      });
    });

    $('btnResetDemoSeed')?.addEventListener('click', () => {
      openConfirmModal(
        {
          title: 'Reset Data Demo Awal?',
          message: 'Tindakan ini akan memulihkan seed awal 3 angkatan (2024–2026), 15 kelas, 6 dosen, seluruh akun demo, bobot default 40/25/20/15%, dan SWOT awal.',
          confirmLabel: 'Ya, Pulihkan Data Demo',
          tone: 'warn',
        },
        async () => {
          const seed = generateSeedDataset();
          db = seed.db;
          accounts = seed.accounts;
          draftWeights = { ...db.weights };
          ui.amSelectedIds.clear();
          await persistDb();
          await persistAllAccountsToApi();
          showToast('Data demo awal (15 kelas & seluruh akun) berhasil dipulihkan.');
          renderShellContent();
        }
      );
    });
  }

  // SWOT View
  if (activeView === 'swot') {
    root.querySelectorAll('[data-swot-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.swotScope = btn.dataset.swotScope;
        renderShellContent();
      });
    });
    $('btnAddSwot')?.addEventListener('click', () => {
      openDrawer('swot', 'add', { scope: ui.swotScope === 'Semua' ? 'Keseluruhan Sistem' : ui.swotScope });
    });
    root.querySelectorAll('[data-swot-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = db.swot.find((x) => x.id === Number(btn.dataset.swotEdit));
        if (it) openDrawer('swot', 'edit', it);
      });
    });
    root.querySelectorAll('[data-swot-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = db.swot.find((x) => x.id === Number(btn.dataset.swotDel));
        if (!it) return;
        openConfirmModal(
          {
            title: 'Hapus Poin Analisis SWOT?',
            message: 'Poin strategis ini akan dihapus dari matriks SWOT.',
            details: [
              { label: 'Judul', value: it.title },
              { label: 'Cakupan', value: it.scope },
            ],
          },
          async () => {
            db.swot = db.swot.filter((x) => x.id !== it.id);
            await persistDb('Poin SWOT dihapus.');
            renderShellContent();
          }
        );
      });
    });
  }
}

function updateLiveScorePreviewDom(weights) {
  const sc = calculateFinalScore(ui.liveScores, weights);
  const gr = convertScoreToGrade(sc);
  if ($('lpFinalVal')) $('lpFinalVal').textContent = sc.toFixed(2);
  if ($('lpHuruf')) $('lpHuruf').textContent = gr.huruf;
  if ($('lpBobot')) $('lpBobot').textContent = gr.bobot.toFixed(2);
  if ($('lpPredikat')) $('lpPredikat').textContent = gr.predikat;
  if ($('lpGradeBadge')) {
    $('lpGradeBadge').textContent = `Mutu ${gr.huruf}`;
    $('lpGradeBadge').className = `badge ${gradeBadgeClass(gr.huruf)}`;
  }
}

function renderShellContent() {
  renderSidebar();
  const meta = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];
  $('pageTitle').textContent = meta.label;
  $('pageSubtitle').textContent = meta.sub;

  let html = '';
  if (activeView === 'dashboard') html = renderDashboardView();
  else if (activeView === 'classes') html = renderClassesView();
  else if (activeView === 'grading') html = renderGradingView();
  else if (activeView === 'students') html = renderStudentsView();
  else if (activeView === 'dosen') html = renderDosenView();
  else if (activeView === 'admin') html = renderAdminMasterView();
  else if (activeView === 'swot') html = renderSwotView();

  $('viewContainer').innerHTML = html;
  renderCsvPopoverContent();
  bindCurrentViewEvents();
}

function renderAppRoot() {
  if (!currentUser) {
    $('appShell').classList.add('hidden');
    $('loginRoot').classList.remove('hidden');
    $('loginRoot').innerHTML = renderRoleLoginForm(loginRole);
    bindRoleLoginEvents(
      $('loginRoot'),
      () => loginRole,
      (nextRole) => {
        loginRole = nextRole;
        renderAppRoot();
      },
      handleLoginSubmit
    );
    return;
  }

  $('loginRoot').classList.add('hidden');
  $('appShell').classList.remove('hidden');
  renderShellContent();
}

// ==================== GLOBAL SHELL EVENTS ====================
$('btnCollapseSb').addEventListener('click', () => {
  sidebarCollapsed = !sidebarCollapsed;
  $('sidebar').classList.toggle('collapsed', sidebarCollapsed);
});

$('btnMobileMenu').addEventListener('click', () => {
  $('sidebar').classList.add('mobile-open');
  $('sidebarBackdrop').classList.remove('hidden');
});
$('sidebarBackdrop').addEventListener('click', closeMobileSidebar);
$('btnLogout').addEventListener('click', () => logoutSession());
$('topWeightChip').addEventListener('click', () => {
  activeView = 'grading';
  renderShellContent();
});

$('btnOpenCsvPop').addEventListener('click', (e) => {
  e.stopPropagation();
  $('csvPopover').classList.toggle('hidden');
  $('mobileExportMenu').classList.add('hidden');
});
$('btnMobileExport').addEventListener('click', (e) => {
  e.stopPropagation();
  $('mobileExportMenu').classList.toggle('hidden');
  $('csvPopover').classList.add('hidden');
});
$('mobCsvActive').addEventListener('click', () => { $('mobileExportMenu').classList.add('hidden'); runCsvExport('active'); });
$('mobCsvAll').addEventListener('click', () => { $('mobileExportMenu').classList.add('hidden'); runCsvExport('all'); });
$('mobPrintA4').addEventListener('click', () => { $('mobileExportMenu').classList.add('hidden'); openPrintModal(); });
$('btnOpenPrintModal').addEventListener('click', openPrintModal);

document.addEventListener('click', (e) => {
  if (!e.target.closest('.popover-anchor')) {
    $('csvPopover')?.classList.add('hidden');
    $('mobileExportMenu')?.classList.add('hidden');
  }
});

initChartTooltips();
bootstrapData();
