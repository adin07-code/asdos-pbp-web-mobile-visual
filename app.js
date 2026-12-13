const API_SIA = 'api/sia';
const API_KRS = 'api/krs';

const $ = (id) => document.getElementById(id);
let siaState = null;
let currentRole = 'mahasiswa'; // 'mahasiswa' | 'dosen'

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function fetchSia() {
  try {
    const res = await fetch(API_SIA);
    siaState = await res.json();
    renderAll();
  } catch {
    showToast('Gagal memuat data SIA dari server.');
  }
}

function renderAll() {
  if (!siaState) return;
  const m = siaState.mahasiswa || {};
  const r = siaState.ringkasan || {};
  const mkList = siaState.mata_kuliah || [];
  const peng = siaState.pengumuman || [];

  $('mhsNama').textContent = m.nama || 'Adin Nugraha';
  $('mhsNim').textContent = m.nim || '230511007';
  $('mhsProdi').textContent = m.prodi || 'S1 Teknik Informatika';
  $('mhsKampus').textContent = m.kampus || 'Universitas Muhammadiyah Cirebon (UMC)';
  $('mhsSem').textContent = m.semester || 7;

  const ipkStr = Number(r.ipk || 0).toFixed(2);
  $('statIpk').textContent = ipkStr;
  $('khsIpk').textContent = ipkStr;
  $('statMk').textContent = r.total_mk || 0;
  $('statSks').textContent = r.total_sks || 0;
  $('statAcc').textContent = `${r.disetujui || 0} / ${r.total_mk || 0}`;

  // Tabel KRS
  $('krsTableBody').innerHTML = mkList
    .map((mk) => {
      const cls =
        mk.status_krs === 'Disetujui'
          ? 'badge-acc'
          : mk.status_krs === 'Ditolak'
          ? 'badge-rej'
          : 'badge-wait';
      const approver =
        mk.status_krs === 'Disetujui'
          ? `<div style="font-size:0.72rem;color:#475569;margin-top:3px;">Oleh: ${escapeHtml(mk.disetujui_oleh || 'Dosen Wali')}</div>`
          : mk.status_krs === 'Ditolak'
          ? `<div style="font-size:0.72rem;color:#b91c1c;margin-top:3px;">Oleh: ${escapeHtml(mk.disetujui_oleh || 'Dosen Wali')}</div>`
          : `<div style="font-size:0.72rem;color:#b45309;margin-top:3px;">Menunggu Dosen Wali / BAAK</div>`;

      const actionBtns =
        currentRole === 'dosen'
          ? `<div style="display:flex;gap:5px;flex-wrap:wrap;">
               <button class="btn btn-acc btn-sm" onclick="approveMk(${mk.id}, 'Disetujui')">ACC</button>
               <button class="btn btn-danger btn-sm" onclick="approveMk(${mk.id}, 'Ditolak')">Tolak</button>
             </div>`
          : `<button class="btn btn-danger btn-sm" onclick="dropMk(${mk.id}, '${escapeHtml(mk.kode)}')">Batalkan</button>`;

      return `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td><strong>${escapeHtml(mk.nama)}</strong><br/><small style="color:#64748b;">${escapeHtml(mk.dosen)} &bull; ${escapeHtml(mk.jadwal)}</small></td>
          <td><strong>${mk.sks}</strong></td>
          <td><span class="badge ${cls}">${escapeHtml(mk.status_krs)}</span>${approver}</td>
          <td>${actionBtns}</td>
        </tr>`;
    })
    .join('');

  // Tabel KHS
  $('khsTableBody').innerHTML = mkList
    .map((mk) => {
      const mutu = (Number(mk.sks) * Number(mk.bobot)).toFixed(1);
      return `
        <tr>
          <td><strong>${escapeHtml(mk.kode)}</strong></td>
          <td>${escapeHtml(mk.nama)}</td>
          <td>${mk.sks}</td>
          <td><strong>${mk.nilai_angka}</strong></td>
          <td><span class="badge badge-grade">${escapeHtml(mk.nilai_huruf)}</span></td>
          <td>${Number(mk.bobot).toFixed(1)}</td>
          <td><strong>${mutu}</strong></td>
        </tr>`;
    })
    .join('');

  // Jadwal Kuliah
  $('jadwalList').innerHTML = mkList
    .map(
      (mk) => `
      <div class="info-card">
        <strong>${escapeHtml(mk.kode)} â€” ${escapeHtml(mk.nama)} (${mk.sks} SKS)</strong>
        <small>${escapeHtml(mk.jadwal)} &bull; ${escapeHtml(mk.dosen)}</small>
      </div>`
    )
    .join('');

  // Pengumuman
  $('pengumumanList').innerHTML = peng
    .map(
      (p) => `
      <div class="info-card">
        <strong>${escapeHtml(p.judul)}</strong>
        <small>${escapeHtml(p.tanggal)}</small>
        <p style="font-size:0.84rem;color:#334155;margin-top:4px;">${escapeHtml(p.isi)}</p>
      </div>`
    )
    .join('');
}

window.approveMk = async (id, status) => {
  await fetch(`${API_KRS}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status_krs: status, disetujui_oleh: 'Dosen Wali / BAAK' }),
  });
  showToast(`Status KRS diubah menjadi "${status}" oleh Dosen Wali / BAAK.`);
  fetchSia();
};

window.dropMk = async (id, kode) => {
  if (!confirm(`Batalkan mata kuliah ${kode} dari KRS?`)) return;
  await fetch(`${API_KRS}/${id}`, { method: 'DELETE' });
  showToast(`Mata kuliah ${kode} dibatalkan dari KRS.`);
  fetchSia();
};

$('krsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    kode: $('kode').value.trim(),
    nama: $('nama').value.trim(),
    sks: Number($('sks').value),
    dosen: $('dosen').value.trim(),
    jadwal: $('jadwal').value.trim(),
    status_krs: 'Menunggu ACC',
    nilai_angka: 85,
  };
  await fetch(API_KRS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  $('krsForm').reset();
  showToast(`Mata kuliah ${payload.kode} ditambahkan ke KRS!`);
  fetchSia();
});

document.querySelectorAll('.sia-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sia-tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.sia-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    $(`panel-${btn.dataset.panel}`).classList.add('active');
  });
});

$('btnRoleToggle').addEventListener('click', () => {
  currentRole = currentRole === 'mahasiswa' ? 'dosen' : 'mahasiswa';
  const btn = $('btnRoleToggle');
  if (currentRole === 'dosen') {
    btn.textContent = 'Mode: Dosen Wali / BAAK';
    btn.classList.add('dosen-mode');
    $('roleHint').innerHTML = 'Anda dalam <strong>Mode Dosen Wali / BAAK</strong> â€” klik <strong>ACC</strong> atau <strong>Tolak</strong> pada tabel KRS di bawah!';
    showToast('Beralih ke Mode Dosen Wali / BAAK (dapat ACC & Tolak KRS).');
  } else {
    btn.textContent = 'Mode: Mahasiswa';
    btn.classList.remove('dosen-mode');
    $('roleHint').innerHTML = 'KRS disetujui oleh <strong>Dosen Wali / BAAK</strong> (klik tombol <em>Mode: Mahasiswa</em> di atas untuk beralih ke Mode Dosen Wali)';
    showToast('Beralih kembali ke Mode Mahasiswa.');
  }
  renderAll();
});

$('btnRefresh').addEventListener('click', () => {
  fetchSia();
  showToast('Data SIA disinkronkan dari server.');
});

$('btnOpenSso').addEventListener('click', () => $('ssoModal').classList.remove('hidden'));
$('ssoForm').addEventListener('submit', (e) => {
  e.preventDefault();
  $('ssoModal').classList.add('hidden');
  showToast(`Login SSO berhasil sebagai NIM ${$('ssoNim').value}`);
});

fetchSia();
