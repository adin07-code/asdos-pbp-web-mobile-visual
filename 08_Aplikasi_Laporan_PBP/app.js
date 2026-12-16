/* Portal E-Laporan Praktikum PBP — Khusus Adin Nugraha (UMC) */
(() => {
  'use strict';

  const API = 'api.php';
  const state = {
    authenticated: false,
    user: null,
    reports: [],
    settings: {},
    schedulePresets: [],
    otherCourses: [],
    selectedPhotos: [],
    selectedDocs: [],
    pendingDeleteId: null,
    activeTab: 'compose',
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatBytes(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
    if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return bytes + ' B';
  }

  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'err' ? ' err' : type === 'warn' ? ' warn' : '');
    el.textContent = msg;
    $('toastStack').appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  async function apiJson(action, bodyObj = null) {
    const opts = { credentials: 'same-origin' };
    if (bodyObj !== null) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(bodyObj);
    }
    const res = await fetch(`${API}?action=${encodeURIComponent(action)}`, opts);
    const data = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
    if (res.status === 401 && data.auth_required) {
      showLoginScreen();
    }
    return { status: res.status, data };
  }

  // ==================== AUTH FLOW ====================
  function showLoginScreen() {
    state.authenticated = false;
    $('appShell').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginError').classList.add('hidden');
  }

  function showAppShell() {
    state.authenticated = true;
    $('loginView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
  }

  async function checkAuth() {
    const { data } = await apiJson('auth_status');
    if (data.ok && data.authenticated) {
      state.user = data.user;
      showAppShell();
      await loadAllData();
    } else {
      showLoginScreen();
    }
  }

  $('toggleLoginPass').addEventListener('click', () => {
    const inp = $('loginPass');
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    $('toggleLoginPass').textContent = isPass ? 'Sembunyi' : 'Lihat';
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('loginError');
    errEl.classList.add('hidden');
    const username = $('loginUser').value.trim();
    const password = $('loginPass').value;
    if (!username || !password) {
      errEl.textContent = 'NIM / Username dan Password wajib diisi.';
      errEl.classList.remove('hidden');
      return;
    }
    const btn = $('loginBtn');
    btn.disabled = true;
    btn.textContent = 'Memverifikasi...';
    try {
      const { data } = await apiJson('login', { username, password });
      if (!data.ok) {
        errEl.textContent = data.error || 'Login gagal.';
        errEl.classList.remove('hidden');
        return;
      }
      state.user = data.user;
      $('loginPass').value = '';
      showAppShell();
      toast('Selamat datang kembali, Adin Nugraha!');
      await loadAllData();
    } finally {
      btn.disabled = false;
      btn.textContent = 'Masuk ke Portal Pribadi';
    }
  });

  $('btnLogout').addEventListener('click', async () => {
    await apiJson('logout', {});
    toast('Anda telah keluar dari portal pribadi.');
    showLoginScreen();
  });

  // ==================== TABS ====================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    document.querySelectorAll('.nav-tab, .mnav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    const target = $(`tab-${tabName}`);
    if (target) target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('.nav-tab, .mnav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('kpiWaCard').addEventListener('click', () => switchTab('settings'));

  // ==================== DATA LOADING ====================
  async function loadAllData() {
    const { data } = await apiJson('list');
    if (!data.ok) return;
    state.reports = data.reports || [];
    state.settings = data.settings || {};
    state.schedulePresets = data.schedule_presets || [];
    state.otherCourses = data.other_courses || [];

    renderKpis(data.stats || {});
    renderQuickClassChips();
    renderReports();
    renderScheduleTab();
    populateSettingsForm();
    updateWaPreview();
  }

  function renderKpis(stats) {
    $('kpiReports').textContent = stats.total_reports ?? state.reports.length;
    $('kpiPhotos').textContent = stats.total_photos ?? 0;
    $('kpiDocs').textContent = stats.total_docs ?? 0;
    $('navCountBadge').textContent = stats.total_reports ?? state.reports.length;

    const waCard = $('kpiWaCard');
    const waConfigured = Boolean(stats.wa_configured);
    const hasFonnte = Boolean(state.settings.has_fonnte_token);
    if (waConfigured) {
      waCard.classList.remove('unconfigured');
      $('kpiWaStatus').textContent = hasFonnte ? 'Auto Fonnte Aktif' : 'Siap (+' + state.settings.dosen_wa + ')';
      $('kpiWaSub').textContent = hasFonnte
        ? 'Kirim otomatis ke +' + state.settings.dosen_wa
        : 'Otomatis buka WA siap kirim (klik ubah)';
      $('prevWaPill').textContent = hasFonnte ? 'Auto-Background' : 'Auto-Buka WA';
    } else {
      waCard.classList.add('unconfigured');
      $('kpiWaStatus').textContent = 'Isi No. WA Dosen';
      $('kpiWaSub').textContent = 'Klik di sini untuk isi nomor Bapak Sugiyanto';
      $('prevWaPill').textContent = 'No. WA Belum Diisi';
    }
    $('prevDosenName').textContent = state.settings.dosen_nama || 'Dr. Sugiyanto, M.Kom.';
  }

  // ==================== QUICK SCHEDULE CHIPS ====================
  function applyPresetToForm(preset) {
    $('fKelas').value = preset.kelas;
    $('fHari').value = preset.hari;
    $('fJam').value = preset.jam;
    $('fRuangan').value = preset.ruangan;
    document.querySelectorAll('.class-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.kelas === preset.kelas);
    });
    updateWaPreview();
  }

  function renderQuickClassChips() {
    const wrap = $('quickClassChips');
    wrap.innerHTML = '';
    state.schedulePresets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'class-chip';
      btn.dataset.kelas = p.kelas;
      btn.innerHTML = `${esc(p.kelas)} <small>${esc(p.hari)} ${esc(p.jam.split(' ')[0])}</small>`;
      btn.addEventListener('click', () => applyPresetToForm(p));
      wrap.appendChild(btn);
    });
  }

  // ==================== FILE UPLOAD HANDLING ====================
  function bindDropZone(zoneId, inputId, kind) {
    const zone = $(zoneId);
    const input = $(inputId);
    const addFiles = (fileList) => {
      const arr = Array.from(fileList || []);
      if (!arr.length) return;
      if (kind === 'photo') {
        arr.forEach((f) => {
          if (f.size > 8 * 1024 * 1024) {
            toast(`Foto ${f.name} melebihi 8 MB.`, 'warn');
            return;
          }
          state.selectedPhotos.push(f);
        });
        renderSelectedPhotos();
      } else {
        arr.forEach((f) => {
          if (f.size > 25 * 1024 * 1024) {
            toast(`Dokumen ${f.name} melebihi 25 MB.`, 'warn');
            return;
          }
          state.selectedDocs.push(f);
        });
        renderSelectedDocs();
      }
      input.value = '';
      updateWaPreview();
    };

    input.addEventListener('change', () => addFiles(input.files));
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      addFiles(e.dataTransfer.files);
    });
  }

  function renderSelectedPhotos() {
    const grid = $('photoPreviewGrid');
    grid.innerHTML = '';
    state.selectedPhotos.forEach((file, idx) => {
      const item = document.createElement('div');
      item.className = 'prev-photo-item';
      const url = URL.createObjectURL(file);
      item.innerHTML = `
        <img src="${url}" alt="${esc(file.name)}">
        <button type="button" class="rm-btn" title="Hapus">&times;</button>
        <div class="cap" title="${esc(file.name)}">${esc(file.name)}</div>
      `;
      item.querySelector('.rm-btn').addEventListener('click', () => {
        URL.revokeObjectURL(url);
        state.selectedPhotos.splice(idx, 1);
        renderSelectedPhotos();
        updateWaPreview();
      });
      grid.appendChild(item);
    });
  }

  function renderSelectedDocs() {
    const list = $('docPreviewList');
    list.innerHTML = '';
    state.selectedDocs.forEach((file, idx) => {
      const ext = (file.name.split('.').pop() || 'file').toLowerCase();
      const cls = ext === 'zip' || ext === 'rar' ? 'zip' : ext === 'pdf' ? '' : 'doc';
      const row = document.createElement('div');
      row.className = 'prev-doc-item';
      row.innerHTML = `
        <div>
          <span class="ext-badge ${cls}">${esc(ext)}</span>
          <strong>${esc(file.name)}</strong>
          <small style="color:#64748B;">(${formatBytes(file.size)})</small>
        </div>
        <button type="button" class="btn btn-outline btn-sm">Hapus</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        state.selectedDocs.splice(idx, 1);
        renderSelectedDocs();
        updateWaPreview();
      });
      list.appendChild(row);
    });
  }

  bindDropZone('photoDropZone', 'fPhotos', 'photo');
  bindDropZone('docDropZone', 'fDocs', 'doc');

  // ==================== LIVE WHATSAPP PREVIEW ====================
  function buildLiveWaPreview() {
    const dosenNama = state.settings.dosen_nama || 'Dr. Sugiyanto, M.Kom.';
    const asdosNama = state.settings.asdos_nama || 'Adin Nugraha';
    const asdosNim = state.settings.asdos_nim || '230511143';
    const judul = $('fJudul').value.trim() || '[Judul Laporan Praktikum]';
    const pertemuan = $('fPertemuan').value;
    const platform = $('fPlatform').value;
    const kelas = $('fKelas').value.trim().toUpperCase() || '[Kelas]';
    const hari = $('fHari').value;
    const tanggal = $('fTanggal').value || new Date().toISOString().slice(0, 10);
    const jam = $('fJam').value.trim() || '[Jam]';
    const ruangan = $('fRuangan').value.trim() || '[Ruangan]';
    const hadir = $('fHadir').value || '0';
    const total = $('fTotalMhs').value || '0';
    const status = $('fStatus').value;
    const deskripsi = $('fDeskripsi').value.trim() || '[Keterangan & deskripsi kegiatan praktikum...]';
    const kendala = $('fKendala').value.trim();
    const repo = $('fRepoUrl').value.trim();

    const lines = [
      "Assalamu'alaikum Wr. Wb.",
      `Yth. Bapak *${dosenNama}*,`,
      '',
      'Berikut kami sampaikan *Laporan Pelaksanaan Praktikum PBP (UMC)*:',
      '━━━━━━━━━━━━━━━━━━━━',
      `• *Judul* : ${judul}`,
      `• *Pertemuan* : ${pertemuan} (${platform})`,
      `• *Kelas* : *${kelas}*`,
      `• *Hari / Tgl* : ${hari}, ${tanggal}`,
      `• *Jam* : ${jam} WIB`,
      `• *Ruangan* : ${ruangan}`,
      `• *Kehadiran* : ${hadir} / ${total} mahasiswa`,
      `• *Status* : *${status}*`,
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '*Deskripsi & Keterangan:*',
      deskripsi,
    ];
    if (kendala) {
      lines.push('', '*Kendala & Solusi di Lab:*', kendala);
    }
    if (repo) {
      lines.push('', '*Link GitHub / Referensi:*', repo);
    }
    if (state.selectedPhotos.length) {
      lines.push('', `*Foto Dokumentasi (${state.selectedPhotos.length} file):*`);
      state.selectedPhotos.forEach((f, i) => lines.push(`${i + 1}. ${f.name} — [tautan otomatis setelah unggah]`));
    }
    if (state.selectedDocs.length) {
      lines.push('', `*Dokumen Lampiran PDF/ZIP (${state.selectedDocs.length} file):*`);
      state.selectedDocs.forEach((f, i) => lines.push(`${i + 1}. ${f.name} (${formatBytes(f.size)}) — [tautan otomatis]`));
    }
    lines.push(
      '',
      '*Lihat & Cetak Laporan Resmi (A4):*',
      '[tautan resmi otomatis dibuat server]',
      '',
      'Hormat saya,',
      `*${asdosNama}* (NIM. ${asdosNim})`,
      '_Asisten Dosen PBP — S1 Teknik Informatika UMC_'
    );
    return lines.join('\n');
  }

  function updateWaPreview() {
    $('waPreviewText').textContent = buildLiveWaPreview();
  }

  ['fJudul', 'fPertemuan', 'fPlatform', 'fKelas', 'fRuangan', 'fHari', 'fTanggal', 'fJam', 'fStatus', 'fHadir', 'fTotalMhs', 'fDeskripsi', 'fKendala', 'fRepoUrl'].forEach((id) => {
    $(id).addEventListener('input', updateWaPreview);
    $(id).addEventListener('change', updateWaPreview);
  });

  $('btnCopyPreviewWa').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('waPreviewText').textContent);
      toast('Teks pratinjau WA berhasil disalin!');
    } catch {
      toast('Gagal menyalin ke clipboard.', 'warn');
    }
  });

  // ==================== CREATE / UPDATE REPORT ====================
  function resetComposeForm() {
    $('editReportId').value = '';
    $('reportForm').reset();
    $('fTanggal').value = new Date().toISOString().slice(0, 10);
    $('fPertemuan').value = 'Pertemuan 9';
    $('fHadir').value = 35;
    $('fTotalMhs').value = 38;
    $('fSendWa').checked = true;
    state.selectedPhotos = [];
    state.selectedDocs = [];
    renderSelectedPhotos();
    renderSelectedDocs();
    $('existingFilesBox').classList.add('hidden');
    $('existingFilesList').innerHTML = '';
    $('formHeading').textContent = 'Buat Laporan Praktikum Baru';
    $('formSubheading').textContent = 'Pilih kelas untuk isi otomatis hari, jam, & ruangan — unggah foto/PDF/ZIP lalu kirim otomatis ke WA Bapak Sugiyanto.';
    $('btnSubmitReport').textContent = '🚀 Unggah Laporan & Kirim WA Bapak Sugiyanto';
    $('btnCancelEdit').classList.add('hidden');
    document.querySelectorAll('.class-chip').forEach((c) => c.classList.remove('active'));
    updateWaPreview();
  }

  $('btnResetForm').addEventListener('click', resetComposeForm);
  $('btnCancelEdit').addEventListener('click', resetComposeForm);

  $('reportForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = $('editReportId').value.trim();
    const judul = $('fJudul').value.trim();
    const kelas = $('fKelas').value.trim();
    const jam = $('fJam').value.trim();
    const ruangan = $('fRuangan').value.trim();
    const deskripsi = $('fDeskripsi').value.trim();

    if (!judul || !kelas || !jam || !ruangan || !deskripsi) {
      toast('Mohon lengkapi Judul, Kelas, Jam, Ruangan, dan Keterangan/Deskripsi.', 'err');
      return;
    }

    const fd = new FormData();
    if (editId) fd.append('id', editId);
    fd.append('judul', judul);
    fd.append('pertemuan', $('fPertemuan').value);
    fd.append('tanggal', $('fTanggal').value);
    fd.append('hari', $('fHari').value);
    fd.append('kelas', kelas.toUpperCase());
    fd.append('jam', jam);
    fd.append('ruangan', ruangan);
    fd.append('platform', $('fPlatform').value);
    fd.append('hadir', $('fHadir').value || '0');
    fd.append('total_mhs', $('fTotalMhs').value || '0');
    fd.append('status', $('fStatus').value);
    fd.append('deskripsi', deskripsi);
    fd.append('kendala', $('fKendala').value.trim());
    fd.append('repo_url', $('fRepoUrl').value.trim());
    fd.append('send_wa', $('fSendWa').checked ? '1' : '0');

    if (editId) {
      const rmIds = Array.from(document.querySelectorAll('.rm-existing-file:checked')).map((el) => el.value);
      fd.append('remove_file_ids', JSON.stringify(rmIds));
    }

    state.selectedPhotos.forEach((f) => fd.append('photos[]', f));
    state.selectedDocs.forEach((f) => fd.append('docs[]', f));

    const btn = $('btnSubmitReport');
    btn.disabled = true;
    const origText = btn.textContent;
    btn.textContent = 'Mengunggah ke server...';

    try {
      const action = editId ? 'update' : 'create';
      const res = await fetch(`${API}?action=${action}`, {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
      if (!data.ok) {
        toast(data.error || 'Gagal menyimpan laporan.', 'err');
        return;
      }
      if (data.upload_warnings && data.upload_warnings.length) {
        data.upload_warnings.forEach((w) => toast(w, 'warn'));
      }

      const rep = data.report;
      const wa = data.wa || { wa_status: rep.wa_status, wa_log: rep.wa_log, wa_url: rep.wa_url, wa_message: rep.wa_message, sent_auto: false };

      resetComposeForm();
      await loadAllData();

      if (editId) {
        toast('Perubahan laporan berhasil disimpan!');
        switchTab('history');
      } else {
        openWaModal(rep, wa);
        // Auto-buka WhatsApp jika tidak terkirim background via Fonnte dan checkbox auto_open aktif
        if (!wa.sent_auto && state.settings.auto_open_wa !== false && wa.wa_url) {
          window.open(wa.wa_url, '_blank', 'noopener');
        }
      }
    } catch (err) {
      toast('Gagal terhubung ke server: ' + err.message, 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  function openWaModal(rep, wa) {
    $('waModalTitle').textContent = wa.sent_auto
      ? '✅ Terkirim Otomatis ke WA Dr. Sugiyanto!'
      : '✅ Laporan Diunggah — Siap Kirim ke WhatsApp';
    const banner = $('waModalStatus');
    banner.textContent = wa.wa_log || 'Laporan & lampiran tersimpan di server.';
    banner.className = 'wa-status-banner' + (wa.wa_status === 'failed_auto' ? ' warn' : '');
    $('waModalMsg').textContent = wa.wa_message || rep.wa_message || '';
    $('waModalOpenBtn').href = wa.wa_url || rep.wa_url || '#';
    $('waModalViewBtn').href = rep.view_url || '#';
    $('waModal').classList.remove('hidden');
  }

  $('waModalCopyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('waModalMsg').textContent);
      toast('Pesan WhatsApp berhasil disalin!');
    } catch {
      toast('Gagal menyalin pesan.', 'warn');
    }
  });

  // ==================== RENDER HISTORY ====================
  function getFilteredReports() {
    const q = $('searchInput').value.trim().toLowerCase();
    const kls = $('filterKelas').value;
    const st = $('filterStatus').value;
    return state.reports.filter((r) => {
      if (kls && r.kelas !== kls) return false;
      if (st && r.status !== st) return false;
      if (q) {
        const hay = `${r.id} ${r.judul} ${r.kelas} ${r.ruangan} ${r.pertemuan} ${r.deskripsi} ${r.kendala}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderReports() {
    const list = $('reportsList');
    const items = getFilteredReports();
    if (!items.length) {
      list.innerHTML = '<div class="empty-state"><strong>Belum ada laporan yang cocok.</strong><br>Silakan buat laporan baru pada tab <em>Buat Laporan</em>.</div>';
      return;
    }

    list.innerHTML = '';
    items.forEach((r) => {
      const card = document.createElement('article');
      card.className = 'report-card';

      const statusCls = r.status === 'Terlaksana' ? 'badge-ok' : 'badge-warn';
      const waBadge = r.wa_status === 'sent_auto'
        ? '<span class="badge badge-wa-auto">✓ WA Terkirim Otomatis</span>'
        : '<span class="badge badge-wa-man">WA Siap Kirim</span>';

      const photosHtml = (r.photos || []).length
        ? `<div class="rep-gallery">${r.photos.map((p) =>
            `<img class="rep-thumb" src="${esc(p.path)}" alt="${esc(p.original_name)}" data-full="${esc(p.path)}" data-cap="${esc(p.original_name)} (${esc(p.size_human || '')})">`
          ).join('')}</div>`
        : '';

      const docsHtml = (r.docs || []).length
        ? `<div class="rep-docs">${r.docs.map((d) => {
            const ext = (d.ext || 'file').toLowerCase();
            const bcls = ext === 'zip' || ext === 'rar' ? 'zip' : ext === 'pdf' ? '' : 'doc';
            return `<a class="doc-chip" href="${esc(d.path)}" target="_blank" download><span class="ext-badge ${bcls}">${esc(ext)}</span>${esc(d.original_name)} <small>(${esc(d.size_human || '')})</small></a>`;
          }).join('')}</div>`
        : '';

      const kendalaHtml = r.kendala
        ? `<div class="rep-kendala"><strong>Kendala &amp; Solusi:</strong> ${esc(r.kendala)}</div>`
        : '';

      const repoHtml = r.repo_url
        ? `<div style="font-size:12px;margin-bottom:6px;">🔗 <a href="${esc(r.repo_url)}" target="_blank" rel="noopener" style="color:#2563EB;font-weight:600;">${esc(r.repo_url)}</a></div>`
        : '';

      card.innerHTML = `
        <div class="rep-top">
          <div>
            <div class="rep-badges">
              <span class="badge badge-cls">${esc(r.kelas)}</span>
              <span class="badge badge-p">${esc(r.pertemuan)}</span>
              <span class="badge ${statusCls}">${esc(r.status)}</span>
              ${waBadge}
            </div>
            <h3 class="rep-title">${esc(r.judul)}</h3>
          </div>
          <span class="mono" style="font-size:11px;color:#64748B;">${esc(r.id)}</span>
        </div>
        <div class="rep-meta">
          <span>📅 ${esc(r.hari)}, ${esc(r.tanggal)}</span>
          <span>⏰ ${esc(r.jam)} WIB</span>
          <span>🏫 ${esc(r.ruangan)}</span>
          <span>👥 Hadir: <strong>${r.hadir}/${r.total_mhs}</strong></span>
          <span>💻 ${esc(r.platform)}</span>
        </div>
        <p class="rep-desc">${esc(r.deskripsi)}</p>
        ${kendalaHtml}
        ${repoHtml}
        ${photosHtml}
        ${docsHtml}
        <div class="rep-footer">
          <span class="rep-wa-log">${esc(r.wa_log || '')}</span>
          <div class="rep-actions">
            <button type="button" class="btn btn-emerald btn-sm act-wa">💬 Kirim WA</button>
            <a class="btn btn-outline btn-sm" href="${esc(r.view_url)}" target="_blank" rel="noopener">🖨️ A4 Dosen</a>
            <button type="button" class="btn btn-outline btn-sm act-edit">✏️ Edit</button>
            <button type="button" class="btn btn-outline btn-sm act-del" style="color:#DC2626;border-color:#FECACA;">🗑️ Hapus</button>
          </div>
        </div>
      `;

      // Lightbox clicks
      card.querySelectorAll('.rep-thumb').forEach((img) => {
        img.addEventListener('click', () => {
          $('lightboxImg').src = img.dataset.full;
          $('lightboxCap').textContent = img.dataset.cap;
          $('lightboxModal').classList.remove('hidden');
        });
      });

      // Resend WA
      card.querySelector('.act-wa').addEventListener('click', async () => {
        const { data } = await apiJson('resend_wa', { id: r.id });
        if (!data.ok) {
          toast(data.error || 'Gagal memproses WA.', 'err');
          return;
        }
        await loadAllData();
        openWaModal(r, data.wa);
        if (!data.wa.sent_auto && data.wa.wa_url) {
          window.open(data.wa.wa_url, '_blank', 'noopener');
        }
      });

      // Edit
      card.querySelector('.act-edit').addEventListener('click', () => startEditReport(r));

      // Delete
      card.querySelector('.act-del').addEventListener('click', () => {
        state.pendingDeleteId = r.id;
        $('deleteModalDesc').innerHTML = `Anda yakin ingin menghapus laporan <strong>${esc(r.judul)}</strong> (${esc(r.kelas)} — ${esc(r.pertemuan)})?`;
        $('deleteModal').classList.remove('hidden');
      });

      list.appendChild(card);
    });
  }

  function startEditReport(r) {
    $('editReportId').value = r.id;
    $('fJudul').value = r.judul || '';
    $('fPertemuan').value = r.pertemuan || 'Pertemuan 9';
    $('fPlatform').value = r.platform || 'Visual / Desktop';
    $('fKelas').value = r.kelas || '';
    $('fRuangan').value = r.ruangan || '';
    $('fHari').value = r.hari || 'Senin';
    $('fTanggal').value = r.tanggal || new Date().toISOString().slice(0, 10);
    $('fJam').value = r.jam || '';
    $('fStatus').value = r.status || 'Terlaksana';
    $('fHadir').value = r.hadir ?? 0;
    $('fTotalMhs').value = r.total_mhs ?? 0;
    $('fDeskripsi').value = r.deskripsi || '';
    $('fKendala').value = r.kendala || '';
    $('fRepoUrl').value = r.repo_url || '';

    const allExisting = [
      ...(r.photos || []).map((p) => ({ ...p, kind: 'Foto' })),
      ...(r.docs || []).map((d) => ({ ...d, kind: 'Dokumen' })),
    ];
    if (allExisting.length) {
      $('existingFilesBox').classList.remove('hidden');
      $('existingFilesList').innerHTML = allExisting.map((f) => `
        <label class="prev-doc-item" style="cursor:pointer;">
          <span><input type="checkbox" class="rm-existing-file" value="${esc(f.id)}" style="margin-right:8px;">[${f.kind}] <strong>${esc(f.original_name)}</strong> (${esc(f.size_human || '')})</span>
          <span style="font-size:11px;color:#DC2626;">Centang utk hapus</span>
        </label>
      `).join('');
    } else {
      $('existingFilesBox').classList.add('hidden');
      $('existingFilesList').innerHTML = '';
    }

    $('formHeading').textContent = 'Edit Laporan: ' + r.id;
    $('formSubheading').textContent = 'Perbarui data laporan atau tambahkan foto/dokumen lampiran baru.';
    $('btnSubmitReport').textContent = '💾 Simpan Perubahan Laporan';
    $('btnCancelEdit').classList.remove('hidden');
    updateWaPreview();
    switchTab('compose');
  }

  $('confirmDeleteBtn').addEventListener('click', async () => {
    if (!state.pendingDeleteId) return;
    const { data } = await apiJson('delete', { id: state.pendingDeleteId });
    $('deleteModal').classList.add('hidden');
    state.pendingDeleteId = null;
    if (!data.ok) {
      toast(data.error || 'Gagal menghapus laporan.', 'err');
      return;
    }
    toast('Laporan beserta lampirannya berhasil dihapus permanen.');
    await loadAllData();
  });

  ['searchInput', 'filterKelas', 'filterStatus'].forEach((id) => {
    $(id).addEventListener('input', renderReports);
    $(id).addEventListener('change', renderReports);
  });

  // ==================== EXPORT CSV & PRINT RECAP ====================
  $('btnExportCsv').addEventListener('click', () => {
    const items = getFilteredReports();
    if (!items.length) {
      toast('Tidak ada data laporan untuk diekspor.', 'warn');
      return;
    }
    const headers = ['No', 'Kode Laporan', 'Pertemuan', 'Kelas', 'Hari', 'Tanggal', 'Jam', 'Ruangan', 'Platform', 'Hadir', 'Total Mhs', 'Status', 'Judul', 'Deskripsi', 'Kendala', 'Jumlah Foto', 'Jumlah Dokumen', 'Status WA', 'Tautan A4'];
    const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((r, i) => [
      i + 1, r.id, r.pertemuan, r.kelas, r.hari, `="${r.tanggal}"`, r.jam, r.ruangan, r.platform,
      r.hadir, r.total_mhs, r.status, r.judul, r.deskripsi, r.kendala,
      (r.photos || []).length, (r.docs || []).length, r.wa_status, r.view_url,
    ].map(csvCell).join(','));

    const bom = '\uFEFF' + headers.map(csvCell).join(',') + '\r\n' + rows.join('\r\n');
    const blob = new Blob([bom], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_Laporan_PBP_Adin_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
    a.click();
    toast('Rekap Excel (CSV) berhasil diunduh!');
  });

  $('btnPrintRecap').addEventListener('click', () => {
    const items = getFilteredReports();
    const s = state.settings;
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    $('printArea').innerHTML = `
      <div class="p-kop">
        <img src="logo-umc.png" alt="Logo UMC">
        <div class="p-kop-t">
          <div style="font-size:13pt;font-weight:800;color:#991B1B;">UNIVERSITAS MUHAMMADIYAH CIREBON</div>
          <div style="font-size:10pt;font-weight:700;">FAKULTAS TEKNIK — PRODI S1 TEKNIK INFORMATIKA</div>
          <div style="font-size:8.5pt;color:#475569;">Rekapitulasi Laporan Pelaksanaan Praktikum Pemrograman Berbasis Platform (PBP)</div>
        </div>
      </div>
      <div style="font-size:9pt;margin-bottom:10px;">
        <strong>Dosen Pengampu:</strong> ${esc(s.dosen_nama || 'Dr. Sugiyanto, M.Kom.')} (NIDN. ${esc(s.dosen_nidn || '0404067905')}) &nbsp;|&nbsp;
        <strong>Asisten Dosen:</strong> ${esc(s.asdos_nama || 'Adin Nugraha')} (NIM. ${esc(s.asdos_nim || '230511143')}) &nbsp;|&nbsp;
        <strong>Total:</strong> ${items.length} laporan
      </div>
      <table class="p-table">
        <thead>
          <tr><th>No</th><th>Tanggal &amp; Jam</th><th>Kelas / Ruang</th><th>Pertemuan &amp; Judul</th><th>Hadir</th><th>Lampiran</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${items.map((r, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${esc(r.hari)}, ${esc(r.tanggal)}<br>${esc(r.jam)}</td>
              <td><strong>${esc(r.kelas)}</strong><br>${esc(r.ruangan)}</td>
              <td><strong>${esc(r.pertemuan)}</strong> — ${esc(r.judul)}<br><small>${esc(r.deskripsi)}</small></td>
              <td>${r.hadir}/${r.total_mhs}</td>
              <td>${(r.photos || []).length} foto<br>${(r.docs || []).length} dok</td>
              <td>${esc(r.status)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="p-sig">
        <div>Mengetahui,<br><strong>Dosen Pengampu Mata Kuliah</strong><div style="height:52px;"></div><strong><u>${esc(s.dosen_nama || 'Dr. Sugiyanto, M.Kom.')}</u></strong><br>NIDN. ${esc(s.dosen_nidn || '0404067905')}</div>
        <div>Cirebon, ${today}<br><strong>Asisten Dosen PBP</strong><div style="height:52px;"></div><strong><u>${esc(s.asdos_nama || 'Adin Nugraha')}</u></strong><br>NIM. ${esc(s.asdos_nim || '230511143')}</div>
      </div>
    `;
    window.print();
  });

  // ==================== SCHEDULE TAB ====================
  function renderScheduleTab() {
    const wrap = $('scheduleCards');
    wrap.innerHTML = '';
    state.schedulePresets.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'sched-card' + (p.warn ? ' warn' : '');
      card.innerHTML = `
        <div>
          <div class="sched-head">
            <strong>${esc(p.kelas)}</strong>
            <span class="badge ${p.warn ? 'badge-warn' : 'badge-ok'}">${p.warn ? 'Konfirmasi Jam' : 'Normal'}</span>
          </div>
          <div class="sched-info" style="margin-top:8px;">
            <div>📅 <strong>${esc(p.hari)}</strong></div>
            <div>⏰ <span class="mono">${esc(p.jam)}</span> WIB</div>
            <div>🏫 ${esc(p.ruangan)}</div>
            <div style="font-size:11.5px;color:#64748B;margin-top:4px;">${esc(p.note)}</div>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm btn-full">+ Buat Laporan ${esc(p.kelas)}</button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        resetComposeForm();
        applyPresetToForm(p);
        switchTab('compose');
        toast(`Form diisi otomatis untuk kelas ${p.kelas} (${p.ruangan}).`);
      });
      wrap.appendChild(card);
    });

    $('otherCoursesBody').innerHTML = state.otherCourses.map((c) => `
      <tr>
        <td><strong>${esc(c.hari)}</strong></td>
        <td class="mono">${esc(c.jam)}</td>
        <td>${esc(c.mk)}</td>
        <td class="mono">${esc(c.kelas)}</td>
        <td>${esc(c.ruangan)}</td>
      </tr>
    `).join('');
  }

  // ==================== SETTINGS & PASSWORD ====================
  function populateSettingsForm() {
    const s = state.settings;
    $('sDosenNama').value = s.dosen_nama || 'Dr. Sugiyanto, M.Kom.';
    $('sDosenNidn').value = s.dosen_nidn || '0404067905';
    $('sDosenWa').value = s.dosen_wa || '';
    $('sWaMode').value = s.wa_mode || 'hybrid';
    $('sAutoOpenWa').checked = s.auto_open_wa !== false;
    $('sWebhookUrl').value = s.custom_webhook_url || '';
    $('sBaseUrl').value = s.public_base_url || 'https://pbp.adinnugraha.site';
    $('sFonnteToken').value = '';
    $('sFonnteStatus').textContent = s.has_fonnte_token
      ? `Status token: Tersimpan (${s.fonnte_token_masked}) — Auto-kirim background aktif!`
      : 'Status token: Belum diisi (memakai mode Auto-Buka WhatsApp gratis).';

    if (state.user && state.user.username) {
      $('pUsername').value = state.user.username;
    }
  }

  $('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      dosen_nama: $('sDosenNama').value.trim(),
      dosen_nidn: $('sDosenNidn').value.trim(),
      dosen_wa: $('sDosenWa').value.trim(),
      wa_mode: $('sWaMode').value,
      auto_open_wa: $('sAutoOpenWa').checked,
      fonnte_token: $('sFonnteToken').value.trim(),
      custom_webhook_url: $('sWebhookUrl').value.trim(),
      public_base_url: $('sBaseUrl').value.trim(),
    };
    const { data } = await apiJson('save_settings', payload);
    if (!data.ok) {
      toast(data.error || 'Gagal menyimpan pengaturan.', 'err');
      return;
    }
    toast(data.message || 'Pengaturan WA tersimpan!');
    await loadAllData();
  });

  $('btnTestWa').addEventListener('click', async () => {
    const { data } = await apiJson('test_wa', {});
    if (!data.ok) {
      toast(data.error || 'Gagal uji WA.', 'err');
      return;
    }
    openWaModal({ view_url: '#' }, data.wa);
    if (!data.wa.sent_auto && data.wa.wa_url) {
      window.open(data.wa.wa_url, '_blank', 'noopener');
    }
  });

  $('passForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const oldPass = $('pOldPass').value;
    const newPass = $('pNewPass').value;
    const confPass = $('pConfirmPass').value;
    if (newPass !== confPass) {
      toast('Konfirmasi password baru tidak sama.', 'err');
      return;
    }
    const { data } = await apiJson('change_password', {
      username: $('pUsername').value.trim(),
      old_password: oldPass,
      new_password: newPass,
    });
    if (!data.ok) {
      toast(data.error || 'Gagal memperbarui password.', 'err');
      return;
    }
    $('pOldPass').value = '';
    $('pNewPass').value = '';
    $('pConfirmPass').value = '';
    toast(data.message || 'Password pribadi diperbarui!');
  });

  // ==================== MODAL CLOSE HANDLERS ====================
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
  });
  document.querySelectorAll('.modal-backdrop').forEach((bg) => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) bg.classList.add('hidden');
    });
  });

  // INIT
  $('fTanggal').value = new Date().toISOString().slice(0, 10);
  checkAuth();
})();
