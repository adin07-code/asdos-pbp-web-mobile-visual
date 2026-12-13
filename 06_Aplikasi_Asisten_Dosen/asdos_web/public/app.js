const STORAGE_KEY = 'asdoshub_pbp_state_v1';

// Deteksi endpoint otomatis: Hostinger PHP (api.php) vs Node.js lokal (/api/state)
const ENDPOINTS = ['api.php', '/api/state'];
let activeEndpoint = null;
let state = { meta: {}, students: [], logs: [] };

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toast);
  window.__toast = setTimeout(() => t.classList.add('hidden'), 2600);
}

function calcFinal(n) {
  const vals = [Number(n.web || 0), Number(n.mobile || 0), Number(n.visual || 0), Number(n.proyek || 0)];
  return +(vals.reduce((a, b) => a + b, 0) / 4).toFixed(1);
}

function getGrade(score) {
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 65) return 'C+';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  return 'E';
}

function calcAttendancePct(presensi) {
  const entries = Object.values(presensi || {});
  if (entries.length === 0) return 0;
  const hadir = entries.filter((v) => v === 'H').length;
  return Math.round((hadir / entries.length) * 100);
}

async function loadState() {
  for (const ep of ENDPOINTS) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.students)) {
          state = data;
          activeEndpoint = ep;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          renderAll();
          return;
        }
      }
    } catch (_) {}
  }
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    state = JSON.parse(cached);
  }
  renderAll();
}

async function saveState(msg = 'Perubahan tersimpan.') {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (activeEndpoint) {
    try {
      await fetch(activeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      });
    } catch (_) {}
  }
  renderAll();
  showToast(msg);
}

function renderDashboard() {
  const students = state.students || [];
  const total = students.length;
  const avgAtt = total ? Math.round(students.reduce((s, x) => s + calcAttendancePct(x.presensi), 0) / total) : 0;
  const avgScore = total ? (students.reduce((s, x) => s + calcFinal(x.nilai), 0) / total).toFixed(1) : '0.0';
  const atRisk = students.filter((x) => calcFinal(x.nilai) < 70).length;

  const kelasCounts = {};
  students.forEach((s) => (kelasCounts[s.kelas] = (kelasCounts[s.kelas] || 0) + 1));
  const breakdown = Object.entries(kelasCounts).map(([k, v]) => `${k}: ${v}`).join(' • ') || '-';

  $('kpiStudents').textContent = total;
  $('kpiClassBreakdown').textContent = breakdown;
  $('kpiAttendance').textContent = `${avgAtt}%`;
  $('kpiAvgScore').textContent = avgScore;
  $('kpiAtRisk').textContent = atRisk;
  $('kpiProgress').textContent = `${(state.logs || []).length} / 14`;

  // Bar chart per platform
  const avgOf = (key) => (total ? (students.reduce((s, x) => s + Number(x.nilai[key] || 0), 0) / total).toFixed(1) : 0);
  const bars = [
    { label: 'Platform Web', val: avgOf('web'), color: '#b91c1c' },
    { label: 'Platform Mobile (Flutter)', val: avgOf('mobile'), color: '#dc2626' },
    { label: 'Platform Visual (Desktop)', val: avgOf('visual'), color: '#9f1239' },
    { label: 'Proyek Akhir Terintegrasi', val: avgOf('proyek'), color: '#d97706' },
  ];
  $('platformBars').innerHTML = bars
    .map(
      (b) => `
      <div class="bar-row">
        <label><span>${b.label}</span><strong>${b.val} / 100</strong></label>
        <div class="bar-track"><div class="bar-fill" style="width:${b.val}%;background:${b.color};"></div></div>
      </div>`
    )
    .join('');

  // Highlights
  const sorted = [...students].sort((a, b) => calcFinal(a.nilai) - calcFinal(b.nilai));
  $('highlightList').innerHTML = sorted
    .map((s) => {
      const fin = calcFinal(s.nilai);
      const badge = fin < 70 ? '<span class="badge b-risk">Perlu Bimbingan</span>' : fin >= 85 ? '<span class="badge b-ok">Unggul</span>' : '<span class="badge b-blue">Stabil</span>';
      return `
        <div class="hl-item">
          <div>
            <strong>${s.nama}</strong> <small style="color:#64748b;">(${s.nim} • ${s.kelas})</small>
            <div style="font-size:.78rem;color:#475569;">${s.catatan || '-'}</div>
          </div>
          <div style="text-align:right;">
            <strong>${fin} (${getGrade(fin)})</strong><br/>${badge}
          </div>
        </div>`;
    })
    .join('');
}

function renderStudents() {
  const pert = $('presensiPertemuan').value;
  $('hdrPert').textContent = pert;
  const fk = $('filterKelas').value;
  const list = state.students.filter((s) => fk === 'Semua' || s.kelas === fk);

  $('studentTableBody').innerHTML = list
    .map((s) => {
      const st = (s.presensi && s.presensi[pert]) || 'H';
      const pct = calcAttendancePct(s.presensi);
      const fin = calcFinal(s.nilai);
      return `
        <tr>
          <td><strong>${s.nim}</strong><br/><span class="badge b-ok" style="font-size:.66rem;">SIA Aktif</span></td>
          <td>${s.nama}<br/><small style="color:#64748b;">@${s.github || '-'} &bull; pw: <code>${s.password_sia || 'umc123'}</code></small></td>
          <td>${s.kelas}</td>
          <td>
            <select class="att-select" onchange="setAttendance(${s.id}, '${pert}', this.value)">
              <option value="H" ${st === 'H' ? 'selected' : ''}>Hadir</option>
              <option value="I" ${st === 'I' ? 'selected' : ''}>Izin</option>
              <option value="S" ${st === 'S' ? 'selected' : ''}>Sakit</option>
              <option value="A" ${st === 'A' ? 'selected' : ''}>Alpha</option>
            </select>
          </td>
          <td><span class="badge ${pct >= 80 ? 'b-ok' : 'b-warn'}">${pct}%</span></td>
          <td><strong>${fin}</strong> (${getGrade(fin)})</td>
          <td>
            <button class="btn btn-ghost btn-sm" onclick="editStudent(${s.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteStudent(${s.id})">Hapus</button>
          </td>
        </tr>`;
    })
    .join('');
}

function renderGrading() {
  const prevSel = $('rubricStudent').value;
  $('rubricStudent').innerHTML = state.students
    .map((s) => `<option value="${s.id}">${s.nim} — ${s.nama} (${s.kelas})</option>`)
    .join('');
  if (prevSel && state.students.some((s) => String(s.id) === prevSel)) {
    $('rubricStudent').value = prevSel;
  }

  $('gradeTableBody').innerHTML = state.students
    .map((s) => {
      const fin = calcFinal(s.nilai);
      const grade = getGrade(fin);
      const status = fin < 70 ? '<span class="badge b-risk">Bimbingan</span>' : '<span class="badge b-ok">Lulus</span>';
      return `
        <tr>
          <td>${s.nim}</td>
          <td><strong>${s.nama}</strong></td>
          <td>${s.nilai.web}</td>
          <td>${s.nilai.mobile}</td>
          <td>${s.nilai.visual}</td>
          <td>${s.nilai.proyek}</td>
          <td><strong>${fin}</strong></td>
          <td><strong>${grade}</strong></td>
          <td>${status}</td>
        </tr>`;
    })
    .join('');
}

function renderLogs() {
  const sorted = [...(state.logs || [])].sort((a, b) => a.pertemuan - b.pertemuan);
  $('logList').innerHTML = sorted
    .map(
      (l) => `
      <div class="log-card">
        <div class="log-card-top">
          <span>Pertemuan ${l.pertemuan} — ${l.materi}</span>
          <span class="badge b-blue">${l.platform}</span>
        </div>
        <div class="log-meta">Tanggal: ${l.tanggal} &bull; Kehadiran: <strong>${l.hadir}</strong></div>
        <div style="font-size:.83rem;"><strong>Kendala:</strong> ${l.kendala || '-'}</div>
        <div style="font-size:.83rem;margin-top:3px;"><strong>Tindak Lanjut:</strong> ${l.tindak_lanjut || '-'}</div>
        <div style="margin-top:8px;text-align:right;">
          <button class="btn btn-danger btn-sm" onclick="deleteLog(${l.id})">Hapus Log</button>
        </div>
      </div>`
    )
    .join('');
}

function renderReportA4() {
  const students = state.students || [];
  const total = students.length;
  const avgAtt = total ? Math.round(students.reduce((s, x) => s + calcAttendancePct(x.presensi), 0) / total) : 0;
  const avgScore = total ? (students.reduce((s, x) => s + calcFinal(x.nilai), 0) / total).toFixed(1) : '0.0';
  const atRisk = students.filter((x) => calcFinal(x.nilai) < 70).length;

  $('repDate').textContent = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  $('repTotalStu').textContent = `${total} Mahasiswa`;
  $('repStats').innerHTML = `
    <div class="rep-stat-box"><span>Rata-rata Hadir</span><strong>${avgAtt}%</strong></div>
    <div class="rep-stat-box"><span>Rata-rata Nilai</span><strong>${avgScore}</strong></div>
    <div class="rep-stat-box"><span>Log Pertemuan</span><strong>${state.logs.length} / 14</strong></div>
    <div class="rep-stat-box"><span>Perlu Bimbingan</span><strong>${atRisk} Mhs</strong></div>
  `;

  $('repGradeBody').innerHTML = students
    .map((s, idx) => {
      const fin = calcFinal(s.nilai);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${s.nim}</td>
          <td>${s.nama}</td>
          <td>${s.kelas}</td>
          <td>${calcAttendancePct(s.presensi)}%</td>
          <td>${s.nilai.web}</td>
          <td>${s.nilai.mobile}</td>
          <td>${s.nilai.visual}</td>
          <td>${s.nilai.proyek}</td>
          <td><strong>${fin}</strong></td>
          <td><strong>${getGrade(fin)}</strong></td>
        </tr>`;
    })
    .join('');

  $('repLogBody').innerHTML = [...state.logs]
    .sort((a, b) => a.pertemuan - b.pertemuan)
    .map(
      (l) => `
      <tr>
        <td>P-${l.pertemuan}</td>
        <td>${l.tanggal}</td>
        <td>${l.platform}</td>
        <td>${l.materi} (${l.hadir})</td>
        <td><strong>Kendala:</strong> ${l.kendala || '-'}<br/><strong>Solusi:</strong> ${l.tindak_lanjut || '-'}</td>
      </tr>`
    )
    .join('');
}

function renderAll() {
  renderDashboard();
  renderStudents();
  renderGrading();
  renderLogs();
  renderReportA4();
}

// Actions
window.setAttendance = (stuId, pert, val) => {
  const s = state.students.find((x) => x.id === stuId);
  if (!s) return;
  s.presensi = s.presensi || {};
  s.presensi[pert] = val;
  saveState(`Presensi ${s.nama} (P-${pert}) disimpan.`);
};

window.editStudent = (id) => {
  const s = state.students.find((x) => x.id === id);
  if (!s) return;
  $('stuId').value = s.id;
  $('stuNim').value = s.nim;
  $('stuNama').value = s.nama;
  $('stuKelas').value = s.kelas;
  $('stuGithub').value = s.github || '';
  $('stuPassSia').value = s.password_sia || 'umc123';
  $('stuCatatan').value = s.catatan || '';
  $('studentFormTitle').textContent = `Edit Mahasiswa: ${s.nim}`;
  $('btnCancelStu').classList.remove('hidden');
};

window.deleteStudent = (id) => {
  if (!confirm('Hapus mahasiswa ini dari daftar kelas?')) return;
  state.students = state.students.filter((x) => x.id !== id);
  saveState('Data mahasiswa dihapus.');
};

window.deleteLog = (id) => {
  if (!confirm('Hapus berita acara pertemuan ini?')) return;
  state.logs = state.logs.filter((x) => x.id !== id);
  saveState('Berita acara dihapus.');
};

function resetStudentForm() {
  $('studentForm').reset();
  $('stuId').value = '';
  $('stuPassSia').value = 'umc123';
  $('studentFormTitle').textContent = 'Tambah Mahasiswa Praktikum';
  $('btnCancelStu').classList.add('hidden');
}

function updateRubricPreview() {
  const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));
  const f = clamp($('rFunc').value);
  const c = clamp($('rCode').value);
  const u = clamp($('rUi').value);
  const d = clamp($('rDoc').value);
  const total = +(f * 0.4 + c * 0.25 + u * 0.2 + d * 0.15).toFixed(1);
  $('rubricTotal').textContent = `${total} (${getGrade(total)})`;
  return total;
}

function exportCSV() {
  const header = ['NIM', 'Nama', 'Kelas', 'GitHub', 'Kehadiran(%)', 'Web', 'Mobile', 'Visual', 'Proyek', 'Nilai Akhir', 'Grade', 'Catatan'];
  const rows = state.students.map((s) => {
    const fin = calcFinal(s.nilai);
    return [
      s.nim, s.nama, s.kelas, s.github || '', calcAttendancePct(s.presensi),
      s.nilai.web, s.nilai.mobile, s.nilai.visual, s.nilai.proyek, fin, getGrade(fin),
      (s.catatan || '').replace(/[\r\n,]+/g, ' ')
    ];
  });
  const csv = [header, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Rekap_Asdos_PBP_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast('File CSV rekap nilai berhasil diunduh.');
}

// Init UI
for (let i = 1; i <= 14; i++) {
  const opt = document.createElement('option');
  opt.value = String(i);
  opt.textContent = `Pertemuan ${i}`;
  $('presensiPertemuan').appendChild(opt);
}
$('presensiPertemuan').value = '6';
$('logTgl').value = new Date().toISOString().slice(0, 10);

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

$('studentForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = $('stuId').value;
  if (id) {
    const s = state.students.find((x) => String(x.id) === id);
    if (s) {
      s.nim = $('stuNim').value.trim();
      s.nama = $('stuNama').value.trim();
      s.kelas = $('stuKelas').value;
      s.github = $('stuGithub').value.trim();
      s.password_sia = $('stuPassSia').value.trim() || 'umc123';
      s.catatan = $('stuCatatan').value.trim();
    }
    resetStudentForm();
    saveState('Data mahasiswa & akun SIA diperbarui!');
  } else {
    const nextId = state.students.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    state.students.push({
      id: nextId,
      nim: $('stuNim').value.trim(),
      nama: $('stuNama').value.trim(),
      kelas: $('stuKelas').value,
      github: $('stuGithub').value.trim(),
      password_sia: $('stuPassSia').value.trim() || 'umc123',
      presensi: { '1': 'H' },
      nilai: { web: 80, mobile: 80, visual: 80, proyek: 80 },
      catatan: $('stuCatatan').value.trim(),
    });
    resetStudentForm();
    saveState('Mahasiswa baru disimpan & akun login SIA otomatis aktif!');
  }
});

$('btnCancelStu').addEventListener('click', resetStudentForm);
$('presensiPertemuan').addEventListener('change', renderStudents);
$('filterKelas').addEventListener('change', renderStudents);

['rFunc', 'rCode', 'rUi', 'rDoc'].forEach((id) => $(id).addEventListener('input', updateRubricPreview));
$('btnApplyRubric').addEventListener('click', () => {
  const sid = Number($('rubricStudent').value);
  const target = $('rubricTarget').value;
  const score = updateRubricPreview();
  const stu = state.students.find((x) => x.id === sid);
  if (!stu) return;
  stu.nilai[target] = Math.round(score);
  saveState(`Nilai ${target.toUpperCase()} untuk ${stu.nama} diset ke ${Math.round(score)}.`);
});

$('logForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const nextId = state.logs.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  state.logs.push({
    id: nextId,
    pertemuan: Number($('logPert').value),
    tanggal: $('logTgl').value,
    platform: $('logPlat').value,
    hadir: $('logHadir').value.trim(),
    materi: $('logMateri').value.trim(),
    kendala: $('logKendala').value.trim(),
    tindak_lanjut: $('logSolusi').value.trim(),
  });
  $('logForm').reset();
  $('logTgl').value = new Date().toISOString().slice(0, 10);
  saveState('Berita acara praktikum tersimpan.');
});

$('btnExportCSV').addEventListener('click', exportCSV);
$('btnPrintA4').addEventListener('click', () => {
  document.querySelector('[data-tab="report"]').click();
  setTimeout(() => window.print(), 180);
});

updateRubricPreview();
loadState();
