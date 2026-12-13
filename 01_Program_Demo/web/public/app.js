const API_URL = '/api/tasks';

const els = {
  form: document.getElementById('taskForm'),
  formTitle: document.getElementById('formTitle'),
  taskId: document.getElementById('taskId'),
  judul: document.getElementById('judul'),
  platform: document.getElementById('platform'),
  prioritas: document.getElementById('prioritas'),
  status: document.getElementById('status'),
  deadline: document.getElementById('deadline'),
  catatan: document.getElementById('catatan'),
  btnSubmit: document.getElementById('btnSubmit'),
  btnCancel: document.getElementById('btnCancel'),
  btnRefresh: document.getElementById('btnRefresh'),
  filterPlatform: document.getElementById('filterPlatform'),
  filterStatus: document.getElementById('filterStatus'),
  taskList: document.getElementById('taskList'),
  statTotal: document.getElementById('statTotal'),
  statWeb: document.getElementById('statWeb'),
  statMobile: document.getElementById('statMobile'),
  statVisual: document.getElementById('statVisual'),
  statDone: document.getElementById('statDone'),
  toast: document.getElementById('toast'),
};

let allTasks = [];

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function platformBadge(platform) {
  const map = { Web: 'badge-web', Mobile: 'badge-mobile', Visual: 'badge-visual' };
  return `<span class="badge ${map[platform] || 'badge-web'}">${escapeHtml(platform)}</span>`;
}

function statusBadge(status) {
  const map = { Selesai: 'badge-selesai', Proses: 'badge-proses', 'Belum Mulai': 'badge-belum' };
  return `<span class="badge ${map[status] || 'badge-belum'}">${escapeHtml(status)}</span>`;
}

async function fetchTasks() {
  try {
    const res = await fetch(API_URL);
    const json = await res.json();
    allTasks = json.data || [];
    updateStats();
    renderTasks();
  } catch (err) {
    showToast('Gagal terhubung ke API Server.');
  }
}

function updateStats() {
  els.statTotal.textContent = allTasks.length;
  els.statWeb.textContent = allTasks.filter((t) => t.platform === 'Web').length;
  els.statMobile.textContent = allTasks.filter((t) => t.platform === 'Mobile').length;
  els.statVisual.textContent = allTasks.filter((t) => t.platform === 'Visual').length;
  els.statDone.textContent = allTasks.filter((t) => t.status === 'Selesai').length;
}

function renderTasks() {
  const fp = els.filterPlatform.value;
  const fs = els.filterStatus.value;

  const filtered = allTasks.filter((t) => {
    const matchP = fp === 'Semua' || t.platform === fp;
    const matchS = fs === 'Semua' || t.status === fs;
    return matchP && matchS;
  });

  if (filtered.length === 0) {
    els.taskList.innerHTML = `<div class="empty-state">Tidak ada tugas yang sesuai filter.</div>`;
    return;
  }

  els.taskList.innerHTML = filtered
    .map(
      (t) => `
      <article class="task-item">
        <div class="task-top">
          <div class="task-title">#${t.id} — ${escapeHtml(t.judul)}</div>
          <div class="badges">
            ${platformBadge(t.platform)}
            ${statusBadge(t.status)}
          </div>
        </div>
        <p class="task-note">${escapeHtml(t.catatan || 'Belum ada catatan teknis.')}</p>
        <div class="task-footer">
          <span>Prioritas: <strong>${escapeHtml(t.prioritas)}</strong> &bull; Tenggat: <strong>${escapeHtml(t.deadline)}</strong></span>
          <div class="task-actions">
            <button class="btn btn-ghost btn-sm" onclick="toggleStatus(${t.id})">Ubah Status</button>
            <button class="btn btn-ghost btn-sm" onclick="editTask(${t.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteTask(${t.id})">Hapus</button>
          </div>
        </div>
      </article>`
    )
    .join('');
}

function resetForm() {
  els.form.reset();
  els.taskId.value = '';
  els.deadline.value = new Date().toISOString().slice(0, 10);
  els.formTitle.textContent = 'Tambah Modul / Tugas Baru';
  els.btnSubmit.textContent = 'Simpan Tugas';
  els.btnCancel.classList.add('hidden');
}

window.editTask = (id) => {
  const t = allTasks.find((item) => item.id === id);
  if (!t) return;
  els.taskId.value = t.id;
  els.judul.value = t.judul;
  els.platform.value = t.platform;
  els.prioritas.value = t.prioritas;
  els.status.value = t.status;
  els.deadline.value = t.deadline;
  els.catatan.value = t.catatan || '';
  els.formTitle.textContent = `Edit Tugas #${t.id}`;
  els.btnSubmit.textContent = 'Perbarui Tugas';
  els.btnCancel.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.toggleStatus = async (id) => {
  const t = allTasks.find((item) => item.id === id);
  if (!t) return;
  const order = ['Belum Mulai', 'Proses', 'Selesai'];
  const nextStatus = order[(order.indexOf(t.status) + 1) % order.length];
  await fetch(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: nextStatus }),
  });
  showToast(`Status tugas #${id} diubah ke "${nextStatus}"`);
  fetchTasks();
};

window.deleteTask = async (id) => {
  if (!confirm(`Hapus tugas #${id}?`)) return;
  await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
  showToast(`Tugas #${id} dihapus.`);
  fetchTasks();
};

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    judul: els.judul.value.trim(),
    platform: els.platform.value,
    prioritas: els.prioritas.value,
    status: els.status.value,
    deadline: els.deadline.value,
    catatan: els.catatan.value.trim(),
  };

  const id = els.taskId.value;
  if (id) {
    await fetch(`${API_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    showToast(`Tugas #${id} berhasil diperbarui.`);
  } else {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    showToast('Tugas baru berhasil ditambahkan.');
  }
  resetForm();
  fetchTasks();
});

els.btnCancel.addEventListener('click', resetForm);
els.btnRefresh.addEventListener('click', () => {
  fetchTasks();
  showToast('Data disinkronkan dengan server.');
});
els.filterPlatform.addEventListener('change', renderTasks);
els.filterStatus.addEventListener('change', renderTasks);

resetForm();
fetchTasks();
