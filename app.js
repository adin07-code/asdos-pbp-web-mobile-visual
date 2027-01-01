/* E-Laporan PBP Mobile-First PWA — Khusus Adin Nugraha (UMC) */
(() => {
  'use strict';

  const API = 'api.php';
  const DEFAULT_WA = '';

  const state = {
    reports: [],
    settings: {},
    presets: [],
    otherCourses: [],
    photos: [],
    docs: [],
    filterKelas: '',
    deleteId: null,
    deferredInstall: null,
    isDemo: new URLSearchParams(window.location.search).get('demo') === '1',
    authenticated: false,
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function fmtDateId(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return String(iso || '');
    const bln = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    return `${parseInt(m[3], 10)} ${bln[parseInt(m[2], 10) - 1] || m[2]} ${m[1]}`;
  }

  function fmtSize(b) {
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  function fmtPhoneDisplay(num) {
    const d = String(num || '').replace(/\D+/g, '');
    if (d.startsWith('62') && d.length >= 11) {
      return `+62 ${d.slice(2, 5)}-${d.slice(5, 9)}-${d.slice(9)}`;
    }
    return d ? '+' + d : 'Belum diatur';
  }

  function toast(msg, type = 'ok') {
    const t = document.createElement('div');
    t.className = 'toast' + (type === 'err' ? ' err' : type === 'warn' ? ' warn' : '');
    t.textContent = msg;
    $('toastArea').appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  async function apiJson(action, body = null) {
    const opts = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const res = await fetch(`${API}?action=${encodeURIComponent(action)}`, opts);
    return res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
  }

  // ==================== PWA INSTALL & SERVICE WORKER ====================
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstall = e;
    $('installBanner').classList.remove('hidden');
  });
  $('btnInstallApp').addEventListener('click', async () => {
    if (!state.deferredInstall) return;
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice;
    state.deferredInstall = null;
    $('installBanner').classList.add('hidden');
  });
  $('btnDismissInstall').addEventListener('click', () => {
    $('installBanner').classList.add('hidden');
  });

  // ==================== NAVIGATION ====================
  function switchTab(name) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    const el = $(`tab-${name}`);
    if (el) el.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  function showAuthGate(msg = '') {
    $('authGate').classList.remove('hidden');
    $('demoBanner').classList.add('hidden');
    $('btnAuthAction').classList.add('hidden');
    if (msg) {
      $('authError').textContent = msg;
      $('authError').classList.remove('hidden');
    } else {
      $('authError').classList.add('hidden');
    }
    setTimeout(() => $('authPinInput')?.focus(), 50);
  }

  function hideAuthGate() {
    $('authGate').classList.add('hidden');
    $('authError').classList.add('hidden');
  }

  function syncModeBanner() {
    if (state.isDemo) {
      $('demoBanner').classList.remove('hidden');
      $('btnAuthAction').classList.add('hidden');
    } else {
      $('demoBanner').classList.add('hidden');
      if (state.authenticated) {
        $('btnAuthAction').classList.remove('hidden');
        $('authActionLabel').textContent = '🔒 Keluar';
      } else {
        $('btnAuthAction').classList.add('hidden');
      }
    }
  }

  // ==================== LOAD DATA ====================
  async function loadAll() {
    const data = await apiJson(state.isDemo ? 'demo' : 'list');
    if (data.auth_required) {
      state.authenticated = false;
      showAuthGate();
      return;
    }
    if (!data.ok) {
      toast(data.error || 'Gagal memuat data server.', 'err');
      return;
    }
    state.authenticated = !state.isDemo;
    hideAuthGate();
    syncModeBanner();
    state.reports = data.reports || [];
    state.settings = data.settings || {};
    state.presets = data.schedule_presets || [];
    state.otherCourses = data.other_courses || [];

    const st = data.stats || {};
    const cnt = st.total_reports ?? state.reports.length;
    $('badgeCount').textContent = cnt;
    $('mobBadge').textContent = cnt;
    $('archiveStatsText').textContent = `${cnt} laporan • ${st.total_photos ?? 0} foto • ${st.total_docs ?? 0} dokumen`;

    const waNum = state.settings.dosen_wa || DEFAULT_WA;
    $('waTargetDisplay').textContent = fmtPhoneDisplay(waNum);
    $('waDot').classList.toggle('off', !waNum);
    $('waTopLabel').textContent = state.settings.has_fonnte_token ? 'Auto WA' : 'Atur WA';

    if (st.storage) {
      const sg = st.storage;
      $('stPhotos').textContent = sg.photos_human || '0 B';
      $('stDocs').textContent = sg.docs_human || '0 B';
      $('stAppTot').textContent = sg.app_total_human || '0 B';
      $('stSafeBadge').textContent = sg.outside_git ? '✓ Anti-Reset Aktif' : 'Mode Lokal';
      if (sg.disk_available && sg.disk_total_bytes && sg.disk_total_bytes < 500 * 1073741824) {
        $('stDiskMain').textContent = `Sisa ${sg.disk_free_human} dari ${sg.disk_total_human}`;
        $('stDiskPct').textContent = `${sg.disk_used_pct}% terpakai`;
        $('stDiskFill').style.width = Math.min(100, Math.max(2, sg.disk_used_pct)) + '%';
      } else {
        const pctApp = Math.min(100, Math.max(1, Number(((sg.app_total_bytes || 0) / (50 * 1073741824) * 100).toFixed(2))));
        $('stDiskMain').textContent = `Data PBP: ${sg.app_total_human} • Server lega (${sg.disk_free_human})`;
        $('stDiskPct').textContent = `< ${Math.max(0.1, pctApp)}%`;
        $('stDiskFill').style.width = Math.max(3, pctApp) + '%';
      }
    }

    renderClassRail();
    renderHistory();
    renderSchedule();
    syncSettingsUI();
    updateSlotSummary();
  }

  // ==================== STEP 1: CLASS RAIL ====================
  function selectClassPreset(p) {
    $('fKelas').value = p.kelas;
    $('fHari').value = p.hari;
    $('fJam').value = p.jam;
    $('fRuangan').value = p.ruangan;
    document.querySelectorAll('.cls-card').forEach((c) => c.classList.toggle('active', c.dataset.kls === p.kelas));
    updateSlotSummary();
  }

  function renderClassRail() {
    const rail = $('classRail');
    const cur = $('fKelas').value.trim().toUpperCase() || 'TI24C';
    rail.innerHTML = '';
    state.presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cls-card' + (p.kelas === cur ? ' active' : '');
      btn.dataset.kls = p.kelas;
      btn.innerHTML = `<strong>${esc(p.kelas)}</strong><small>${esc(p.hari)} • ${esc(p.jam.split(' ')[0])}</small>`;
      btn.addEventListener('click', () => selectClassPreset(p));
      rail.appendChild(btn);
    });
  }

  function updateSlotSummary() {
    const kls = $('fKelas').value.trim().toUpperCase() || '-';
    const hari = $('fHari').value;
    const jam = $('fJam').value.trim() || '-';
    const ruang = $('fRuangan').value.trim() || '-';
    const tgl = $('fTanggal').value || new Date().toISOString().slice(0, 10);
    $('slotKlsTag').textContent = kls;
    $('slotTimeText').textContent = `${hari} • ${jam} WIB`;
    $('slotRoomText').textContent = `🏫 ${ruang}`;
    $('slotDateBadge').textContent = fmtDateId(tgl);
  }

  ['fKelas', 'fHari', 'fJam', 'fRuangan', 'fTanggal'].forEach((id) => {
    $(id).addEventListener('input', updateSlotSummary);
    $(id).addEventListener('change', updateSlotSummary);
  });

  $('btnToggleScheduleEdit').addEventListener('click', () => {
    const box = $('manualScheduleBox');
    const open = box.classList.toggle('hidden');
    $('btnToggleScheduleEdit').textContent = open ? 'Ubah Jam / Ruang ▾' : 'Tutup ▴';
  });

  // ==================== FILE PICKERS ====================
  function bindPicker(tileId, inputId, kind) {
    const tile = $(tileId);
    const inp = $(inputId);
    const add = (flist) => {
      Array.from(flist || []).forEach((f) => {
        if (kind === 'photo') {
          if (f.size > 8 * 1024 * 1024) return toast(`Foto ${f.name} > 8 MB`, 'warn');
          state.photos.push(f);
        } else {
          if (f.size > 25 * 1024 * 1024) return toast(`File ${f.name} > 25 MB`, 'warn');
          state.docs.push(f);
        }
      });
      inp.value = '';
      renderSelectedFiles();
    };
    inp.addEventListener('change', () => add(inp.files));
    tile.addEventListener('dragover', (e) => { e.preventDefault(); tile.classList.add('drag'); });
    tile.addEventListener('dragleave', () => tile.classList.remove('drag'));
    tile.addEventListener('drop', (e) => { e.preventDefault(); tile.classList.remove('drag'); add(e.dataTransfer.files); });
  }

  function renderSelectedFiles() {
    const ps = $('photoStrip');
    ps.innerHTML = '';
    state.photos.forEach((f, i) => {
      const url = URL.createObjectURL(f);
      const d = document.createElement('div');
      d.className = 'p-thumb';
      d.innerHTML = `<img src="${url}" alt="${esc(f.name)}"><button type="button">&times;</button>`;
      d.querySelector('button').addEventListener('click', () => {
        URL.revokeObjectURL(url);
        state.photos.splice(i, 1);
        renderSelectedFiles();
      });
      ps.appendChild(d);
    });

    const dl = $('docChipList');
    dl.innerHTML = '';
    state.docs.forEach((f, i) => {
      const ext = (f.name.split('.').pop() || 'file').toLowerCase();
      const cls = ext === 'zip' || ext === 'rar' ? 'zip' : '';
      const row = document.createElement('div');
      row.className = 'f-chip';
      row.innerHTML = `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span class="ext ${cls}">${esc(ext)}</span>${esc(f.name)} <small style="color:#64748B;">(${fmtSize(f.size)})</small></span><button type="button" class="btn-soft btn-xs">&times;</button>`;
      row.querySelector('button').addEventListener('click', () => {
        state.docs.splice(i, 1);
        renderSelectedFiles();
      });
      dl.appendChild(row);
    });
  }

  bindPicker('photoDrop', 'fPhotos', 'photo');
  bindPicker('docDrop', 'fDocs', 'doc');

  // ==================== BUILD LIVE WA PREVIEW ====================
  function composeWaText() {
    const s = state.settings;
    const dosen = s.dosen_nama || 'Dr. Sugiyanto, M.Kom.';
    const asdos = s.asdos_nama || 'Adin Nugraha';
    const nim = s.asdos_nim || '230511143';
    const lines = [
      "Assalamu'alaikum Wr. Wb.",
      `Yth. Bapak *${dosen}*,`,
      '',
      'Berikut kami sampaikan *Laporan Pelaksanaan Praktikum PBP (UMC)*:',
      '━━━━━━━━━━━━━━━━━━━━',
      `• *Judul* : ${$('fJudul').value.trim() || '[Judul Praktikum]'}`,
      `• *Pertemuan* : ${$('fPertemuan').value} (${$('fPlatform').value})`,
      `• *Kelas* : *${$('fKelas').value.trim().toUpperCase() || 'TI24C'}*`,
      `• *Hari / Tgl* : ${$('fHari').value}, ${fmtDateId($('fTanggal').value)}`,
      `• *Jam* : ${$('fJam').value.trim()} WIB`,
      `• *Ruangan* : ${$('fRuangan').value.trim()}`,
      `• *Kehadiran* : ${$('fHadir').value || 0} / ${$('fTotalMhs').value || 0} mahasiswa`,
      `• *Status* : *${$('fStatus').value}*`,
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '*Deskripsi & Keterangan:*',
      $('fDeskripsi').value.trim() || '[Keterangan praktikum...]',
    ];
    const kend = $('fKendala').value.trim();
    if (kend) lines.push('', '*Kendala & Solusi di Lab:*', kend);
    const repo = $('fRepoUrl').value.trim();
    if (repo) lines.push('', '*Link GitHub:*', repo);
    if (state.photos.length) lines.push('', `*Foto Dokumentasi:* ${state.photos.length} file (tautan otomatis setelah unggah)`);
    if (state.docs.length) lines.push('', `*Dokumen PDF/ZIP:* ${state.docs.length} file (tautan otomatis setelah unggah)`);
    lines.push('', 'Hormat saya,', `*${asdos}* (NIM. ${nim})`, '_Asisten Dosen PBP — S1 Teknik Informatika UMC_');
    return lines.join('\n');
  }

  function openWaSheet({ title, status, isWarn = false, msg, waUrl, viewUrl = '' }) {
    $('waSheetTitle').textContent = title;
    const st = $('waSheetStatus');
    if (status) {
      st.textContent = status;
      st.className = 'status-pill' + (isWarn ? ' warn' : '');
      st.classList.remove('hidden');
    } else {
      st.classList.add('hidden');
    }
    $('waSheetMsg').textContent = msg;
    $('waSendNowBtn').href = waUrl;
    const vBtn = $('waViewA4Btn');
    if (viewUrl && viewUrl !== '#') {
      vBtn.href = viewUrl;
      vBtn.classList.remove('hidden');
    } else {
      vBtn.classList.add('hidden');
    }
    $('waSheet').classList.remove('hidden');
  }

  $('btnPreviewWa').addEventListener('click', () => {
    const msg = composeWaText();
    const num = (state.settings.dosen_wa || DEFAULT_WA).replace(/\D+/g, '');
    openWaSheet({
      title: '👁️ Pratinjau Pesan WA Pak Sugiyanto',
      msg,
      waUrl: `https://wa.me/${num}?text=${encodeURIComponent(msg)}`,
    });
  });

  $('waCopyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('waSheetMsg').textContent);
      toast('Pesan WA berhasil disalin!');
    } catch {
      toast('Gagal menyalin.', 'warn');
    }
  });

  // ==================== SUBMIT WITH REAL UPLOAD PROGRESS ====================
  function resetForm() {
    $('editId').value = '';
    $('fJudul').value = '';
    $('fDeskripsi').value = '';
    $('fKendala').value = '';
    $('fRepoUrl').value = '';
    $('fTanggal').value = new Date().toISOString().slice(0, 10);
    $('optionalDetails').open = false;
    state.photos = [];
    state.docs = [];
    renderSelectedFiles();
    $('existingFilesWrap').classList.add('hidden');
    $('existingFilesList').innerHTML = '';
    $('formTitle').textContent = 'Laporan Cepat Praktikum';
    $('formSub').textContent = '1 tap pilih kelas, isi materi & unggah foto/PDF/ZIP — langsung kirim ke WA Pak Sugiyanto.';
    $('btnSubmit').textContent = '🚀 Unggah & Kirim WA';
    $('btnCancelEdit').classList.add('hidden');
    updateSlotSummary();
  }

  $('btnCancelEdit').addEventListener('click', resetForm);

  function uploadWithProgress(url, formData) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.upload.addEventListener('progress', (e) => {
        if (!e.lengthComputable) return;
        const pct = Math.round((e.loaded / e.total) * 100);
        $('uploadProgFill').style.width = pct + '%';
        $('uploadProgPct').textContent = pct + '%';
      });
      xhr.onload = () => {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('Respons server tidak valid'));
        }
      };
      xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah'));
      xhr.send(formData);
    });
  }

  $('reportForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const judul = $('fJudul').value.trim();
    const desk = $('fDeskripsi').value.trim();
    const kelas = $('fKelas').value.trim();
    if (!judul || !desk || !kelas) {
      toast('Isi Judul dan Keterangan terlebih dahulu.', 'err');
      return;
    }

    if (state.isDemo) {
      const demoId = 'DEMO-' + Date.now().toString().slice(-6);
      const demoRec = {
        id: demoId,
        share_key: 'demo',
        judul,
        pertemuan: $('fPertemuan').value,
        tanggal: $('fTanggal').value,
        hari: $('fHari').value,
        kelas: kelas.toUpperCase(),
        jam: $('fJam').value.trim(),
        ruangan: $('fRuangan').value.trim(),
        platform: $('fPlatform').value,
        hadir: Number($('fHadir').value || 0),
        total_mhs: Number($('fTotalMhs').value || 0),
        status: $('fStatus').value,
        deskripsi: desk,
        kendala: $('fKendala').value.trim(),
        repo_url: $('fRepoUrl').value.trim(),
        photos: [],
        docs: [],
        wa_status: 'ready_manual',
        wa_log: 'Simulasi Mode Demo — tidak mengirim WhatsApp sungguhan',
        wa_message: `*LAPORAN PRAKTIKUM PBP (MODE DEMO)*\nKelas: ${kelas.toUpperCase()} (${$('fRuangan').value.trim()})\nPertemuan: ${$('fPertemuan').value}\nMateri: ${judul}\n\n${desk}`,
        wa_url: '',
        view_url: '',
        created_at: new Date().toISOString(),
      };
      state.reports.unshift(demoRec);
      $('badgeCount').textContent = state.reports.length;
      $('mobBadge').textContent = state.reports.length;
      $('archiveStatsText').textContent = `${state.reports.length} laporan contoh (Mode Demo)`;
      resetForm();
      renderHistory();
      toast('Mode Demo: Laporan simulasi ditambahkan secara lokal (tanpa ubah data produksi).');
      openWaSheet({
        title: '👁️ Simulasi Pratinjau WhatsApp (Mode Demo)',
        status: 'Mode Demo Sandbox — Tidak mengirim pesan ke WhatsApp asli.',
        msg: demoRec.wa_message,
        waUrl: '',
        viewUrl: '',
      });
      return;
    }

    const editId = $('editId').value.trim();
    const fd = new FormData();
    if (editId) fd.append('id', editId);
    fd.append('judul', judul);
    fd.append('pertemuan', $('fPertemuan').value);
    fd.append('tanggal', $('fTanggal').value);
    fd.append('hari', $('fHari').value);
    fd.append('kelas', kelas.toUpperCase());
    fd.append('jam', $('fJam').value.trim());
    fd.append('ruangan', $('fRuangan').value.trim());
    fd.append('platform', $('fPlatform').value);
    fd.append('hadir', $('fHadir').value || '0');
    fd.append('total_mhs', $('fTotalMhs').value || '0');
    fd.append('status', $('fStatus').value);
    fd.append('deskripsi', desk);
    fd.append('kendala', $('fKendala').value.trim());
    fd.append('repo_url', $('fRepoUrl').value.trim());
    fd.append('send_wa', '1');

    if (editId) {
      const rmIds = Array.from(document.querySelectorAll('.rm-old-file:checked')).map((el) => el.value);
      fd.append('remove_file_ids', JSON.stringify(rmIds));
    }
    state.photos.forEach((f) => fd.append('photos[]', f));
    state.docs.forEach((f) => fd.append('docs[]', f));

    const btn = $('btnSubmit');
    btn.disabled = true;
    $('uploadProgWrap').classList.remove('hidden');
    $('uploadProgFill').style.width = '15%';
    $('uploadProgPct').textContent = '15%';
    $('uploadProgLabel').textContent = state.photos.length + state.docs.length > 0 ? 'Mengunggah foto & dokumen...' : 'Menyimpan laporan...';

    try {
      const data = await uploadWithProgress(`${API}?action=${editId ? 'update' : 'create'}`, fd);
      if (!data.ok) {
        toast(data.error || 'Gagal menyimpan laporan.', 'err');
        return;
      }
      if (data.upload_warnings && data.upload_warnings.length) {
        data.upload_warnings.forEach((w) => toast(w, 'warn'));
      }
      const rep = data.report;
      const wa = data.wa || { wa_url: rep.wa_url, wa_message: rep.wa_message, wa_log: rep.wa_log, sent_auto: false };

      resetForm();
      await loadAll();

      if (editId) {
        toast('Laporan diperbarui!');
        switchTab('history');
      } else {
        openWaSheet({
          title: wa.sent_auto ? '✅ Terkirim Otomatis ke WA Pak Sugiyanto!' : '✅ Laporan Terunggah — Siap Kirim WA',
          status: wa.wa_log,
          isWarn: wa.wa_status === 'failed_auto',
          msg: wa.wa_message,
          waUrl: wa.wa_url,
          viewUrl: rep.view_url,
        });
        if (!wa.sent_auto && state.settings.auto_open_wa !== false && wa.wa_url) {
          window.open(wa.wa_url, '_blank', 'noopener');
        }
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      btn.disabled = false;
      setTimeout(() => {
        $('uploadProgWrap').classList.add('hidden');
        $('uploadProgFill').style.width = '0%';
      }, 400);
    }
  });

  // ==================== ARSIP / HISTORY ====================
  function getFiltered() {
    const q = $('searchBox').value.trim().toLowerCase();
    return state.reports.filter((r) => {
      if (state.filterKelas && r.kelas !== state.filterKelas) return false;
      if (q) {
        const h = `${r.judul} ${r.kelas} ${r.ruangan} ${r.pertemuan} ${r.deskripsi} ${r.kendala}`.toLowerCase();
        if (!h.includes(q)) return false;
      }
      return true;
    });
  }

  function renderHistory() {
    const list = $('historyList');
    const items = getFiltered();
    if (!items.length) {
      list.innerHTML = '<div class="empty">Belum ada laporan untuk filter ini.</div>';
      return;
    }
    list.innerHTML = '';
    items.forEach((r) => {
      const card = document.createElement('article');
      card.className = 'h-card';

      const photosHtml = (r.photos || []).length
        ? `<div class="h-photos">${r.photos.map((p) => `<img src="${esc(p.path)}" alt="${esc(p.original_name)}" data-src="${esc(p.path)}" data-cap="${esc(p.original_name)}">`).join('')}</div>`
        : '';

      const docsHtml = (r.docs || []).length
        ? `<div class="h-docs">${r.docs.map((d) => `<a class="h-doc-link" href="${esc(d.path)}" target="_blank" download>📎 ${esc(d.original_name)} (${esc(d.size_human || '')})</a>`).join('')}</div>`
        : '';

      card.innerHTML = `
        <div class="h-top">
          <div class="h-tags">
            <span class="tag cls">${esc(r.kelas)}</span>
            <span class="tag">${esc(r.pertemuan)}</span>
            <span class="tag ${r.status === 'Terlaksana' ? 'ok' : 'warn'}">${esc(r.status)}</span>
          </div>
          <span class="mono" style="font-size:11px;color:#64748B;">${esc(r.hari)}, ${esc(fmtDateId(r.tanggal))}</span>
        </div>
        <h3 class="h-title">${esc(r.judul)}</h3>
        <div class="h-meta">${esc(r.hari)} &bull; ${esc(r.jam)} WIB &bull; ${esc(r.ruangan)} &bull; Hadir ${r.hadir}/${r.total_mhs}</div>
        <p class="h-desc">${esc(r.deskripsi)}</p>
        ${photosHtml}
        ${docsHtml}
        <div class="h-actions">
          <button type="button" class="btn-wa-green act-wa">💬 WA</button>
          <a class="btn-soft" href="${esc(r.view_url)}">📄 A4</a>
          <button type="button" class="btn-soft act-edit">✏️ Edit</button>
          <button type="button" class="btn-soft act-del" style="color:#DC2626;">🗑️</button>
        </div>
      `;

      card.querySelectorAll('.h-photos img').forEach((im) => {
        im.addEventListener('click', () => {
          $('lbImg').src = im.dataset.src;
          $('lbImg').hidden = false;
          $('lbCap').textContent = im.dataset.cap;
          $('lightbox').classList.remove('hidden');
        });
      });

      card.querySelector('.act-wa').addEventListener('click', async () => {
        const res = await apiJson('resend_wa', { id: r.id });
        if (!res.ok) return toast(res.error || 'Gagal WA', 'err');
        await loadAll();
        openWaSheet({
          title: res.wa.sent_auto ? '✅ Terkirim Otomatis ke WA Pak Sugiyanto!' : '💬 Kirim ke WA Pak Sugiyanto',
          status: res.wa.wa_log,
          isWarn: res.wa.wa_status === 'failed_auto',
          msg: res.wa.wa_message,
          waUrl: res.wa.wa_url,
          viewUrl: r.view_url,
        });
        if (!res.wa.sent_auto && res.wa.wa_url) window.open(res.wa.wa_url, '_blank', 'noopener');
      });

      card.querySelector('.act-edit').addEventListener('click', () => {
        $('editId').value = r.id;
        $('fJudul').value = r.judul || '';
        $('fPertemuan').value = r.pertemuan || 'Pertemuan 9';
        $('fStatus').value = r.status || 'Terlaksana';
        $('fKelas').value = r.kelas || 'TI24C';
        $('fHari').value = r.hari || 'Senin';
        $('fTanggal').value = r.tanggal || new Date().toISOString().slice(0, 10);
        $('fJam').value = r.jam || '';
        $('fRuangan').value = r.ruangan || '';
        $('fPlatform').value = r.platform || 'Visual / Desktop';
        $('fHadir').value = r.hadir ?? 35;
        $('fTotalMhs').value = r.total_mhs ?? 38;
        $('fDeskripsi').value = r.deskripsi || '';
        $('fKendala').value = r.kendala || '';
        $('fRepoUrl').value = r.repo_url || '';

        const existing = [...(r.photos || []).map((x) => ({ ...x, t: 'Foto' })), ...(r.docs || []).map((x) => ({ ...x, t: 'Dok' }))];
        if (existing.length) {
          $('existingFilesWrap').classList.remove('hidden');
          $('existingFilesList').innerHTML = existing.map((f) => `
            <label class="f-chip" style="cursor:pointer;">
              <span><input type="checkbox" class="rm-old-file" value="${esc(f.id)}" style="margin-right:7px;">[${f.t}] ${esc(f.original_name)}</span>
              <small style="color:#DC2626;">Hapus</small>
            </label>
          `).join('');
        } else {
          $('existingFilesWrap').classList.add('hidden');
        }

        $('formTitle').textContent = 'Edit Laporan';
        $('formSub').textContent = `Mengubah ${r.id}`;
        $('btnSubmit').textContent = '💾 Simpan Perubahan';
        $('btnCancelEdit').classList.remove('hidden');
        renderClassRail();
        updateSlotSummary();
        switchTab('compose');
      });

      card.querySelector('.act-del').addEventListener('click', () => {
        state.deleteId = r.id;
        $('delText').innerHTML = `Hapus <strong>${esc(r.judul)}</strong> (${esc(r.kelas)}) beserta seluruh foto &amp; dokumennya?`;
        $('delSheet').classList.remove('hidden');
      });

      list.appendChild(card);
    });
  }

  $('searchBox').addEventListener('input', renderHistory);
  document.querySelectorAll('.fpill').forEach((b) => {
    b.addEventListener('click', () => {
      state.filterKelas = b.dataset.kls;
      document.querySelectorAll('.fpill').forEach((x) => x.classList.toggle('active', x === b));
      renderHistory();
    });
  });

  $('btnConfirmDel').addEventListener('click', async () => {
    if (!state.deleteId) return;
    if (state.isDemo) {
      state.reports = state.reports.filter((r) => r.id !== state.deleteId);
      $('delSheet').classList.add('hidden');
      state.deleteId = null;
      $('badgeCount').textContent = state.reports.length;
      $('mobBadge').textContent = state.reports.length;
      renderHistory();
      toast('Mode Demo: Laporan simulasi dihapus secara lokal.');
      return;
    }
    const res = await apiJson('delete', { id: state.deleteId });
    $('delSheet').classList.add('hidden');
    state.deleteId = null;
    if (!res.ok) return toast(res.error || 'Gagal hapus', 'err');
    toast('Laporan dihapus.');
    await loadAll();
  });

  // CSV & PRINT A4
  $('btnCsv').addEventListener('click', () => {
    const items = getFiltered();
    if (!items.length) return toast('Belum ada data.', 'warn');
    const hdr = ['No', 'Kode', 'Pertemuan', 'Kelas', 'Hari', 'Tanggal', 'Jam', 'Ruangan', 'Hadir', 'Total', 'Status', 'Judul', 'Deskripsi', 'Tautan A4'];
    const c = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((r, i) => [i + 1, r.id, r.pertemuan, r.kelas, r.hari, `="${r.tanggal}"`, r.jam, r.ruangan, r.hadir, r.total_mhs, r.status, r.judul, r.deskripsi, r.view_url].map(c).join(','));
    const blob = new Blob(['\uFEFF' + hdr.map(c).join(',') + '\r\n' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_Laporan_PBP_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
    a.click();
    toast('CSV berhasil diunduh!');
  });

  $('btnPrintAll').addEventListener('click', () => {
    const items = getFiltered();
    const s = state.settings;
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    $('printArea').innerHTML = `
      <div class="p-kop">
        <img src="logo-umc.png" alt="UMC">
        <div style="flex:1;text-align:center;">
          <div style="font-size:13pt;font-weight:800;color:#991B1B;">UNIVERSITAS MUHAMMADIYAH CIREBON</div>
          <div style="font-size:10pt;font-weight:700;">FAKULTAS TEKNIK — S1 TEKNIK INFORMATIKA</div>
          <div style="font-size:8.5pt;color:#475569;">Rekap Laporan Praktikum Pemrograman Berbasis Platform (PBP)</div>
        </div>
      </div>
      <table class="p-table">
        <thead><tr><th>No</th><th>Tanggal &amp; Jam</th><th>Kelas / Ruang</th><th>Materi &amp; Keterangan</th><th>Hadir</th><th>Status</th></tr></thead>
        <tbody>
          ${items.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.hari)}, ${esc(fmtDateId(r.tanggal))}<br>${esc(r.jam)}</td><td><strong>${esc(r.kelas)}</strong><br>${esc(r.ruangan)}</td><td><strong>${esc(r.pertemuan)}</strong> — ${esc(r.judul)}<br><small>${esc(r.deskripsi)}</small></td><td>${r.hadir}/${r.total_mhs}</td><td>${esc(r.status)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="p-sig">
        <div>Mengetahui,<br><strong>Dosen Pengampu</strong><div style="height:50px;"></div><strong><u>${esc(s.dosen_nama || 'Dr. Sugiyanto, M.Kom.')}</u></strong><br>NIDN. ${esc(s.dosen_nidn || '0404067905')}</div>
        <div>Cirebon, ${today}<br><strong>Asisten Dosen</strong><div style="height:50px;"></div><strong><u>${esc(s.asdos_nama || 'Adin Nugraha')}</u></strong><br>NIM. ${esc(s.asdos_nim || '230511143')}</div>
      </div>
    `;
    window.print();
  });

  // ==================== JADWAL TAB ====================
  function renderSchedule() {
    const wrap = $('scheduleList');
    wrap.innerHTML = '';
    state.presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sc-item' + (p.warn ? ' warn' : '');
      btn.innerHTML = `
        <div class="sc-top"><strong>${esc(p.kelas)}</strong><span class="tag ${p.warn ? 'warn' : 'ok'}">${p.warn ? 'Konfirmasi Jam' : 'Normal'}</span></div>
        <div class="sc-info">📅 ${esc(p.hari)} &bull; <span class="mono">${esc(p.jam)}</span></div>
        <div class="sc-info">🏫 ${esc(p.ruangan)}</div>
        <div class="sc-cta">Tap untuk buat laporan &rarr;</div>
      `;
      btn.addEventListener('click', () => {
        resetForm();
        selectClassPreset(p);
        switchTab('compose');
        toast(`Kelas ${p.kelas} (${p.ruangan}) dipilih!`);
      });
      wrap.appendChild(btn);
    });

    $('otherCoursesList').innerHTML = state.otherCourses.map((c) => `
      <div class="other-row"><strong>${esc(c.mk)}</strong> (${esc(c.kelas)})<br><small style="color:#64748B;">${esc(c.hari)} • ${esc(c.jam)} • ${esc(c.ruangan)}</small></div>
    `).join('');
  }

  // ==================== SETTINGS SHEET ====================
  function syncSettingsUI() {
    const s = state.settings;
    $('sDosenWa').value = s.dosen_wa || DEFAULT_WA;
    $('sWaMode').value = s.wa_mode || 'hybrid';
    $('sAutoOpen').value = s.auto_open_wa === false ? '0' : '1';
    $('sWebhookUrl').value = s.custom_webhook_url || '';
    $('sDosenNama').value = s.dosen_nama || 'Dr. Sugiyanto, M.Kom.';
    $('sDosenNidn').value = s.dosen_nidn || '0404067905';
    $('sAsdosNama').value = s.asdos_nama || 'Adin Nugraha';
    $('sAsdosNim').value = s.asdos_nim || '230511143';
    $('sFonnteToken').value = '';
    $('sFonnteHint').textContent = s.has_fonnte_token
      ? `Token tersimpan (${s.fonnte_token_masked}) — Auto-background aktif.`
      : 'Kosongkan jika memakai Auto-Buka WhatsApp gratis.';
  }

  $('btnOpenSettings').addEventListener('click', () => {
    syncSettingsUI();
    $('settingsSheet').classList.remove('hidden');
  });

  $('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.isDemo) {
      $('settingsSheet').classList.add('hidden');
      toast('Mode Demo: Pengaturan WA dikunci (read-only). Masuk dengan PIN untuk mengubah.', 'warn');
      return;
    }
    const res = await apiJson('save_settings', {
      dosen_wa: $('sDosenWa').value.trim(),
      wa_mode: $('sWaMode').value,
      auto_open_wa: $('sAutoOpen').value === '1',
      fonnte_token: $('sFonnteToken').value.trim(),
      custom_webhook_url: $('sWebhookUrl').value.trim(),
      dosen_nama: $('sDosenNama').value.trim(),
      dosen_nidn: $('sDosenNidn').value.trim(),
      asdos_nama: $('sAsdosNama').value.trim(),
      asdos_nim: $('sAsdosNim').value.trim(),
    });
    if (!res.ok) return toast(res.error || 'Gagal simpan', 'err');
    $('settingsSheet').classList.add('hidden');
    toast('Pengaturan WA Pak Sugiyanto tersimpan!');
    await loadAll();
  });

  $('btnTestWa').addEventListener('click', async () => {
    if (state.isDemo) {
      $('settingsSheet').classList.add('hidden');
      toast('Mode Demo: Uji kirim WA dinonaktifkan agar tidak mengirim pesan sungguhan.', 'warn');
      return;
    }
    const res = await apiJson('test_wa', {});
    if (!res.ok) return toast('Gagal uji WA', 'err');
    $('settingsSheet').classList.add('hidden');
    openWaSheet({
      title: res.wa.sent_auto ? '✅ Tes WA Terkirim Otomatis!' : '📱 Uji Kirim WA ke Pak Sugiyanto',
      status: res.wa.wa_log,
      msg: res.wa.wa_message,
      waUrl: res.wa.wa_url,
    });
    if (!res.wa.sent_auto && res.wa.wa_url) window.open(res.wa.wa_url, '_blank', 'noopener');
  });

  // AUTH GATE HANDLERS
  $('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = $('authPinInput').value.trim();
    if (!pin) return;
    const btn = $('btnAuthSubmit');
    btn.disabled = true;
    $('authError').classList.add('hidden');
    const res = await apiJson('login', { pin });
    btn.disabled = false;
    if (!res.ok) {
      $('authError').textContent = res.error || 'PIN tidak valid.';
      $('authError').classList.remove('hidden');
      return;
    }
    $('authPinInput').value = '';
    state.isDemo = false;
    state.authenticated = true;
    const url = new URL(window.location.href);
    url.searchParams.delete('demo');
    window.history.replaceState({}, '', url.toString());
    toast('Berhasil masuk Mode Produksi Asisten Dosen.');
    await loadAll();
  });

  $('btnEnterDemo').addEventListener('click', async () => {
    state.isDemo = true;
    const url = new URL(window.location.href);
    url.searchParams.set('demo', '1');
    window.history.replaceState({}, '', url.toString());
    await loadAll();
    toast('Mode Demo Portofolio aktif (data contoh aman).');
  });

  $('btnSwitchToAuth').addEventListener('click', () => {
    showAuthGate();
  });

  $('btnAuthAction').addEventListener('click', async () => {
    await apiJson('logout', {});
    state.authenticated = false;
    state.reports = [];
    toast('Anda telah keluar dari Mode Produksi.');
    showAuthGate();
  });

  // CLOSE SHEETS
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
    $(b.dataset.close).classList.add('hidden');
    if (b.dataset.close === 'lightbox') {
      $('lbImg').hidden = true;
      $('lbImg').removeAttribute('src');
    }
  }));
  document.querySelectorAll('.sheet-backdrop').forEach((bg) => bg.addEventListener('click', (e) => {
    if (e.target === bg) {
      bg.classList.add('hidden');
      if (bg.id === 'lightbox') {
        $('lbImg').hidden = true;
        $('lbImg').removeAttribute('src');
      }
    }
  }));

  // INIT
  $('fTanggal').value = new Date().toISOString().slice(0, 10);
  loadAll();
})();
