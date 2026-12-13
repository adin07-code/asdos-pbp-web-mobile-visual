/**
 * EntityDrawerForm.js
 * Slide-over Drawer ergonomis untuk Tambah/Edit:
 * - Akun Admin Master (Mahasiswa / Dosen / Asdos)
 * - Data Mahasiswa (termasuk nilai rubrik & auto-sync akun)
 * - Data Dosen (berbasis NIP)
 * - Item Analisis SWOT Global
 */

import { detectAngkatanFromNim, escapeHtml } from './GradeCalculationHelper.js';
import { ANGKATAN_LIST, KELAS_LIST } from './SeedDataGenerator.js';

export const SWOT_SCOPES = [
  'Keseluruhan Sistem',
  'Angkatan & Kelas (2024–2026)',
  'Data Mahasiswa & Nilai',
  'Data Dosen',
  'Data Akun Admin Master',
];

export function renderEntityDrawer(drawerState) {
  if (!drawerState || !drawerState.open) return '';
  const { kind, mode, item } = drawerState;
  const isEdit = mode === 'edit';
  const d = item || {};

  let title = '';
  let body = '';

  if (kind === 'account') {
    title = isEdit ? `Edit Akun: ${d.username}` : 'Tambah Akun SIA Baru';
    const role = d.role || 'mahasiswa';
    body = `
      <form id="drawerForm" novalidate>
        <input type="hidden" name="id" value="${d.id || 0}" />
        <div class="fg">
          <label>Role Akun</label>
          <select name="role" id="drRole">
            <option value="mahasiswa" ${role === 'mahasiswa' ? 'selected' : ''}>Mahasiswa (NIM)</option>
            <option value="dosen" ${role === 'dosen' ? 'selected' : ''}>Dosen (NIP)</option>
            <option value="asdos" ${role === 'asdos' ? 'selected' : ''}>Asdos / Operator</option>
          </select>
        </div>
        <div class="fg">
          <label id="drUsernameLabel">${role === 'dosen' ? 'NIP Dosen (Angka)' : role === 'mahasiswa' ? 'NIM Mahasiswa (Prefix 24/25/26)' : 'Username Asdos / Operator'}</label>
          <input type="text" name="username" id="drUsername" class="input-mono" value="${escapeHtml(d.username || '')}" placeholder="Contoh: 2505111050 / 198911032018011003" required />
          <small class="field-error hidden" id="drUserErr"></small>
        </div>
        <div class="fg">
          <label>Nama Lengkap &amp; Gelar</label>
          <input type="text" name="nama" value="${escapeHtml(d.nama || '')}" placeholder="Nama lengkap..." required />
        </div>
        <div class="form-row-2">
          <div class="fg">
            <label>Angkatan (Mahasiswa)</label>
            <select name="angkatan" id="drAngkatan">
              <option value="">—</option>
              ${ANGKATAN_LIST.map((a) => `<option value="${a}" ${String(d.angkatan || '') === a ? 'selected' : ''}>${a}</option>`).join('')}
            </select>
          </div>
          <div class="fg">
            <label>Kelas</label>
            <select name="kelas" id="drKelas">
              <option value="">—</option>
              ${KELAS_LIST.map((k) => `<option value="${k}" ${String(d.kelas || '') === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="fg">
          <label>Program Studi / Unit</label>
          <input type="text" name="prodi" value="${escapeHtml(d.prodi || 'S1 Teknik Informatika')}" required />
        </div>
        <div class="form-row-2">
          <div class="fg">
            <label>Tanggal Lahir (Format DDMMYYYY)</label>
            <input type="text" name="tgl_lahir" id="drDob" class="input-mono" value="${escapeHtml(d.tgl_lahir || d.password || '15082005')}" placeholder="DDMMYYYY" required />
            <small class="field-hint">Standar password akun SIA.</small>
          </div>
          <div class="fg">
            <label>Password Akun SIA</label>
            <div class="pw-wrap">
              <input type="password" name="password" id="drPassword" class="input-mono" value="${escapeHtml(d.password || d.tgl_lahir || '15082005')}" required />
              <button type="button" class="pw-eye-btn" id="drTogglePw">Lihat</button>
            </div>
          </div>
        </div>
        <div class="fg">
          <label>Sumber Akun</label>
          <input type="text" name="dibuat_oleh" value="${escapeHtml(d.dibuat_oleh || 'Admin Master')}" />
        </div>
        <div class="drawer-foot">
          <button type="button" class="btn btn-ghost" data-close-drawer>Batal</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Buat Akun'}</button>
        </div>
      </form>
    `;
  } else if (kind === 'student') {
    title = isEdit ? `Edit Mahasiswa: ${d.nim}` : 'Tambah Mahasiswa Praktikum';
    const r = d.rubric || { func: 80, code: 80, ui: 80, doc: 80 };
    body = `
      <form id="drawerForm" novalidate>
        <input type="hidden" name="id" value="${d.id || 0}" />
        <div class="form-row-2">
          <div class="fg">
            <label>NIM (Prefix 24 / 25 / 26)</label>
            <input type="text" name="nim" id="drNim" class="input-mono" value="${escapeHtml(d.nim || '')}" placeholder="2505111099" required />
            <small class="field-error hidden" id="drUserErr"></small>
          </div>
          <div class="fg">
            <label>Angkatan</label>
            <select name="angkatan" id="drAngkatan">
              ${ANGKATAN_LIST.map((a) => `<option value="${a}" ${String(d.angkatan || '2025') === a ? 'selected' : ''}>${a}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="fg">
          <label>Nama Lengkap</label>
          <input type="text" name="nama" value="${escapeHtml(d.nama || '')}" required />
        </div>
        <div class="form-row-2">
          <div class="fg">
            <label>Kelas</label>
            <select name="kelas">
              ${KELAS_LIST.map((k) => `<option value="${k}" ${(d.kelas || 'Kelas A') === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </div>
          <div class="fg">
            <label>Tanggal Lahir / Password SIA (DDMMYYYY)</label>
            <input type="text" name="tgl_lahir" class="input-mono" value="${escapeHtml(d.tgl_lahir || '15082005')}" required />
          </div>
        </div>
        <div class="form-row-2">
          <div class="fg">
            <label>Kehadiran (%)</label>
            <input type="number" name="hadirPct" min="0" max="100" value="${d.hadirPct ?? 90}" />
          </div>
          <div class="fg">
            <label>Username GitHub</label>
            <input type="text" name="github" value="${escapeHtml(d.github || '')}" placeholder="username-git" />
          </div>
        </div>
        <div class="fg">
          <label>Nilai Komponen Rubrik (0–100)</label>
          <div class="form-row-2">
            <div><small class="muted-xs">Fungsionalitas</small><input type="number" name="func" min="0" max="100" step="0.5" value="${r.func}" /></div>
            <div><small class="muted-xs">Struktur Kode</small><input type="number" name="code" min="0" max="100" step="0.5" value="${r.code}" /></div>
            <div><small class="muted-xs">UI/UX &amp; Error</small><input type="number" name="ui" min="0" max="100" step="0.5" value="${r.ui}" /></div>
            <div><small class="muted-xs">Dok, Git &amp; Demo</small><input type="number" name="doc" min="0" max="100" step="0.5" value="${r.doc}" /></div>
          </div>
        </div>
        <div class="fg">
          <label>Catatan Bimbingan</label>
          <textarea name="catatan" rows="2">${escapeHtml(d.catatan || '')}</textarea>
        </div>
        <div class="drawer-foot">
          <button type="button" class="btn btn-ghost" data-close-drawer>Batal</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Mahasiswa' : 'Tambah Mahasiswa'}</button>
        </div>
      </form>
    `;
  } else if (kind === 'dosen') {
    title = isEdit ? `Edit Dosen: ${d.nip}` : 'Tambah Dosen Pengampu';
    body = `
      <form id="drawerForm" novalidate>
        <input type="hidden" name="id" value="${d.id || 0}" />
        <div class="fg">
          <label>NIP Dosen (Hanya Angka)</label>
          <input type="text" name="nip" id="drNip" class="input-mono" value="${escapeHtml(d.nip || '')}" placeholder="198805122019031009" required />
          <small class="field-error hidden" id="drUserErr"></small>
        </div>
        <div class="fg">
          <label>Nama Lengkap &amp; Gelar</label>
          <input type="text" name="nama" value="${escapeHtml(d.nama || '')}" placeholder="Dr. ..., M.Kom." required />
        </div>
        <div class="fg">
          <label>Program Studi</label>
          <input type="text" name="prodi" value="${escapeHtml(d.prodi || 'S1 Teknik Informatika')}" required />
        </div>
        <div class="fg">
          <label>Bidang Keahlian</label>
          <input type="text" name="bidang" value="${escapeHtml(d.bidang || 'Pemrograman Berbasis Platform')}" />
        </div>
        <div class="form-row-2">
          <div class="fg">
            <label>Email Kampus</label>
            <input type="email" name="email" value="${escapeHtml(d.email || '')}" placeholder="dosen@umc.ac.id" />
          </div>
          <div class="fg">
            <label>Tanggal Lahir / Password SIA (DDMMYYYY)</label>
            <input type="text" name="tgl_lahir" class="input-mono" value="${escapeHtml(d.tgl_lahir || '10051985')}" required />
          </div>
        </div>
        <div class="drawer-foot">
          <button type="button" class="btn btn-ghost" data-close-drawer>Batal</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Dosen' : 'Tambah Dosen'}</button>
        </div>
      </form>
    `;
  } else if (kind === 'swot') {
    title = isEdit ? 'Edit Poin Analisis SWOT' : 'Tambah Poin Analisis SWOT';
    body = `
      <form id="drawerForm" novalidate>
        <input type="hidden" name="id" value="${d.id || 0}" />
        <div class="form-row-2">
          <div class="fg">
            <label>Kuadran SWOT</label>
            <select name="quadrant">
              <option value="S" ${(d.quadrant || 'S') === 'S' ? 'selected' : ''}>Strengths (Kekuatan)</option>
              <option value="W" ${d.quadrant === 'W' ? 'selected' : ''}>Weaknesses (Kelemahan)</option>
              <option value="O" ${d.quadrant === 'O' ? 'selected' : ''}>Opportunities (Peluang)</option>
              <option value="T" ${d.quadrant === 'T' ? 'selected' : ''}>Threats (Ancaman)</option>
            </select>
          </div>
          <div class="fg">
            <label>Bobot / Prioritas (1–5)</label>
            <input type="number" name="weight" min="1" max="5" value="${d.weight || 4}" required />
          </div>
        </div>
        <div class="fg">
          <label>Cakupan Entitas Data</label>
          <select name="scope">
            ${SWOT_SCOPES.map((sc) => `<option value="${sc}" ${(d.scope || SWOT_SCOPES[0]) === sc ? 'selected' : ''}>${sc}</option>`).join('')}
          </select>
        </div>
        <div class="fg">
          <label>Judul Poin SWOT</label>
          <input type="text" name="title" value="${escapeHtml(d.title || '')}" placeholder="Ringkasan temuan strategis..." required />
        </div>
        <div class="fg">
          <label>Uraian / Strategi Tindak Lanjut</label>
          <textarea name="desc" rows="3" required>${escapeHtml(d.desc || '')}</textarea>
        </div>
        <div class="fg">
          <label>Tag Referensi Entitas</label>
          <input type="text" name="tag" value="${escapeHtml(d.tag || '')}" placeholder="Misal: Angkatan 2026 / Beban Dosen / Rubrik A–E" />
        </div>
        <div class="drawer-foot">
          <button type="button" class="btn btn-ghost" data-close-drawer>Batal</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Poin SWOT' : 'Tambahkan Poin'}</button>
        </div>
      </form>
    `;
  }

  return `
    <div class="drawer-backdrop" data-close-drawer></div>
    <aside class="slide-drawer" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="drawer-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="icon-close-btn" data-close-drawer>&times;</button>
      </div>
      <div class="drawer-body">${body}</div>
    </aside>
  `;
}

export function bindDrawerEvents(root, drawerState, onClose, onSave) {
  root.querySelectorAll('[data-close-drawer]').forEach((el) => el.addEventListener('click', onClose));

  const drRole = root.querySelector('#drRole');
  const drUser = root.querySelector('#drUsername');
  const drAng = root.querySelector('#drAngkatan');
  const drDob = root.querySelector('#drDob');
  const drPw = root.querySelector('#drPassword');
  const drTogglePw = root.querySelector('#drTogglePw');
  const drNim = root.querySelector('#drNim');

  if (drTogglePw && drPw) {
    drTogglePw.addEventListener('click', () => {
      const show = drPw.type === 'password';
      drPw.type = show ? 'text' : 'password';
      drTogglePw.textContent = show ? 'Tutup' : 'Lihat';
    });
  }
  if (drDob && drPw && drawerState.mode === 'add') {
    drDob.addEventListener('input', () => {
      drPw.value = drDob.value;
    });
  }
  if (drRole) {
    drRole.addEventListener('change', () => {
      const lbl = root.querySelector('#drUsernameLabel');
      if (!lbl) return;
      lbl.textContent = drRole.value === 'dosen' ? 'NIP Dosen (Angka)' : drRole.value === 'mahasiswa' ? 'NIM Mahasiswa (Prefix 24/25/26)' : 'Username Asdos / Operator';
    });
  }
  if (drUser && drAng) {
    drUser.addEventListener('input', () => {
      if ((drRole?.value || '') === 'mahasiswa' && /^(24|25|26)/.test(drUser.value.trim())) {
        drAng.value = detectAngkatanFromNim(drUser.value.trim());
      }
    });
  }
  if (drNim && drAng) {
    drNim.addEventListener('input', () => {
      if (/^(24|25|26)/.test(drNim.value.trim())) {
        drAng.value = detectAngkatanFromNim(drNim.value.trim());
      }
    });
  }

  const form = root.querySelector('#drawerForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      const errEl = root.querySelector('#drUserErr');
      if (errEl) errEl.classList.add('hidden');

      if (drawerState.kind === 'account') {
        const u = String(data.username || '').trim();
        if (data.role === 'mahasiswa' && !/^(24|25|26)\d+$/.test(u)) {
          if (errEl) {
            errEl.textContent = 'NIM Mahasiswa harus angka dengan prefix 24, 25, atau 26.';
            errEl.classList.remove('hidden');
          }
          return;
        }
        if (data.role === 'dosen' && !/^\d{8,}$/.test(u)) {
          if (errEl) {
            errEl.textContent = 'NIP Dosen harus berupa angka (minimal 8 digit).';
            errEl.classList.remove('hidden');
          }
          return;
        }
      }
      if (drawerState.kind === 'student' && !/^(24|25|26)\d+$/.test(String(data.nim || '').trim())) {
        if (errEl) {
          errEl.textContent = 'NIM Mahasiswa harus angka dengan prefix angkatan 24/25/26.';
          errEl.classList.remove('hidden');
        }
        return;
      }
      if (drawerState.kind === 'dosen' && !/^\d{8,}$/.test(String(data.nip || '').trim())) {
        if (errEl) {
          errEl.textContent = 'NIP Dosen harus berupa angka (minimal 8 digit).';
          errEl.classList.remove('hidden');
        }
        return;
      }

      onSave(drawerState.kind, drawerState.mode, data);
    });
  }
}
