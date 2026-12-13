const API_LOGIN = '/api/login';
const API_REGISTER = '/api/register';
const API_USERS = '/api/users';
const API_SIA = '/api/sia';
const API_KRS = '/api/krs';
const API_KOMPLAIN = '/api/komplain';
const SESSION_KEY = 'sia_umc_session_v1';

const $ = (id) => document.getElementById(id);
let siaState = null;
let currentUser = null;

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function krsBadge(status) {
  if (status === 'Disetujui') return 'badge-acc';
  if (status === 'Diverifikasi Asdos') return 'badge-verif';
  if (status === 'Ditolak') return 'badge-rej';
  return 'badge-wait';
}

function ticketBadge(status) {
  if (status.startsWith('Selesai')) return 'badge-acc';
  if (status.startsWith('Diverifikasi') || status.startsWith('ACC Dosen')) return 'badge-verif';
  if (status === 'Ditolak') return 'badge-rej';
  return 'badge-wait';
}

// ==================== AUTH & ROLE ROUTING ====================
async function performLogin(username, password) {
  $('loginError').classList.add('hidden');
  try {
    const res = await fetch(API_LOGIN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      $('loginError').textContent = json.error || 'Login gagal.';
      $('loginError').classList.remove('hidden');
      return;
    }
    currentUser = json.user;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    enterPortal();
    showToast(`Selamat datang, ${currentUser.nama}!`);
  } catch {
    $('loginError').textContent = 'Gagal terhubung ke server autentikasi SIA.';
    $('loginError').classList.remove('hidden');
  }
}

window.quickLogin = (u, p) => {
  $('loginUser').value = u;
  $('loginPass').value = p;
  performLogin(u, p);
};

function enterPortal() {
  if (!currentUser) {
    $('loginScreen').classList.remove('hidden');
    $('appShell').classList.add('hidden');
    return;
  }
  $('loginScreen').classList.add('hidden');
  $('appShell').classList.remove('hidden');

  const topbar = $('appTopbar');
  topbar.classList.remove('theme-dosen', 'theme-asdos');

  document.querySelectorAll('.role-view').forEach((v) => v.classList.add('hidden'));
  $(`view-${currentUser.role}`).classList.remove('hidden');
  $('loggedUserChip').textContent = `${currentUser.nama} (${currentUser.username})`;

  if (currentUser.role === 'mahasiswa') {
    $('portalTitle').textContent = 'SIA Mahasiswa';
    $('portalRoleBadge').textContent = 'MAHASISWA';
    $('portalSubtitle').textContent = 'Portal Akademik Mahasiswa — Universitas Muhammadiyah Cirebon';
  } else if (currentUser.role === 'dosen') {
    topbar.classList.add('theme-dosen');
    $('portalTitle').textContent = 'Portal Dosen';
    $('portalRoleBadge').textContent = 'DOSEN WALI / PENGAMPU';
    $('portalSubtitle').textContent = 'Validasi KRS Final, Penilaian KHS & ACC Perbaikan — UMC';
  } else {
    topbar.classList.add('theme-asdos');
    $('portalTitle').textContent = 'Portal Asdos';
    $('portalRoleBadge').textContent = 'ASDOS / OPERATOR';
    $('portalSubtitle').textContent = 'Verifikasi KRS & Pusat ACC Komplain Dua Arah (Mahasiswa ↔ Dosen)';
  }

  fetchSia();
}

async function fetchSia() {
  try {
    const res = await fetch(API_SIA);
    siaState = await res.json();
    renderCurrentRole();
  } catch {
    showToast('Gagal mengambil data SIA.');
  }
}

function renderTicketCard(t, role) {
  const asdosBox = `
    <div class="ds-box ${t.acc_asdos ? 'ok' : ''}">
      <strong>Verifikasi Asdos (Operator):</strong> ${t.acc_asdos ? '✅ Disetujui Asdos' : '⏳ Menunggu Asdos'}<br/>
      <small>${escapeHtml(t.catatan_asdos || 'Belum ada catatan verifikasi.')}</small>
    </div>`;
  const dosenBox = `
    <div class="ds-box ${t.acc_dosen ? 'ok' : ''}">
      <strong>Persetujuan Dosen:</strong> ${t.acc_dosen ? '✅ Disetujui Dosen' : '⏳ Menunggu Dosen'}<br/>
      <small>${escapeHtml(t.catatan_dosen || 'Belum ada tanggapan dosen.')}</small>
    </div>`;

  let controls = '';
  if (role === 'asdos') {
    controls = `
      <div class="ticket-actions">
        <input type="text" id="note-asdos-${t.id}" value="${escapeHtml(t.catatan_asdos || '')}" placeholder="Tulis catatan verifikasi / hasil cek praktikum..." />
        <button class="btn btn-verif btn-sm" onclick="actTicket(${t.id}, 'asdos', true)">Verifikasi &amp; ACC Asdos</button>
        <button class="btn btn-danger btn-sm" onclick="actTicket(${t.id}, 'asdos', false)">Tolak</button>
      </div>`;
  } else if (role === 'dosen') {
    controls = `
      <div class="ticket-actions">
        <input type="text" id="note-dosen-${t.id}" value="${escapeHtml(t.catatan_dosen || '')}" placeholder="Tulis tanggapan / keputusan dosen..." />
        <button class="btn btn-acc btn-sm" onclick="actTicket(${t.id}, 'dosen', true)">ACC Final Dosen</button>
        <button class="btn btn-danger btn-sm" onclick="actTicket(${t.id}, 'dosen', false)">Tolak</button>
      </div>`;
  }

  return `
    <div class="ticket-card">
      <div class="ticket-top">
        <div>
          <strong>#${t.id} [${escapeHtml(t.kode_mk)}] ${escapeHtml(t.kategori)}</strong>
          <div style="font-size:0.76rem;color:#64748b;">Diajukan oleh: <strong>${escapeHtml(t.pengaju)}</strong> &bull; ${escapeHtml(t.tanggal)}</div>
        </div>
        <span class="badge ${ticketBadge(t.status)}">${escapeHtml(t.status)}</span>
      </div>
      <p class="ticket-desc">${escapeHtml(t.deskripsi)}</p>
      <div class="dual-status">${asdosBox}${dosenBox}</div>
      ${controls}
    </div>`;
}

function renderCurrentRole() {
  if (!siaState || !currentUser) return;
  const m = siaState.mahasiswa || {};
  const r = siaState.ringkasan || {};
  const mkList = siaState.mata_kuliah || [];
  const kompList = siaState.komplain || [];
  const peng = siaState.pengumuman || [];
  const ipkStr = Number(r.ipk || 0).toFixed(2);

  if (currentUser.role === 'mahasiswa') {
    $('mhsNama').textContent = currentUser.nama || m.nama || 'Adin Nugraha';
    $('mhsNim').textContent = currentUser.username || m.nim || '230511007';
    $('mhsProdi').textContent = currentUser.prodi || m.prodi || 'S1 Teknik Informatika';
    $('mhsSem').textContent = currentUser.semester || m.semester || 7;
    const initials = (currentUser.nama || 'AN').split(' ').slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
    document.querySelector('#view-mahasiswa .avatar-circle').textContent = initials || 'AN';
    $('mhsIpk').textContent = ipkStr;
    $('mhsKhsIpk').textContent = ipkStr;
    $('mhsStatMk').textContent = r.total_mk || 0;
    $('mhsStatSks').textContent = r.total_sks || 0;
    $('mhsStatAcc').textContent = `${r.disetujui || 0} / ${r.total_mk || 0}`;
    $('mhsStatKomp').textContent = r.pending_komplain || 0;

    $('mhsKrsBody').innerHTML = mkList
      .map((mk) => `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td><strong>${escapeHtml(mk.nama)}</strong><br/><small style="color:#64748b;">${escapeHtml(mk.dosen)} &bull; ${escapeHtml(mk.jadwal)}</small></td>
          <td><strong>${mk.sks}</strong></td>
          <td>
            <span class="badge ${krsBadge(mk.status_krs)}">${escapeHtml(mk.status_krs)}</span>
            <div style="font-size:0.72rem;color:#475569;margin-top:3px;">${escapeHtml(mk.disetujui_oleh)}</div>
          </td>
          <td><button class="btn btn-danger btn-sm" onclick="dropMk(${mk.id}, '${escapeHtml(mk.kode)}')">Batalkan</button></td>
        </tr>`).join('');

    $('mhsKhsBody').innerHTML = mkList
      .map((mk) => `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td>${escapeHtml(mk.nama)}</td>
          <td>${mk.sks}</td>
          <td><strong>${mk.nilai_angka}</strong></td>
          <td><span class="badge badge-grade">${escapeHtml(mk.nilai_huruf)}</span></td>
          <td>${Number(mk.bobot).toFixed(1)}</td>
          <td><strong>${(Number(mk.sks) * Number(mk.bobot)).toFixed(1)}</strong></td>
        </tr>`).join('');

    $('mhsKomplainList').innerHTML = kompList.length
      ? kompList.map((t) => renderTicketCard(t, 'mahasiswa')).join('')
      : '<p class="muted">Belum ada tiket komplain/perbaikan.</p>';

    $('mhsJadwalList').innerHTML = mkList.map((mk) => `<div class="info-card"><strong>${escapeHtml(mk.kode)} — ${escapeHtml(mk.nama)} (${mk.sks} SKS)</strong><small>${escapeHtml(mk.jadwal)} &bull; ${escapeHtml(mk.dosen)}</small></div>`).join('');
    $('mhsPengumumanList').innerHTML = peng.map((p) => `<div class="info-card"><strong>${escapeHtml(p.judul)}</strong><small>${escapeHtml(p.tanggal)}</small><p style="font-size:0.84rem;color:#334155;margin-top:4px;">${escapeHtml(p.isi)}</p></div>`).join('');
  }

  if (currentUser.role === 'dosen') {
    $('dosStatMk').textContent = r.total_mk || 0;
    $('dosStatAcc').textContent = `${r.disetujui || 0} / ${r.total_mk || 0}`;
    $('dosStatIpk').textContent = ipkStr;
    $('dosStatKomp').textContent = kompList.filter((k) => !k.acc_dosen && k.status !== 'Ditolak').length;

    $('dosKrsBody').innerHTML = mkList
      .map((mk) => `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td><strong>${escapeHtml(mk.nama)}</strong><br/><small style="color:#64748b;">${escapeHtml(mk.jadwal)}</small></td>
          <td>${mk.sks}</td>
          <td>${mk.verifikasi_asdos ? '<span class="badge badge-verif">Asdos ✓</span>' : '<span class="badge badge-wait">Belum Asdos</span>'}</td>
          <td><span class="badge ${krsBadge(mk.status_krs)}">${escapeHtml(mk.status_krs)}</span></td>
          <td>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button class="btn btn-acc btn-sm" onclick="dosenAccKrs(${mk.id}, true)">ACC Dosen</button>
              <button class="btn btn-danger btn-sm" onclick="dosenAccKrs(${mk.id}, false)">Tolak</button>
            </div>
          </td>
        </tr>`).join('');

    $('dosNilaiBody').innerHTML = mkList
      .map((mk) => `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td>${escapeHtml(mk.nama)}</td>
          <td>${mk.sks}</td>
          <td><span class="badge badge-grade">${escapeHtml(mk.nilai_huruf)} (${Number(mk.bobot).toFixed(1)})</span></td>
          <td><input type="number" min="0" max="100" id="nilai-mk-${mk.id}" class="nilai-inline" value="${mk.nilai_angka}" /></td>
          <td><button class="btn btn-primary btn-sm" onclick="saveNilai(${mk.id})">Simpan Nilai</button></td>
        </tr>`).join('');

    $('dosKomplainList').innerHTML = kompList.length
      ? kompList.map((t) => renderTicketCard(t, 'dosen')).join('')
      : '<p class="muted">Tidak ada tiket komplain/perbaikan.</p>';
  }

  if (currentUser.role === 'asdos') {
    const verifCount = mkList.filter((mk) => mk.verifikasi_asdos).length;
    $('asdStatMk').textContent = r.total_mk || 0;
    $('asdStatVerif').textContent = `${verifCount} / ${r.total_mk || 0}`;
    $('asdStatKomp').textContent = kompList.filter((k) => !k.acc_asdos && k.status !== 'Ditolak').length;
    $('asdStatTotalKomp').textContent = kompList.length;

    $('asdKomplainList').innerHTML = kompList.length
      ? kompList.map((t) => renderTicketCard(t, 'asdos')).join('')
      : '<p class="muted">Belum ada tiket komplain/perbaikan.</p>';

    $('asdKrsBody').innerHTML = mkList
      .map((mk) => `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td><strong>${escapeHtml(mk.nama)}</strong><br/><small style="color:#64748b;">${escapeHtml(mk.jadwal)}</small></td>
          <td>${mk.sks}</td>
          <td>${mk.verifikasi_asdos ? '<span class="badge badge-verif">Verified ✓</span>' : '<span class="badge badge-wait">Belum</span>'}</td>
          <td>${mk.acc_dosen ? '<span class="badge badge-acc">ACC ✓</span>' : '<span class="badge badge-wait">Menunggu</span>'}</td>
          <td><span class="badge ${krsBadge(mk.status_krs)}">${escapeHtml(mk.status_krs)}</span></td>
          <td>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button class="btn btn-verif btn-sm" onclick="asdosVerifKrs(${mk.id}, true)">Verifikasi Asdos</button>
              <button class="btn btn-danger btn-sm" onclick="asdosVerifKrs(${mk.id}, false)">Batal</button>
            </div>
          </td>
        </tr>`).join('');

    const users = siaState.users || [];
    $('asdUserCount').textContent = users.length;
    $('asdUsersBody').innerHTML = users
      .map((u) => {
        const rBadge = u.role === 'dosen' ? 'badge-grade' : u.role === 'asdos' ? 'badge-verif' : 'badge-acc';
        const delBtn = [1, 2, 3].includes(u.id)
          ? '<span style="font-size:0.74rem;color:#94a3b8;">Akun Demo</span>'
          : `<button class="btn btn-danger btn-sm" onclick="deleteUserAccount(${u.id}, '${escapeHtml(u.username)}')">Hapus</button>`;
        return `
          <tr>
            <td><strong>${escapeHtml(u.username)}</strong></td>
            <td><strong>${escapeHtml(u.nama)}</strong><br/><small style="color:#64748b;">${escapeHtml(u.prodi)}</small></td>
            <td><span class="badge ${rBadge}">${escapeHtml(u.role.toUpperCase())}</span></td>
            <td><small>${escapeHtml(u.dibuat_oleh)}</small></td>
            <td>${delBtn}</td>
          </tr>`;
      }).join('');
  }
}

// ==================== API ACTIONS ====================
window.dropMk = async (id, kode) => {
  if (!confirm(`Batalkan mata kuliah ${kode}?`)) return;
  await fetch(`${API_KRS}/${id}`, { method: 'DELETE' });
  showToast(`MK ${kode} dibatalkan.`);
  fetchSia();
};

window.asdosVerifKrs = async (id, approved) => {
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verifikasi_asdos: approved }),
  });
  showToast(approved ? 'KRS berhasil diverifikasi oleh Asdos.' : 'Verifikasi Asdos dibatalkan.');
  fetchSia();
};

window.dosenAccKrs = async (id, approved) => {
  const payload = approved
    ? { acc_dosen: true }
    : { status_krs: 'Ditolak', disetujui_oleh: 'Ditolak Dosen Wali' };
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  showToast(approved ? 'KRS disetujui final oleh Dosen!' : 'KRS ditolak oleh Dosen.');
  fetchSia();
};

window.saveNilai = async (id) => {
  const val = Number($(`nilai-mk-${id}`).value);
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nilai_angka: val }),
  });
  showToast(`Nilai MK #${id} diperbarui menjadi ${val} — IPK otomatis terhitung ulang!`);
  fetchSia();
};

window.actTicket = async (id, actor, approve) => {
  const noteEl = $(`note-${actor}-${id}`);
  const note = noteEl ? noteEl.value.trim() : '';
  const payload = {};
  if (!approve) {
    payload.status = 'Ditolak';
    payload[actor === 'asdos' ? 'catatan_asdos' : 'catatan_dosen'] = note || `Ditolak oleh ${actor}`;
  } else if (actor === 'asdos') {
    payload.acc_asdos = true;
    payload.catatan_asdos = note || 'Terverifikasi oleh Asdos (Operator).';
  } else {
    payload.acc_dosen = true;
    payload.catatan_dosen = note || 'Disetujui oleh Dosen Pengampu.';
  }
  await fetch(`${API_KOMPLAIN}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  showToast(approve ? `Tiket #${id} disetujui oleh ${actor.toUpperCase()}!` : `Tiket #${id} ditolak.`);
  fetchSia();
};

window.deleteUserAccount = async (id, uname) => {
  if (!confirm(`Hapus akun "${uname}" dari sistem SIA?`)) return;
  const res = await fetch(`${API_USERS}/${id}`, { method: 'DELETE' });
  const json = await res.json();
  showToast(json.message || json.error || 'Selesai');
  fetchSia();
};

// ==================== EVENTS ====================
$('authTabLogin').addEventListener('click', () => {
  $('authTabLogin').classList.add('active');
  $('authTabReg').classList.remove('active');
  $('authLoginPanel').classList.remove('hidden');
  $('authRegPanel').classList.add('hidden');
});

$('authTabReg').addEventListener('click', () => {
  $('authTabReg').classList.add('active');
  $('authTabLogin').classList.remove('active');
  $('authRegPanel').classList.remove('hidden');
  $('authLoginPanel').classList.add('hidden');
});

$('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('regError').classList.add('hidden');
  $('regSuccess').classList.add('hidden');
  const payload = {
    role: $('regRole').value,
    username: $('regUser').value.trim(),
    nama: $('regNama').value.trim(),
    prodi: $('regProdi').value.trim(),
    password: $('regPass').value,
  };
  try {
    const res = await fetch(API_REGISTER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      $('regError').textContent = json.error || 'Registrasi gagal.';
      $('regError').classList.remove('hidden');
      return;
    }
    $('registerForm').reset();
    currentUser = json.user;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    enterPortal();
    showToast(`Akun ${currentUser.username} berhasil didaftarkan & masuk otomatis!`);
  } catch {
    $('regError').textContent = 'Gagal terhubung ke server.';
    $('regError').classList.remove('hidden');
  }
});

$('asdosCreateUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    role: $('auRole').value,
    username: $('auUser').value.trim(),
    nama: $('auNama').value.trim(),
    prodi: $('auProdi').value.trim(),
    semester: Number($('auSem').value || 7),
    password: $('auPass').value,
    dibuat_oleh: `Asdos (${currentUser.nama})`,
  };
  const res = await fetch(API_USERS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) {
    showToast(json.error || 'Gagal membuat akun.');
    return;
  }
  $('asdosCreateUserForm').reset();
  $('auProdi').value = 'S1 Teknik Informatika';
  $('auSem').value = '7';
  $('auPass').value = 'umc123';
  showToast(`Akun ${payload.username} berhasil dibuat oleh Asdos!`);
  fetchSia();
});

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  performLogin($('loginUser').value.trim(), $('loginPass').value);
});

$('btnLogout').addEventListener('click', () => {
  currentUser = null;
  sessionStorage.removeItem(SESSION_KEY);
  $('loginForm').reset();
  enterPortal();
  showToast('Anda keluar. Silakan pilih akun/role lain.');
});

$('btnRefresh').addEventListener('click', () => {
  fetchSia();
  showToast('Data disinkronkan dengan server.');
});

$('mhsKrsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch(API_KRS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kode: $('mKode').value.trim(),
      nama: $('mNama').value.trim(),
      sks: Number($('mSks').value),
      dosen: $('mDosen').value.trim(),
      jadwal: $('mJadwal').value.trim(),
    }),
  });
  $('mhsKrsForm').reset();
  showToast('Mata kuliah diajukan ke KRS — menunggu verifikasi Asdos & ACC Dosen.');
  fetchSia();
});

$('mhsKomplainForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch(API_KOMPLAIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pengaju: `Mahasiswa (${currentUser.nama})`,
      kode_mk: $('mkKompKode').value.trim(),
      kategori: $('mkKompKat').value,
      deskripsi: $('mkKompDesc').value.trim(),
    }),
  });
  $('mhsKomplainForm').reset();
  showToast('Tiket komplain/perbaikan dikirim ke Asdos & Dosen!');
  fetchSia();
});

$('dosKomplainForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch(API_KOMPLAIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pengaju: `Dosen (${currentUser.nama})`,
      kode_mk: $('dosKompKode').value.trim(),
      kategori: $('dosKompKat').value,
      deskripsi: $('dosKompDesc').value.trim(),
      acc_dosen: true,
      catatan_dosen: 'Instruksi perbaikan langsung dari Dosen Pengampu.',
    }),
  });
  $('dosKomplainForm').reset();
  showToast('Catatan perbaikan dari Dosen dikirim ke antrean Asdos!');
  fetchSia();
});

// Scoped tab switching per portal
document.querySelectorAll('.sia-tabs').forEach((group) => {
  group.querySelectorAll('.sia-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = group.closest('.role-view');
      group.querySelectorAll('.sia-tab').forEach((b) => b.classList.remove('active'));
      view.querySelectorAll('.sia-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.target).classList.add('active');
    });
  });
});

// Restore session if already logged in
const saved = sessionStorage.getItem(SESSION_KEY);
if (saved) {
  try {
    currentUser = JSON.parse(saved);
  } catch {}
}
enterPortal();
