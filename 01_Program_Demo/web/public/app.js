const API_LOGIN = '/api/login';
const API_REGISTER = '/api/register';
const API_USERS = '/api/users';
const API_SIA = '/api/sia';
const API_KRS = '/api/krs';
const API_KOMPLAIN = '/api/komplain';
const ASDOSHUB_URL = '/asdos/';
const SESSION_KEY = 'sia_umc_session_v1';

const $ = (id) => document.getElementById(id);
let siaState = null;
let currentUser = null;
let currentPage = 'dashboard';

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
}

function esc(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function krsBadge(st) {
  if (st === 'Disetujui') return 'badge-acc';
  if (st === 'Diverifikasi Asdos') return 'badge-verif';
  if (st === 'Ditolak') return 'badge-rej';
  return 'badge-wait';
}

function ticketBadge(st) {
  if (st.startsWith('Selesai')) return 'badge-acc';
  if (st.startsWith('Diverifikasi') || st.startsWith('ACC Dosen')) return 'badge-verif';
  if (st === 'Ditolak') return 'badge-rej';
  return 'badge-wait';
}

function updateClock() {
  const el = $('liveClock');
  if (!el) return;
  const now = new Date();
  const str = now.toLocaleDateString('id-ID', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  }) + ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  el.textContent = str;
}
setInterval(updateClock, 15000);

// ==================== MENU DEFINITIONS PER ROLE ====================
const ROLE_MENUS = {
  mahasiswa: [
    { id: 'dashboard', ico: '🏠', label: 'Dashboard' },
    { id: 'eclass', ico: '🎓', label: 'Kelas Kuliah & E-Class' },
    { id: 'krs', ico: '📝', label: 'Akademik — Buat KRS' },
    { id: 'khs', ico: '📊', label: 'Akademik — KHS & IPK' },
    { id: 'komplain', ico: '💬', label: 'Komplain & Perbaikan' },
    { id: 'biodata', ico: '👤', label: 'Biodata Mahasiswa' },
  ],
  dosen: [
    { id: 'dashboard', ico: '🏠', label: 'Dashboard Dosen' },
    { id: 'dos-krs', ico: '✅', label: 'Validasi & ACC KRS' },
    { id: 'dos-nilai', ico: '🧮', label: 'Input & Revisi Nilai' },
    { id: 'dos-komplain', ico: '💬', label: 'ACC Komplain & Perbaikan' },
    { id: 'eclass', ico: '🎓', label: 'Detail Kelas & Bobot OBE' },
  ],
  asdos: [
    { id: 'dashboard', ico: '🏠', label: 'Dashboard Operator' },
    { id: 'asd-hub', ico: '📊', label: 'Portal AsdosHub PBP' },
    { id: 'asd-komplain', ico: '💬', label: 'Verifikasi Komplain (2 Arah)' },
    { id: 'asd-krs', ico: '📋', label: 'Verifikasi KRS Mahasiswa' },
    { id: 'asd-users', ico: '👥', label: 'Kelola & Daftarkan Akun' },
    { id: 'eclass', ico: '🎓', label: 'Detail Kelas & Bobot OBE' },
  ],
};

// ==================== AUTH ====================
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
    currentPage = 'dashboard';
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
    if ($('mobileBottomNav')) $('mobileBottomNav').classList.add('hidden');
    return;
  }
  $('loginScreen').classList.add('hidden');
  $('appShell').classList.remove('hidden');
  if ($('mobileBottomNav')) $('mobileBottomNav').classList.remove('hidden');
  updateClock();

  const initials = (currentUser.nama || 'AN').split(' ').slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
  $('sbAvatar').textContent = initials || 'AN';
  $('sbName').textContent = currentUser.nama;
  $('sbUsername').textContent = currentUser.username;
  $('sbRolePill').textContent =
    currentUser.role === 'dosen' ? 'Dosen Pengampu' : currentUser.role === 'asdos' ? 'Asdos (Operator)' : 'Mahasiswa';

  renderSidebar();
  fetchSia();
}

function renderSidebar() {
  const menus = ROLE_MENUS[currentUser.role] || ROLE_MENUS.mahasiswa;
  const label = currentUser.role === 'dosen' ? 'Menu Dosen' : currentUser.role === 'asdos' ? 'Menu Operator Asdos' : 'Menu Mahasiswa';
  $('sbNav').innerHTML =
    `<div class="sb-section-lbl">${label}</div>` +
    menus
      .map(
        (m) => `
        <button class="sb-item ${currentPage === m.id ? 'active' : ''}" onclick="navigateTo('${m.id}')">
          <span class="sb-ico">${m.ico}</span><span>${m.label}</span>
        </button>`
      )
      .join('');

  const bnav = $('mobileBottomNav');
  if (bnav) {
    const shortLbl = (txt) => txt.split(' ')[0].replace(/&/g, '');
    const top4 = menus.slice(0, 4);
    bnav.innerHTML =
      top4
        .map(
          (m) => `
          <button type="button" class="mbn-item ${currentPage === m.id ? 'active' : ''}" onclick="navigateTo('${m.id}')">
            <span class="mbn-ico">${m.ico}</span>
            <span class="mbn-lbl">${shortLbl(m.label)}</span>
          </button>`
        )
        .join('') +
      `<button type="button" class="mbn-item" onclick="toggleMobileDrawer()">
        <span class="mbn-ico">☰</span>
        <span class="mbn-lbl">Menu</span>
      </button>`;
  }
}

window.toggleMobileDrawer = () => {
  const isOpen = $('sidebar').classList.toggle('open');
  if ($('sbBackdrop')) $('sbBackdrop').classList.toggle('hidden', !isOpen);
};

window.closeMobileSidebar = () => {
  $('sidebar').classList.remove('open');
  if ($('sbBackdrop')) $('sbBackdrop').classList.add('hidden');
};

window.navigateTo = (pageId) => {
  currentPage = pageId;
  renderSidebar();
  renderPage();
  closeMobileSidebar();
};

async function fetchSia() {
  try {
    const res = await fetch(API_SIA);
    siaState = await res.json();
    renderPage();
  } catch {
    showToast('Gagal mengambil data SIA.');
  }
}

// ==================== SHARED WIDGETS ====================
function renderTicketCard(t, role) {
  const asdosBox = `
    <div class="ds-box ${t.acc_asdos ? 'ok' : ''}">
      <strong>Verifikasi Asdos (Operator):</strong> ${t.acc_asdos ? '✅ Disetujui Asdos' : '⏳ Menunggu Asdos'}<br/>
      <small>${esc(t.catatan_asdos || 'Belum ada catatan verifikasi.')}</small>
    </div>`;
  const dosenBox = `
    <div class="ds-box ${t.acc_dosen ? 'ok' : ''}">
      <strong>Persetujuan Dosen:</strong> ${t.acc_dosen ? '✅ Disetujui Dosen' : '⏳ Menunggu Dosen'}<br/>
      <small>${esc(t.catatan_dosen || 'Belum ada tanggapan dosen.')}</small>
    </div>`;

  let controls = '';
  if (role === 'asdos') {
    controls = `
      <div class="ticket-actions">
        <input type="text" id="note-asdos-${t.id}" value="${esc(t.catatan_asdos || '')}" placeholder="Tulis catatan verifikasi hasil cek praktikum..." />
        <button class="btn btn-verif btn-sm" onclick="actTicket(${t.id}, 'asdos', true)">Verifikasi &amp; ACC Asdos</button>
        <button class="btn btn-danger btn-sm" onclick="actTicket(${t.id}, 'asdos', false)">Tolak</button>
      </div>`;
  } else if (role === 'dosen') {
    controls = `
      <div class="ticket-actions">
        <input type="text" id="note-dosen-${t.id}" value="${esc(t.catatan_dosen || '')}" placeholder="Tulis tanggapan / keputusan dosen..." />
        <button class="btn btn-acc btn-sm" onclick="actTicket(${t.id}, 'dosen', true)">ACC Final Dosen</button>
        <button class="btn btn-danger btn-sm" onclick="actTicket(${t.id}, 'dosen', false)">Tolak</button>
      </div>`;
  }

  return `
    <div class="ticket-card">
      <div class="ticket-top">
        <div>
          <strong>#${t.id} [${esc(t.kode_mk)}] ${esc(t.kategori)}</strong>
          <div style="font-size:0.76rem;color:#64748b;">Diajukan oleh: <strong>${esc(t.pengaju)}</strong> &bull; ${esc(t.tanggal)}</div>
        </div>
        <span class="badge ${ticketBadge(t.status)}">${esc(t.status)}</span>
      </div>
      <p style="font-size:0.86rem;color:#334155;margin-top:6px;">${esc(t.deskripsi)}</p>
      <div class="dual-status">${asdosBox}${dosenBox}</div>
      ${controls}
    </div>`;
}

function renderEclassPage() {
  const mkList = siaState.mata_kuliah || [];
  const mainMk = mkList[0] || { kode: 'TIF701', nama: 'Pemrograman Berbasis Platform', sks: 4, dosen: 'Tim Dosen PBP UMC', jadwal: 'Senin, 08:00 - 11:20 • Lab TI-1' };
  $('pageHeading').textContent = `E-Class OBE — ${mainMk.nama}`;
  $('pageSubheading').textContent = 'Detail Kelas, Persentase Bobot Penilaian & Acuan Patokan Semester 2026/2027 Ganjil';

  $('mainContent').innerHTML = `
    <div class="grid-asym">
      <div class="card">
        <div class="card-title-bar"><h2>Detail Kelas Kuliah</h2><span class="badge badge-acc">Aktif</span></div>
        <div class="kv-row"><span>Semester</span><strong>2026/2027 Ganjil</strong></div>
        <div class="kv-row"><span>Fakultas / Prodi</span><strong>Teknik / S1 Teknik Informatika</strong></div>
        <div class="kv-row"><span>Kode / Kelas</span><strong>${esc(mainMk.kode)} (${mainMk.sks} SKS)</strong></div>
        <div class="kv-row"><span>Dosen Pengampu</span><strong>${esc(mainMk.dosen)}</strong></div>
        <div class="kv-row"><span>Asisten Dosen</span><strong>Adin Nugraha (Sem. 7)</strong></div>
        <div class="kv-row"><span>Jadwal Kuliah</span><strong>${esc(mainMk.jadwal)}</strong></div>
      </div>

      <div>
        <div class="pill-tabs-row">
          <button class="eclass-pill">14 Pertemuan RPS</button>
          <button class="eclass-pill active">Riwayat &amp; Bobot Kelas</button>
          <button class="eclass-pill" onclick="navigateTo('${currentUser.role === 'mahasiswa' ? 'khs' : currentUser.role === 'dosen' ? 'dos-nilai' : 'asd-krs'}')">Lihat Nilai / KRS</button>
        </div>
        <div class="grid-3">
          <div class="card">
            <div class="card-title-bar"><h2>Status Kelas</h2></div>
            <div class="kv-row"><span>Periode PBM</span><strong style="color:#16a34a;">Aktif (ON)</strong></div>
            <div class="kv-row"><span>Validasi RPS</span><strong>Disetujui</strong></div>
            <div class="kv-row"><span>Target Pertemuan</span><strong>14 Pertemuan</strong></div>
            <div class="kv-row"><span>Total MK SIA</span><strong>${mkList.length} MK</strong></div>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Persentase Nilai</h2></div>
            <div class="kv-row"><span>Kehadiran</span><strong>10%</strong></div>
            <div class="kv-row"><span>UTS Praktikum</span><strong>20%</strong></div>
            <div class="kv-row"><span>UAS / Proyek</span><strong>20%</strong></div>
            <div class="kv-row"><span>Tugas Harian</span><strong>20%</strong></div>
            <div class="kv-row"><span>Tugas Kelompok</span><strong>20%</strong></div>
            <div class="kv-row"><span>Tugas Besar</span><strong>10%</strong></div>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Acuan Patokan</h2></div>
            <div class="kv-row"><span>A (4.00)</span><strong>85 – 100</strong></div>
            <div class="kv-row"><span>A- (3.70)</span><strong>80 – 84</strong></div>
            <div class="kv-row"><span>B+ (3.30)</span><strong>75 – 79</strong></div>
            <div class="kv-row"><span>B (3.00)</span><strong>70 – 74</strong></div>
            <div class="kv-row"><span>C (2.30)</span><strong>60 – 69</strong></div>
            <div class="kv-row"><span>D / E</span><strong>&lt; 60</strong></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title-bar"><h2>Daftar Seluruh Kelas Kuliah Terdaftar</h2></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Dosen Pengampu</th><th>Jadwal &amp; Ruang</th><th>Status KRS</th></tr></thead>
          <tbody>
            ${mkList.map((mk) => `
              <tr>
                <td><strong>${esc(mk.kode)}</strong></td>
                <td><strong>${esc(mk.nama)}</strong></td>
                <td>${mk.sks}</td>
                <td>${esc(mk.dosen)}</td>
                <td>${esc(mk.jadwal)}</td>
                <td><span class="badge ${krsBadge(mk.status_krs)}">${esc(mk.status_krs)}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ==================== PAGE ROUTER ====================
function renderPage() {
  if (!siaState || !currentUser) return;
  const r = siaState.ringkasan || {};
  const mkList = siaState.mata_kuliah || [];
  const kompList = siaState.komplain || [];
  const peng = siaState.pengumuman || [];
  const users = siaState.users || [];
  const ipkStr = Number(r.ipk || 0).toFixed(2);
  const root = $('mainContent');

  if (currentPage === 'eclass') {
    renderEclassPage();
    return;
  }

  // ---------- 1. DASHBOARD (ADAPTED PER ROLE) ----------
  if (currentPage === 'dashboard') {
    $('pageHeading').textContent =
      currentUser.role === 'dosen' ? 'Dashboard Dosen' : currentUser.role === 'asdos' ? 'Dashboard Operator Asdos' : 'Dashboard';
    $('pageSubheading').textContent = `Selamat datang kembali, ${currentUser.nama} (${currentUser.label})`;

    if (currentUser.role === 'mahasiswa') {
      root.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-title-bar">
              <h2>Hai, ${esc(currentUser.nama.toUpperCase())}</h2>
              <span class="badge badge-sky">Jadwal Kuliah Aktif</span>
            </div>
            ${mkList.slice(0, 3).map((mk) => `
              <div class="sched-item">
                <div class="s-title">${esc(mk.nama)} (${esc(mk.kode)})</div>
                <div class="s-meta">${esc(mk.jadwal)} &bull; ${esc(mk.dosen)}</div>
              </div>`).join('')}
          </div>

          <div class="card">
            <div class="card-title-bar">
              <h2 class="sky">Berita &amp; Pengumuman Terbaru</h2>
              <span class="badge badge-grade">${peng.length} Info</span>
            </div>
            ${peng.map((p) => `
              <div class="sched-item" style="border-left-color:#9b0b12;">
                <div class="s-title" style="color:#9b0b12;">${esc(p.judul)}</div>
                <div class="s-meta">${esc(p.tanggal)} — ${esc(p.isi)}</div>
              </div>`).join('')}
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-title-bar"><h2>Status Kamu Semester Ini</h2></div>
            <div class="status-sem-box">
              <div class="sem-big">
                <strong>#${currentUser.semester || 7}</strong>
                <span>Semester</span>
              </div>
              <div>
                <div class="status-active-line">Status Kuliah Kamu <strong>AKTIF</strong></div>
                <div class="mini-metrics">
                  <div class="mm-item"><strong>${ipkStr}</strong><span>IP Semester</span></div>
                  <div class="mm-item"><strong>${r.total_sks || 0}</strong><span>SKS Semester</span></div>
                  <div class="mm-item"><strong>${ipkStr}</strong><span>IPK</span></div>
                  <div class="mm-item"><strong>${r.disetujui || 0}/${r.total_mk || 0}</strong><span>KRS ACC</span></div>
                </div>
                <div class="exam-btns">
                  <button class="btn btn-ghost btn-sm" onclick="openExamModal('UTS')">&#x1F5A8; CETAK KARTU UTS</button>
                  <button class="btn btn-ghost btn-sm" onclick="openExamModal('UAS')">&#x1F5A8; CETAK KARTU UAS</button>
                  <button class="btn btn-sky btn-sm" onclick="navigateTo('krs')">Buat / Lihat KRS &rarr;</button>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-title-bar">
              <h2>Ringkasan Komplain &amp; Perbaikan</h2>
              <button class="btn btn-primary btn-sm" onclick="navigateTo('komplain')">+ Ajukan Tiket</button>
            </div>
            ${kompList.slice(0, 2).map((t) => `
              <div class="sched-item" style="border-left-color:${t.status.startsWith('Selesai') ? '#16a34a' : '#f59e0b'};">
                <div class="s-title" style="color:#1e293b;">#${t.id} [${esc(t.kode_mk)}] ${esc(t.kategori)}</div>
                <div class="s-meta"><span class="badge ${ticketBadge(t.status)}">${esc(t.status)}</span></div>
              </div>`).join('')}
          </div>
        </div>
      `;
    } else if (currentUser.role === 'dosen') {
      const waitKrs = mkList.filter((m) => !m.acc_dosen).length;
      const waitKomp = kompList.filter((k) => !k.acc_dosen && k.status !== 'Ditolak').length;
      root.innerHTML = `
        <div class="grid-3">
          <div class="card">
            <div class="card-title-bar"><h2>KRS Menunggu ACC</h2><span class="badge badge-wait">${waitKrs} MK</span></div>
            <p class="muted">Periksa hasil verifikasi Asdos lalu berikan persetujuan final KRS mahasiswa.</p>
            <button class="btn btn-primary full" onclick="navigateTo('dos-krs')">Buka Validasi KRS &rarr;</button>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Penilaian KHS</h2><span class="badge badge-acc">IPK ${ipkStr}</span></div>
            <p class="muted">Input atau revisi nilai angka (0–100) — grade &amp; IPK mahasiswa otomatis terhitung ulang.</p>
            <button class="btn btn-sky full" onclick="navigateTo('dos-nilai')">Input / Revisi Nilai &rarr;</button>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Komplain &amp; Perbaikan</h2><span class="badge badge-grade">${waitKomp} Pending</span></div>
            <p class="muted">Tinjau catatan verifikasi Asdos dan berikan ACC final pada tiket perbaikan mahasiswa.</p>
            <button class="btn btn-acc full" onclick="navigateTo('dos-komplain')">Tinjau Tiket &rarr;</button>
          </div>
        </div>
      `;
    } else {
      const waitVerif = mkList.filter((m) => !m.verifikasi_asdos).length;
      const waitKomp = kompList.filter((k) => !k.acc_asdos && k.status !== 'Ditolak').length;
      root.innerHTML = `
        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card" style="border-left:5px solid #9b0b12;">
            <div class="card-title-bar"><h2>Portal AsdosHub PBP (Alat Kerja Asdos)</h2><span class="badge badge-grade">Khusus Asdos</span></div>
            <p class="muted">Akses penuh Presensi 14 Pertemuan, Kalkulator Rubrik (40/25/20/15), Log Praktikum, Export Excel (CSV) &amp; Cetak Laporan A4.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary" onclick="navigateTo('asd-hub')">Buka AsdosHub di Sini &rarr;</button>
              <a href="${ASDOSHUB_URL}" target="_blank" class="btn btn-ghost">Buka Tab Baru &nearr;</a>
            </div>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Verifikasi Komplain (2 Arah)</h2><span class="badge badge-wait">${waitKomp} Antrean</span></div>
            <p class="muted">Jembatan dua arah Mahasiswa &harr; Dosen untuk verifikasi dan ACC perbaikan nilai/KRS.</p>
            <button class="btn btn-verif full" onclick="navigateTo('asd-komplain')">Buka Antrean Komplain &rarr;</button>
          </div>
        </div>
        <div class="grid-2">
          <div class="card">
            <div class="card-title-bar"><h2>Verifikasi KRS Mahasiswa</h2><span class="badge badge-verif">${waitVerif} Belum</span></div>
            <p class="muted">Verifikasi tahap 1 prasyarat &amp; jadwal KRS mahasiswa sebelum diteruskan ke Dosen Wali.</p>
            <button class="btn btn-acc full" onclick="navigateTo('asd-krs')">Verifikasi KRS &rarr;</button>
          </div>
          <div class="card">
            <div class="card-title-bar"><h2>Manajemen &amp; Daftar Akun</h2><span class="badge badge-sky">${users.length} Akun</span></div>
            <p class="muted">Daftarkan akun baru untuk Mahasiswa, Dosen, atau Operator Asdos langsung dari portal ini.</p>
            <button class="btn btn-sky full" onclick="navigateTo('asd-users')">Kelola &amp; Daftar Akun &rarr;</button>
          </div>
        </div>
      `;
    }
    return;
  }

  // ---------- 2. MAHASISWA: KRS ----------
  if (currentPage === 'krs') {
    $('pageHeading').textContent = 'Pengisian Kartu Rencana Studi (KRS)';
    $('pageSubheading').textContent = 'Ajukan mata kuliah baru — diverifikasi oleh Asdos (Operator) lalu disetujui final oleh Dosen Wali';
    root.innerHTML = `
      <div class="grid-asym">
        <div class="card">
          <div class="card-title-bar"><h2>Ambil Mata Kuliah Baru</h2></div>
          <form onsubmit="submitMhsKrs(event)">
            <div class="form-row">
              <div class="form-group"><label>Kode MK</label><input id="mKode" placeholder="TIF706" required /></div>
              <div class="form-group"><label>SKS</label><select id="mSks"><option value="2">2 SKS</option><option value="3" selected>3 SKS</option><option value="4">4 SKS</option></select></div>
            </div>
            <div class="form-group"><label>Nama Mata Kuliah</label><input id="mNama" placeholder="Cloud Computing & DevOps" required /></div>
            <div class="form-group"><label>Dosen Pengampu</label><input id="mDosen" placeholder="Nama Dosen, M.Kom." required /></div>
            <div class="form-group"><label>Jadwal &amp; Ruang</label><input id="mJadwal" placeholder="Kamis, 13:00 - 15:30 • Lab TI-2" required /></div>
            <button type="submit" class="btn btn-primary full">Ajukan ke KRS</button>
          </form>
        </div>
        <div class="card">
          <div class="card-title-bar"><h2>Daftar KRS Saya (${r.total_sks || 0} SKS)</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Kode</th><th>Mata Kuliah &amp; Jadwal</th><th>SKS</th><th>Status &amp; Persetujuan</th><th>Aksi</th></tr></thead>
              <tbody>
                ${mkList.map((mk) => `
                  <tr>
                    <td><strong>${esc(mk.kode)}</strong></td>
                    <td><strong>${esc(mk.nama)}</strong><br/><small style="color:#64748b;">${esc(mk.dosen)} &bull; ${esc(mk.jadwal)}</small></td>
                    <td><strong>${mk.sks}</strong></td>
                    <td><span class="badge ${krsBadge(mk.status_krs)}">${esc(mk.status_krs)}</span><div style="font-size:.72rem;color:#64748b;margin-top:3px;">${esc(mk.disetujui_oleh)}</div></td>
                    <td><button class="btn btn-danger btn-sm" onclick="dropMk(${mk.id},'${esc(mk.kode)}')">Batalkan</button></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // ---------- 3. MAHASISWA: KHS ----------
  if (currentPage === 'khs') {
    $('pageHeading').textContent = 'Kartu Hasil Studi (KHS) & Transkrip';
    $('pageSubheading').textContent = `Perolehan nilai sementara Semester ${currentUser.semester || 7} — IPK Otomatis: ${ipkStr}`;
    root.innerHTML = `
      <div class="card">
        <div class="card-title-bar">
          <h2>Transkrip Nilai Semester</h2>
          <span class="badge badge-acc">IPK Kumulatif: ${ipkStr} (${r.total_sks || 0} SKS)</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Nilai Angka</th><th>Grade</th><th>Bobot</th><th>Mutu</th></tr></thead>
            <tbody>
              ${mkList.map((mk) => `
                <tr>
                  <td><strong>${esc(mk.kode)}</strong></td>
                  <td>${esc(mk.nama)}</td>
                  <td>${mk.sks}</td>
                  <td><strong>${mk.nilai_angka}</strong></td>
                  <td><span class="badge badge-grade">${esc(mk.nilai_huruf)}</span></td>
                  <td>${Number(mk.bobot).toFixed(1)}</td>
                  <td><strong>${(Number(mk.sks) * Number(mk.bobot)).toFixed(1)}</strong></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  // ---------- 4. MAHASISWA: KOMPLAIN ----------
  if (currentPage === 'komplain') {
    $('pageHeading').textContent = 'Komplain & Permintaan Perbaikan';
    $('pageSubheading').textContent = 'Setiap pengajuan diverifikasi oleh Asdos (Operator) dan disetujui final oleh Dosen (Dual-ACC)';
    root.innerHTML = `
      <div class="grid-asym">
        <div class="card">
          <div class="card-title-bar"><h2>Ajukan Tiket Baru</h2></div>
          <form onsubmit="submitKomplain(event, 'mhs')">
            <div class="form-row">
              <div class="form-group"><label>Kode MK</label><input id="kKode" placeholder="TIF703" required /></div>
              <div class="form-group"><label>Kategori</label><select id="kKat"><option>Perbaikan Nilai Praktikum</option><option>Perbaikan KRS / Jadwal</option><option>Komplain Presensi</option></select></div>
            </div>
            <div class="form-group"><label>Detail Komplain / Bukti Perbaikan</label><textarea id="kDesc" rows="4" placeholder="Jelaskan kendala atau bukti perbaikan..." required></textarea></div>
            <button type="submit" class="btn btn-primary full">Kirim ke Asdos &amp; Dosen</button>
          </form>
        </div>
        <div class="card">
          <div class="card-title-bar"><h2>Riwayat Tiket Komplain</h2></div>
          ${kompList.map((t) => renderTicketCard(t, 'mahasiswa')).join('') || '<p class="muted">Belum ada tiket.</p>'}
        </div>
      </div>
    `;
    return;
  }

  // ---------- 5. MAHASISWA: BIODATA ----------
  if (currentPage === 'biodata') {
    $('pageHeading').textContent = 'Biodata Mahasiswa';
    $('pageSubheading').textContent = 'Data profil akun yang sedang aktif pada Portal SIA UMC';
    root.innerHTML = `
      <div class="card" style="max-width:640px;">
        <div class="card-title-bar"><h2>Identitas Akademik</h2><span class="badge badge-acc">Aktif</span></div>
        <div class="kv-row"><span>Nama Lengkap</span><strong>${esc(currentUser.nama)}</strong></div>
        <div class="kv-row"><span>NIM / Username</span><strong>${esc(currentUser.username)}</strong></div>
        <div class="kv-row"><span>Program Studi</span><strong>${esc(currentUser.prodi)}</strong></div>
        <div class="kv-row"><span>Semester</span><strong>Semester ${currentUser.semester || 7}</strong></div>
        <div class="kv-row"><span>Universitas</span><strong>Universitas Muhammadiyah Cirebon (UMC)</strong></div>
        <div class="kv-row"><span>Sumber Registrasi Akun</span><strong>${esc(currentUser.dibuat_oleh)}</strong></div>
      </div>
    `;
    return;
  }

  // ---------- 6. DOSEN PAGES ----------
  if (currentPage === 'dos-krs') {
    $('pageHeading').textContent = 'Validasi & ACC Final KRS Mahasiswa';
    $('pageSubheading').textContent = 'Setujui atau tolak mata kuliah KRS yang telah diverifikasi oleh Asdos';
    root.innerHTML = `
      <div class="card">
        <div class="card-title-bar"><h2>Daftar KRS — Adin Nugraha (230511007)</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Verifikasi Asdos</th><th>Status Final</th><th>Aksi Dosen</th></tr></thead>
            <tbody>
              ${mkList.map((mk) => `
                <tr>
                  <td><strong>${esc(mk.kode)}</strong></td>
                  <td><strong>${esc(mk.nama)}</strong><br/><small style="color:#64748b;">${esc(mk.jadwal)}</small></td>
                  <td>${mk.sks}</td>
                  <td>${mk.verifikasi_asdos ? '<span class="badge badge-verif">Asdos ✓</span>' : '<span class="badge badge-wait">Belum Asdos</span>'}</td>
                  <td><span class="badge ${krsBadge(mk.status_krs)}">${esc(mk.status_krs)}</span></td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="btn btn-acc btn-sm" onclick="dosenAccKrs(${mk.id}, true)">ACC Dosen</button>
                      <button class="btn btn-danger btn-sm" onclick="dosenAccKrs(${mk.id}, false)">Tolak</button>
                    </div>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  if (currentPage === 'dos-nilai') {
    $('pageHeading').textContent = 'Input & Revisi Nilai KHS';
    $('pageSubheading').textContent = `Perubahan nilai otomatis memperbarui Grade, Bobot & IPK (Saat ini: ${ipkStr})`;
    root.innerHTML = `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Grade Saat Ini</th><th>Nilai Angka (0–100)</th><th>Simpan</th></tr></thead>
            <tbody>
              ${mkList.map((mk) => `
                <tr>
                  <td><strong>${esc(mk.kode)}</strong></td>
                  <td>${esc(mk.nama)}</td>
                  <td>${mk.sks}</td>
                  <td><span class="badge badge-grade">${esc(mk.nilai_huruf)} (${Number(mk.bobot).toFixed(1)})</span></td>
                  <td><input type="number" min="0" max="100" id="nilai-mk-${mk.id}" class="nilai-inline" value="${mk.nilai_angka}" /></td>
                  <td><button class="btn btn-primary btn-sm" onclick="saveNilai(${mk.id})">Simpan</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  if (currentPage === 'dos-komplain') {
    $('pageHeading').textContent = 'ACC Komplain & Instruksi Perbaikan (Dosen)';
    $('pageSubheading').textContent = 'Tinjau hasil verifikasi Asdos atau kirim instruksi perbaikan baru ke Asdos';
    root.innerHTML = `
      <div class="grid-asym">
        <div class="card">
          <div class="card-title-bar"><h2>Kirim Instruksi Perbaikan</h2></div>
          <form onsubmit="submitKomplain(event, 'dosen')">
            <div class="form-row">
              <div class="form-group"><label>Kode MK</label><input id="kKode" placeholder="TIF701" required /></div>
              <div class="form-group"><label>Kategori</label><select id="kKat"><option>Instruksi Perbaikan Nilai</option><option>Revisi Materi / Modul</option><option>Klarifikasi KRS</option></select></div>
            </div>
            <div class="form-group"><label>Catatan Dosen untuk Asdos/Mhs</label><textarea id="kDesc" rows="3" placeholder="Mohon verifikasi ulang tugas..." required></textarea></div>
            <button type="submit" class="btn btn-primary full">Kirim ke Antrean Asdos</button>
          </form>
        </div>
        <div class="card">
          <div class="card-title-bar"><h2>Daftar Tiket Komplain &amp; Perbaikan</h2></div>
          ${kompList.map((t) => renderTicketCard(t, 'dosen')).join('') || '<p class="muted">Tidak ada tiket.</p>'}
        </div>
      </div>
    `;
    return;
  }

  // ---------- 7. ASDOS (OPERATOR) PAGES ----------
  if (currentPage === 'asd-hub') {
    $('pageHeading').textContent = 'Portal AsdosHub PBP (Khusus Akun Asdos)';
    $('pageSubheading').textContent = 'Manajemen Presensi 14 Pertemuan, Kalkulator Rubrik (40/25/20/15), Berita Acara & Laporan A4';
    root.innerHTML = `
      <div class="card" style="padding:12px;">
        <div class="card-title-bar" style="padding:0 6px 10px;margin-bottom:10px;">
          <h2>AsdosHub PBP Terintegrasi</h2>
          <a href="${ASDOSHUB_URL}" target="_blank" class="btn btn-primary btn-sm">Buka Layar Penuh (Tab Baru) &nearr;</a>
        </div>
        <iframe src="${ASDOSHUB_URL}" title="Portal AsdosHub PBP" style="width:100%;height:760px;border:1px solid #e5e9f0;border-radius:10px;background:#fff;"></iframe>
      </div>
    `;
    return;
  }

  if (currentPage === 'asd-komplain') {
    $('pageHeading').textContent = 'Verifikasi & ACC Komplain (Operator Asdos)';
    $('pageSubheading').textContent = 'Verifikasi keluhan/perbaikan dari Mahasiswa maupun instruksi dari Dosen (Dual-ACC)';
    root.innerHTML = `
      <div class="card">
        <div class="card-title-bar">
          <h2>Antrean Komplain &amp; Perbaikan Dua Arah</h2>
          <span class="badge badge-sky">Total: ${kompList.length} Tiket</span>
        </div>
        ${kompList.map((t) => renderTicketCard(t, 'asdos')).join('') || '<p class="muted">Belum ada tiket.</p>'}
      </div>
    `;
    return;
  }

  if (currentPage === 'asd-krs') {
    $('pageHeading').textContent = 'Verifikasi Tahap 1 KRS Mahasiswa';
    $('pageSubheading').textContent = 'Operator Asdos memverifikasi kelengkapan jadwal/prasyarat sebelum ACC Final Dosen';
    root.innerHTML = `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Mata Kuliah &amp; Jadwal</th><th>SKS</th><th>Verif Asdos</th><th>ACC Dosen</th><th>Status</th><th>Aksi Operator</th></tr></thead>
            <tbody>
              ${mkList.map((mk) => `
                <tr>
                  <td><strong>${esc(mk.kode)}</strong></td>
                  <td><strong>${esc(mk.nama)}</strong><br/><small style="color:#64748b;">${esc(mk.jadwal)}</small></td>
                  <td>${mk.sks}</td>
                  <td>${mk.verifikasi_asdos ? '<span class="badge badge-verif">Verified ✓</span>' : '<span class="badge badge-wait">Belum</span>'}</td>
                  <td>${mk.acc_dosen ? '<span class="badge badge-acc">ACC ✓</span>' : '<span class="badge badge-wait">Menunggu</span>'}</td>
                  <td><span class="badge ${krsBadge(mk.status_krs)}">${esc(mk.status_krs)}</span></td>
                  <td>
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                      <button class="btn btn-verif btn-sm" onclick="asdosVerifKrs(${mk.id}, true)">Verifikasi</button>
                      <button class="btn btn-danger btn-sm" onclick="asdosVerifKrs(${mk.id}, false)">Batal</button>
                    </div>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  if (currentPage === 'asd-users') {
    $('pageHeading').textContent = 'Kelola & Daftarkan Akun (Operator Asdos)';
    $('pageSubheading').textContent = 'Buat akun baru Mahasiswa, Dosen, atau Asdos — langsung bisa login di SIA Web & SIA Mobile';
    root.innerHTML = `
      <div class="grid-asym">
        <div class="card">
          <div class="card-title-bar"><h2>Daftarkan Akun Baru</h2></div>
          <form onsubmit="submitAsdosCreateUser(event)">
            <div class="form-row">
              <div class="form-group"><label>Peran (Role)</label><select id="auRole"><option value="mahasiswa">Mahasiswa</option><option value="dosen">Dosen</option><option value="asdos">Asdos (Operator)</option></select></div>
              <div class="form-group"><label>NIM / Username</label><input id="auUser" placeholder="230511020" required /></div>
            </div>
            <div class="form-group"><label>Nama Lengkap</label><input id="auNama" placeholder="Nama lengkap..." required /></div>
            <div class="form-row">
              <div class="form-group"><label>Prodi / Unit</label><input id="auProdi" value="S1 Teknik Informatika" required /></div>
              <div class="form-group"><label>Semester</label><input type="number" id="auSem" value="7" min="0" max="14" /></div>
            </div>
            <div class="form-group"><label>Password Awal (min 4)</label><input id="auPass" value="umc123" minlength="4" required /></div>
            <button type="submit" class="btn btn-primary full">Buat Akun Sekarang</button>
          </form>
        </div>
        <div class="card">
          <div class="card-title-bar"><h2>Daftar Seluruh Akun Terdaftar</h2><span class="badge badge-sky">${users.length} Akun</span></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Username / NIM</th><th>Nama &amp; Prodi</th><th>Role</th><th>Sumber</th><th>Aksi</th></tr></thead>
              <tbody>
                ${users.map((u) => {
                  const rb = u.role === 'dosen' ? 'badge-grade' : u.role === 'asdos' ? 'badge-verif' : 'badge-acc';
                  const del = [1, 2, 3].includes(u.id)
                    ? '<span style="font-size:.74rem;color:#94a3b8;">Demo</span>'
                    : `<button class="btn btn-danger btn-sm" onclick="deleteUserAccount(${u.id},'${esc(u.username)}')">Hapus</button>`;
                  return `
                    <tr>
                      <td><strong>${esc(u.username)}</strong></td>
                      <td><strong>${esc(u.nama)}</strong><br/><small style="color:#64748b;">${esc(u.prodi)}</small></td>
                      <td><span class="badge ${rb}">${esc(u.role.toUpperCase())}</span></td>
                      <td><small>${esc(u.dibuat_oleh)}</small></td>
                      <td>${del}</td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }
}

// ==================== EXAM CARD MODAL ====================
window.openExamModal = (type) => {
  const mkList = (siaState && siaState.mata_kuliah) || [];
  $('examModalTitle').textContent = `Kartu Peserta ${type} — TA 2026/2027 Ganjil (UMC)`;
  $('examModalBody').innerHTML = `
    <div style="font-size:0.86rem;margin-bottom:12px;">
      <strong>Nama:</strong> ${esc(currentUser.nama)} &nbsp;|&nbsp; <strong>NIM:</strong> ${esc(currentUser.username)} &nbsp;|&nbsp; <strong>Prodi:</strong> ${esc(currentUser.prodi)}
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Status KRS</th><th>Paraf Pengawas</th></tr></thead>
        <tbody>
          ${mkList.map((m) => `<tr><td>${esc(m.kode)}</td><td>${esc(m.nama)}</td><td>${m.sks}</td><td>${esc(m.status_krs)}</td><td></td></tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
  $('examModal').classList.remove('hidden');
};
window.closeExamModal = () => $('examModal').classList.add('hidden');

// ==================== API ACTIONS ====================
window.submitMhsKrs = async (e) => {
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
  showToast('Mata kuliah diajukan ke KRS — menunggu verifikasi Asdos & ACC Dosen.');
  fetchSia();
};

window.dropMk = async (id, kode) => {
  if (!confirm(`Batalkan mata kuliah ${kode}?`)) return;
  await fetch(`${API_KRS}/${id}`, { method: 'DELETE' });
  showToast(`MK ${kode} dibatalkan.`);
  fetchSia();
};

window.asdosVerifKrs = async (id, ok) => {
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verifikasi_asdos: ok }),
  });
  showToast(ok ? 'KRS diverifikasi oleh Asdos!' : 'Verifikasi Asdos dibatalkan.');
  fetchSia();
};

window.dosenAccKrs = async (id, ok) => {
  const body = ok ? { acc_dosen: true } : { status_krs: 'Ditolak', disetujui_oleh: 'Ditolak Dosen Wali' };
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  showToast(ok ? 'KRS disetujui final oleh Dosen!' : 'KRS ditolak oleh Dosen.');
  fetchSia();
};

window.saveNilai = async (id) => {
  const val = Number($(`nilai-mk-${id}`).value);
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nilai_angka: val }),
  });
  showToast(`Nilai MK #${id} disimpan (${val}) — IPK otomatis dihitung ulang!`);
  fetchSia();
};

window.submitKomplain = async (e, actor) => {
  e.preventDefault();
  const payload = {
    pengaju: `${actor === 'dosen' ? 'Dosen' : 'Mahasiswa'} (${currentUser.nama})`,
    kode_mk: $('kKode').value.trim(),
    kategori: $('kKat').value,
    deskripsi: $('kDesc').value.trim(),
  };
  if (actor === 'dosen') {
    payload.acc_dosen = true;
    payload.catatan_dosen = 'Instruksi perbaikan langsung dari Dosen Pengampu.';
  }
  await fetch(API_KOMPLAIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  showToast('Tiket komplain / perbaikan berhasil dikirim!');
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
    payload.catatan_dosen = note || 'Disetujui final oleh Dosen.';
  }
  await fetch(`${API_KOMPLAIN}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  showToast(approve ? `Tiket #${id} di-ACC (${actor.toUpperCase()})!` : `Tiket #${id} ditolak.`);
  fetchSia();
};

window.submitAsdosCreateUser = async (e) => {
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
  showToast(json.message || json.error || 'Selesai');
  if (res.ok) fetchSia();
};

window.deleteUserAccount = async (id, uname) => {
  if (!confirm(`Hapus akun "${uname}"?`)) return;
  const res = await fetch(`${API_USERS}/${id}`, { method: 'DELETE' });
  const json = await res.json();
  showToast(json.message || json.error || 'Akun dihapus.');
  fetchSia();
};

// ==================== INIT EVENTS ====================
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

$('btnToggleLoginPass')?.addEventListener('click', () => {
  const inp = $('loginPass');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  $('btnToggleLoginPass').textContent = show ? 'Sembunyikan' : 'Tampilkan';
});

$('btnToggleRegPass')?.addEventListener('click', () => {
  const inp = $('regPass');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  $('btnToggleRegPass').textContent = show ? 'Tutup' : 'Lihat';
});

function validateRegIdentity() {
  const role = $('regRole').value;
  const val = $('regUser').value.trim();
  const errEl = $('regUserErr');
  errEl.classList.add('hidden');
  if (!val) return true;
  if (role === 'mahasiswa') {
    if (!/^\d+$/.test(val)) {
      errEl.textContent = 'NIM Mahasiswa hanya boleh berisi angka.';
      errEl.classList.remove('hidden');
      return false;
    }
    if (!/^(24|25|26)/.test(val)) {
      errEl.textContent = 'NIM harus diawali prefix angkatan 24, 25, atau 26.';
      errEl.classList.remove('hidden');
      return false;
    }
  } else if (role === 'dosen') {
    if (!/^\d{8,}$/.test(val)) {
      errEl.textContent = 'NIP Dosen harus berupa angka (minimal 8 digit).';
      errEl.classList.remove('hidden');
      return false;
    }
  }
  return true;
}

$('regRole')?.addEventListener('change', () => {
  const isDosen = $('regRole').value === 'dosen';
  if ($('regUserLabel')) $('regUserLabel').textContent = isDosen ? 'NIP Dosen (Angka)' : 'NIM (Prefix 24 / 25 / 26)';
  $('regUser').placeholder = isDosen ? 'Contoh: 198805122019031009' : 'Contoh: 2505111099';
  validateRegIdentity();
});
$('regUser')?.addEventListener('input', validateRegIdentity);

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const u = $('loginUser').value.trim();
  const p = $('loginPass').value.trim();
  if (!u || !p) {
    $('loginError').textContent = 'NIM / NIP / Username dan Password (Tanggal Lahir DDMMYYYY) wajib diisi.';
    $('loginError').classList.remove('hidden');
    return;
  }
  performLogin(u, p);
});

$('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('regError').classList.add('hidden');
  if (!validateRegIdentity()) return;
  const u = $('regUser').value.trim();
  const p = $('regPass').value.trim();
  if (!u || !$('regNama').value.trim() || p.length < 4) {
    $('regError').textContent = 'Identitas (NIM/NIP), Nama Lengkap, dan Password Tanggal Lahir (min 4 karakter) wajib diisi.';
    $('regError').classList.remove('hidden');
    return;
  }
  const res = await fetch(API_REGISTER, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: $('regRole').value,
      username: u,
      nama: $('regNama').value.trim(),
      prodi: $('regProdi').value.trim(),
      password: p,
    }),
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
  currentPage = 'dashboard';
  enterPortal();
  showToast(`Akun ${currentUser.username} terdaftar & langsung masuk!`);
});

$('btnLogout').addEventListener('click', () => {
  currentUser = null;
  sessionStorage.removeItem(SESSION_KEY);
  $('loginForm').reset();
  enterPortal();
  showToast('Anda keluar. Silakan pilih peran lain.');
});

if ($('btnRefresh')) {
  $('btnRefresh').addEventListener('click', () => {
    fetchSia();
    showToast('Data SIA tersinkronisasi!');
  });
}

$('btnToggleSb').addEventListener('click', () => {
  if (window.innerWidth <= 820) {
    const isOpen = $('sidebar').classList.toggle('open');
    if ($('sbBackdrop')) $('sbBackdrop').classList.toggle('hidden', !isOpen);
  } else {
    $('sidebar').classList.toggle('collapsed');
  }
});

const saved = sessionStorage.getItem(SESSION_KEY);
if (saved) {
  try { currentUser = JSON.parse(saved); } catch {}
}
enterPortal();
