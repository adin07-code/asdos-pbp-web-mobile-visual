/**
 * AdminMasterAccountTable.js
 * Panel Admin Master Full CRUD TANPA TERKECUALI:
 * - Seluruh baris (Mahasiswa, Dosen, Asdos, Sistem Demo, Auto-Sync AsdosHub) memiliki tombol Edit & Hapus.
 * - Live search, filter Role, filter Angkatan/Kelas, multi-column sorting, bulk delete, bulk reset password ke Tanggal Lahir SIA.
 * - Pagination ringan untuk ratusan akun (450–750+) + tombol terpisah "Reset Data Demo".
 */

import { angkatanBadgeClass, escapeHtml } from './GradeCalculationHelper.js';
import { ANGKATAN_LIST, KELAS_LIST } from './SeedDataGenerator.js';

export function filterAndSortAccounts(accounts, filters) {
  const q = (filters.search || '').trim().toLowerCase();
  const role = filters.role || 'Semua';
  const ang = filters.angkatan || 'Semua';
  const kls = filters.kelas || 'Semua';
  const sortBy = filters.sortBy || 'id';
  const sortDir = filters.sortDir === 'desc' ? -1 : 1;

  const filtered = accounts.filter((u) => {
    const matchRole = role === 'Semua' || u.role === role;
    const matchAng = ang === 'Semua' || String(u.angkatan || '') === ang || (u.role === 'mahasiswa' && String(u.username || '').startsWith(ang.slice(2)));
    const matchKls = kls === 'Semua' || String(u.kelas || '') === kls || String(u.prodi || '').includes(kls);
    const matchQ =
      !q ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.nama || '').toLowerCase().includes(q) ||
      String(u.prodi || '').toLowerCase().includes(q) ||
      String(u.dibuat_oleh || '').toLowerCase().includes(q);
    return matchRole && matchAng && matchKls && matchQ;
  });

  filtered.sort((a, b) => {
    const va = String(a[sortBy] ?? '').toLowerCase();
    const vb = String(b[sortBy] ?? '').toLowerCase();
    if (sortBy === 'id') return (Number(a.id) - Number(b.id)) * sortDir;
    return va.localeCompare(vb, 'id') * sortDir;
  });

  return filtered;
}

export function renderAdminMasterAccountTable({ accounts, filters, selectedIds, showPasswords, currentUser }) {
  const sorted = filterAndSortAccounts(accounts, filters);
  const pageSize = Number(filters.pageSize || 20);
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number(filters.page || 1)));
  const start = (page - 1) * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  const allOnPageSelected = pageRows.length > 0 && pageRows.every((u) => selectedIds.has(Number(u.id)));
  const selectedCount = selectedIds.size;

  const sortIcon = (col) => {
    if (filters.sortBy !== col) return '<span class="sort-ind">⇅</span>';
    return `<span class="sort-ind active">${filters.sortDir === 'desc' ? '↓' : '↑'}</span>`;
  };

  const roleBadge = (r) => {
    if (r === 'dosen') return '<span class="badge badge-role-dosen">DOSEN</span>';
    if (r === 'asdos') return '<span class="badge badge-role-asdos">ASDOS</span>';
    return '<span class="badge badge-role-mhs">MAHASISWA</span>';
  };

  const sourceBadge = (src) => {
    const s = String(src || 'Admin Master');
    if (s.toLowerCase().includes('demo')) return `<span class="badge badge-src-demo">${escapeHtml(s)}</span>`;
    if (s.toLowerCase().includes('auto-sync')) return `<span class="badge badge-src-sync">${escapeHtml(s)}</span>`;
    return `<span class="badge badge-neutral">${escapeHtml(s)}</span>`;
  };

  const mhsCount = accounts.filter((a) => a.role === 'mahasiswa').length;
  const dosCount = accounts.filter((a) => a.role === 'dosen').length;
  const asdCount = accounts.filter((a) => a.role === 'asdos').length;

  return `
    <div class="admin-stats-strip">
      <div class="mini-stat"><span>Total Akun</span><strong class="tabular">${accounts.length}</strong></div>
      <div class="mini-stat"><span>Mahasiswa (NIM)</span><strong class="tabular">${mhsCount}</strong></div>
      <div class="mini-stat"><span>Dosen (NIDN)</span><strong class="tabular">${dosCount}</strong></div>
      <div class="mini-stat"><span>Asdos / Operator</span><strong class="tabular">${asdCount}</strong></div>
      <div class="mini-stat"><span>Hasil Filter</span><strong class="tabular">${sorted.length}</strong></div>
    </div>

    <div class="card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <input type="search" id="amSearch" class="search-input" placeholder="Cari NIM, NIDN, Username, Nama, Sumber..." value="${escapeHtml(filters.search || '')}" />
          <select id="amFilterRole" class="select-sm">
            <option value="Semua" ${filters.role === 'Semua' ? 'selected' : ''}>Semua Role</option>
            <option value="mahasiswa" ${filters.role === 'mahasiswa' ? 'selected' : ''}>Mahasiswa</option>
            <option value="dosen" ${filters.role === 'dosen' ? 'selected' : ''}>Dosen</option>
            <option value="asdos" ${filters.role === 'asdos' ? 'selected' : ''}>Asdos / Operator</option>
          </select>
          <select id="amFilterAng" class="select-sm">
            <option value="Semua" ${filters.angkatan === 'Semua' ? 'selected' : ''}>Semua Angkatan</option>
            ${ANGKATAN_LIST.map((a) => `<option value="${a}" ${filters.angkatan === a ? 'selected' : ''}>${a}</option>`).join('')}
          </select>
          <select id="amFilterKls" class="select-sm">
            <option value="Semua" ${filters.kelas === 'Semua' ? 'selected' : ''}>Semua Kelas</option>
            ${KELAS_LIST.map((k) => `<option value="${k}" ${filters.kelas === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>

        <div class="toolbar-right">
          <button type="button" class="btn btn-outline btn-sm" id="btnToggleAmPw">
            ${showPasswords ? '🙈 Sembunyikan Password' : '👁 Tampilkan Password'}
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="btnAddAccountDrawer">
            + Tambah Akun
          </button>
          <button type="button" class="btn btn-ghost btn-sm" id="btnResetDemoSeed" title="Pulihkan data seed awal 15 kelas">
            ↺ Reset Data Demo
          </button>
        </div>
      </div>

      ${
        selectedCount > 0
          ? `<div class="bulk-bar">
              <span><strong>${selectedCount}</strong> akun dipilih</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm" id="btnBulkResetDob">🔑 Reset Password ke Tanggal Lahir SIA</button>
                <button type="button" class="btn btn-danger btn-sm" id="btnBulkDelete">🗑 Hapus Massal (${selectedCount})</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btnBulkClear">Batal Pilih</button>
              </div>
            </div>`
          : ''
      }

      <div class="table-wrap desktop-table">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:36px;"><input type="checkbox" id="amCheckAll" ${allOnPageSelected ? 'checked' : ''} aria-label="Pilih semua baris halaman ini" /></th>
              <th class="sortable" data-sort="username">NIM / NIDN / USERNAME ${sortIcon('username')}</th>
              <th class="sortable" data-sort="nama">NAMA &amp; PRODI ${sortIcon('nama')}</th>
              <th class="sortable" data-sort="role">ROLE ${sortIcon('role')}</th>
              <th>PASSWORD (TGL LAHIR)</th>
              <th class="sortable" data-sort="dibuat_oleh">SUMBER ${sortIcon('dibuat_oleh')}</th>
              <th style="width:142px;">AKSI</th>
            </tr>
          </thead>
          <tbody>
            ${
              pageRows.length === 0
                ? `<tr><td colspan="7"><div class="empty-state">Tidak ada akun yang cocok dengan filter pencarian.</div></td></tr>`
                : pageRows
                    .map((u) => {
                      const isMe = currentUser && String(currentUser.username).toLowerCase() === String(u.username).toLowerCase();
                      const checked = selectedIds.has(Number(u.id)) ? 'checked' : '';
                      const ang = u.angkatan || (u.role === 'mahasiswa' && /^(24|25|26)/.test(String(u.username)) ? `20${String(u.username).slice(0, 2)}` : '');
                      return `
                        <tr class="${isMe ? 'row-current-user' : ''}">
                          <td><input type="checkbox" class="am-row-check" data-uid="${u.id}" ${checked} /></td>
                          <td>
                            <div class="mono-id">${escapeHtml(u.username)}</div>
                            ${ang ? `<span class="badge ${angkatanBadgeClass(ang)}" style="margin-top:3px;">${ang}${u.kelas ? ' · ' + escapeHtml(u.kelas) : ''}</span>` : ''}
                          </td>
                          <td>
                            <strong>${escapeHtml(u.nama)}</strong> ${isMe ? '<span class="badge badge-me">Sedang Login</span>' : ''}
                            <div class="muted-sm">${escapeHtml(u.prodi || 'S1 Teknik Informatika')}</div>
                          </td>
                          <td>${roleBadge(u.role)}</td>
                          <td>
                            <code class="pw-code">${showPasswords ? escapeHtml(u.password || '-') : '••••••••'}</code>
                            ${u.tgl_lahir ? `<div class="muted-xs">DOB: ${escapeHtml(u.tgl_lahir)}</div>` : ''}
                          </td>
                          <td>${sourceBadge(u.dibuat_oleh)}</td>
                          <td>
                            <div class="action-btns">
                              <button type="button" class="btn btn-outline btn-xs" data-am-edit="${u.id}">Edit</button>
                              <button type="button" class="btn btn-danger btn-xs" data-am-del="${u.id}">Hapus</button>
                            </div>
                          </td>
                        </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <!-- Mobile Card List -->
      <div class="mobile-card-list">
        ${
          pageRows.length === 0
            ? `<div class="empty-state">Tidak ada akun ditemukan.</div>`
            : pageRows
                .map((u) => {
                  const isMe = currentUser && String(currentUser.username).toLowerCase() === String(u.username).toLowerCase();
                  return `
                    <div class="m-card">
                      <div class="m-card-head">
                        <div>
                          <div class="mono-id">${escapeHtml(u.username)}</div>
                          <strong>${escapeHtml(u.nama)}</strong> ${isMe ? '<span class="badge badge-me">Anda</span>' : ''}
                        </div>
                        ${roleBadge(u.role)}
                      </div>
                      <div class="m-card-meta">
                        <span>${escapeHtml(u.prodi || '-')}</span>
                        <span>PW: <code>${showPasswords ? escapeHtml(u.password || '-') : '••••••••'}</code></span>
                        <span>${sourceBadge(u.dibuat_oleh)}</span>
                      </div>
                      <div class="m-card-actions">
                        <button type="button" class="btn btn-outline btn-xs" data-am-edit="${u.id}">Edit</button>
                        <button type="button" class="btn btn-danger btn-xs" data-am-del="${u.id}">Hapus</button>
                      </div>
                    </div>`;
                })
                .join('')
        }
      </div>

      <div class="pagination-bar">
        <span class="muted-sm">Menampilkan <strong class="tabular">${sorted.length ? start + 1 : 0}–${Math.min(start + pageSize, sorted.length)}</strong> dari <strong class="tabular">${sorted.length}</strong> akun</span>
        <div class="pag-controls">
          <button type="button" class="btn btn-outline btn-xs" id="amPrevPage" ${page <= 1 ? 'disabled' : ''}>&larr; Prev</button>
          <span class="pag-info tabular">Hal ${page} / ${totalPages}</span>
          <button type="button" class="btn btn-outline btn-xs" id="amNextPage" ${page >= totalPages ? 'disabled' : ''}>Next &rarr;</button>
        </div>
      </div>
    </div>
  `;
}
