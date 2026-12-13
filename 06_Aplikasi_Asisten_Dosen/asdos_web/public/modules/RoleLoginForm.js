/**
 * RoleLoginForm.js
 * Halaman Login Standar SIA:
 * - Mahasiswa: NIM prefix 24/25/26 + Password Tanggal Lahir (DDMMYYYY)
 * - Dosen: NIP (hanya angka) + Password Tanggal Lahir (DDMMYYYY)
 * - Asdos / Operator: Username + Password Tanggal Lahir (DDMMYYYY)
 * Dilengkapi Show/Hide Password, validasi inline real-time, & pesan error spesifik.
 */

export function renderRoleLoginForm(selectedRole = 'asdos') {
  const roleMeta = {
    asdos: {
      idLabel: 'Username Asdos / Operator',
      idPlaceholder: 'Contoh: asdos.adin atau admin.master',
      idHint: 'Gunakan username akun Asdos / Admin Master terdaftar.',
      numericOnly: false,
    },
    dosen: {
      idLabel: 'NIP Dosen (Hanya Angka)',
      idPlaceholder: 'Contoh: 198405122015041001',
      idHint: 'Masukkan 18 digit NIP Dosen Pengampu (khusus angka).',
      numericOnly: true,
    },
    mahasiswa: {
      idLabel: 'NIM Mahasiswa (Prefix 24 / 25 / 26)',
      idPlaceholder: 'Contoh: 2405111001 / 2505111001 / 2605111001',
      idHint: 'Prefix NIM: 24... (Angkatan 2024), 25... (2025), 26... (2026).',
      numericOnly: true,
    },
  };
  const cfg = roleMeta[selectedRole] || roleMeta.asdos;

  return `
    <div class="login-shell">
      <div class="login-card">
        <div class="login-brand">
          <img src="logo-umc.png" alt="Logo UMC" class="login-logo-img" />
          <div>
            <h1>AsdosHub PBP</h1>
            <p>Portal Asisten Dosen &amp; Analitik Akademik — UMC</p>
          </div>
        </div>

        <div class="role-seg" role="tablist" aria-label="Pilih Peran Login">
          <button type="button" class="role-seg-btn ${selectedRole === 'asdos' ? 'active' : ''}" data-login-role="asdos">Asdos / Operator</button>
          <button type="button" class="role-seg-btn ${selectedRole === 'dosen' ? 'active' : ''}" data-login-role="dosen">Dosen (NIP)</button>
          <button type="button" class="role-seg-btn ${selectedRole === 'mahasiswa' ? 'active' : ''}" data-login-role="mahasiswa">Mahasiswa (NIM)</button>
        </div>

        <form id="asdosLoginForm" novalidate>
          <div class="fg">
            <label for="loginIdInput">${cfg.idLabel}</label>
            <input
              type="text"
              id="loginIdInput"
              class="input-mono"
              inputmode="${cfg.numericOnly ? 'numeric' : 'text'}"
              placeholder="${cfg.idPlaceholder}"
              autocomplete="username"
              required
            />
            <small class="field-hint" id="loginIdHint">${cfg.idHint}</small>
            <small class="field-error hidden" id="loginIdError"></small>
          </div>

          <div class="fg">
            <label for="loginPwInput">Password Akun SIA (Tanggal Lahir)</label>
            <div class="pw-wrap">
              <input
                type="password"
                id="loginPwInput"
                class="input-mono"
                placeholder="DDMMYYYY (contoh: 17082004)"
                autocomplete="current-password"
                required
              />
              <button type="button" id="btnToggleLoginPw" class="pw-eye-btn" aria-label="Tampilkan atau sembunyikan password">
                Tampilkan
              </button>
            </div>
            <small class="field-hint">Standar SIA: <strong>Tanggal Lahir</strong> format <code>DDMMYYYY</code> (misal 17 Agustus 2004 &rarr; <code>17082004</code>).</small>
            <small class="field-error hidden" id="loginPwError"></small>
          </div>

          <div id="loginServerError" class="alert-inline alert-danger hidden" style="margin-bottom:12px;"></div>

          <button type="submit" class="btn btn-primary full" id="btnLoginSubmit" style="padding:11px 16px;">
            Masuk ke Portal AsdosHub
          </button>
        </form>

        <div class="login-footer-links">
          <a href="../" class="link-subtle">&larr; Kembali ke Portal SIA Utama</a>
          <span class="muted-sm">3 Angkatan &bull; 15 Kelas &bull; Skala A–E</span>
        </div>
      </div>
    </div>
  `;
}

export function bindRoleLoginEvents(root, getRole, setRole, onSubmitLogin) {
  root.querySelectorAll('[data-login-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setRole(btn.dataset.loginRole);
    });
  });

  const idInp = root.querySelector('#loginIdInput');
  const pwInp = root.querySelector('#loginPwInput');
  const idErr = root.querySelector('#loginIdError');
  const pwErr = root.querySelector('#loginPwError');
  const idHint = root.querySelector('#loginIdHint');
  const srvErr = root.querySelector('#loginServerError');
  const eyeBtn = root.querySelector('#btnToggleLoginPw');
  const form = root.querySelector('#asdosLoginForm');

  if (eyeBtn && pwInp) {
    eyeBtn.addEventListener('click', () => {
      const show = pwInp.type === 'password';
      pwInp.type = show ? 'text' : 'password';
      eyeBtn.textContent = show ? 'Sembunyikan' : 'Tampilkan';
    });
  }

  function validateId() {
    const role = getRole();
    const val = (idInp.value || '').trim();
    idErr.classList.add('hidden');
    idInp.classList.remove('is-invalid');

    if (!val) return false;
    if (role === 'mahasiswa') {
      if (!/^\d+$/.test(val)) {
        idErr.textContent = 'NIM Mahasiswa hanya boleh berisi angka.';
        idErr.classList.remove('hidden');
        idInp.classList.add('is-invalid');
        return false;
      }
      if (!/^(24|25|26)/.test(val)) {
        idErr.textContent = 'NIM harus diawali prefix angkatan 24 (2024), 25 (2025), atau 26 (2026).';
        idErr.classList.remove('hidden');
        idInp.classList.add('is-invalid');
        return false;
      }
      const ang = val.startsWith('24') ? '2024' : val.startsWith('25') ? '2025' : '2026';
      idHint.innerHTML = `Terdeteksi otomatis: <strong style="color:#059669;">Mahasiswa Angkatan ${ang}</strong>`;
    } else if (role === 'dosen') {
      if (!/^\d+$/.test(val)) {
        idErr.textContent = 'NIP Dosen hanya boleh berisi angka.';
        idErr.classList.remove('hidden');
        idInp.classList.add('is-invalid');
        return false;
      }
      if (val.length < 8) {
        idErr.textContent = 'NIP Dosen minimal 8 digit angka.';
        idErr.classList.remove('hidden');
        idInp.classList.add('is-invalid');
        return false;
      }
    }
    return true;
  }

  function validatePw() {
    const val = (pwInp.value || '').trim();
    pwErr.classList.add('hidden');
    pwInp.classList.remove('is-invalid');
    if (!val) return false;
    if (val.length < 4) {
      pwErr.textContent = 'Password minimal 4 karakter (standar Tanggal Lahir DDMMYYYY, 8 digit).';
      pwErr.classList.remove('hidden');
      pwInp.classList.add('is-invalid');
      return false;
    }
    return true;
  }

  if (idInp) idInp.addEventListener('input', validateId);
  if (pwInp) pwInp.addEventListener('input', validatePw);

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      srvErr.classList.add('hidden');
      const okId = validateId();
      const okPw = validatePw();
      if (!idInp.value.trim()) {
        idErr.textContent = 'Identitas akun wajib diisi.';
        idErr.classList.remove('hidden');
        idInp.classList.add('is-invalid');
        return;
      }
      if (!pwInp.value.trim()) {
        pwErr.textContent = 'Password (Tanggal Lahir DDMMYYYY) wajib diisi.';
        pwErr.classList.remove('hidden');
        pwInp.classList.add('is-invalid');
        return;
      }
      if (!okId || !okPw) return;

      const btn = root.querySelector('#btnLoginSubmit');
      btn.disabled = true;
      btn.textContent = 'Memverifikasi...';
      const errMsg = await onSubmitLogin({
        role: getRole(),
        username: idInp.value.trim(),
        password: pwInp.value.trim(),
      });
      if (errMsg) {
        srvErr.textContent = errMsg;
        srvErr.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Masuk ke Portal AsdosHub';
      }
    });
  }
}
