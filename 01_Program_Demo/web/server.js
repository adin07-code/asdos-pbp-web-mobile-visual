/**
 * Mini SIA Akademik UMC — Multi-Role REST API & Static Web Server (Node.js Zero-Dependency)
 * Mendukung:
 * - Login & Register Mandiri (Mahasiswa / Dosen) + Manajemen Akun dari Portal Asdos (Operator)
 * - 3 Portal Terpisah: Mahasiswa, Dosen, Asdos (Operator)
 * - Alur Dual-Verification KRS & Tiket Komplain/Perbaikan (ACC Asdos + ACC Dosen)
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, '..', 'shared_data', 'sia_data.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const DEFAULT_USERS = [
  { id: 1, username: '230511007', password: 'mhs123', role: 'mahasiswa', nama: 'Adin Nugraha', prodi: 'S1 Teknik Informatika', semester: 7, dibuat_oleh: 'Sistem (Demo)' },
  { id: 2, username: 'dosen.pbp', password: 'dosen123', role: 'dosen', nama: 'Dosen Pengampu PBP, M.Kom.', prodi: 'Teknik Informatika UMC', semester: 0, dibuat_oleh: 'Sistem (Demo)' },
  { id: 3, username: 'asdos.adin', password: 'asdos123', role: 'asdos', nama: 'Adin Nugraha (Asdos)', prodi: 'Operator Praktikum PBP', semester: 7, dibuat_oleh: 'Sistem (Demo)' },
];

function roleLabel(role) {
  if (role === 'dosen') return 'Dosen Wali & Pengampu';
  if (role === 'asdos') return 'Asisten Dosen / Operator';
  return 'Mahasiswa UMC';
}

function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    nama: u.nama,
    prodi: u.prodi || 'S1 Teknik Informatika',
    semester: u.semester || 7,
    dibuat_oleh: u.dibuat_oleh || 'Mandiri',
    label: roleLabel(u.role),
  };
}

function gradeFromScore(score) {
  const s = Number(score) || 0;
  if (s >= 85) return { huruf: 'A', bobot: 4.0 };
  if (s >= 80) return { huruf: 'A-', bobot: 3.7 };
  if (s >= 75) return { huruf: 'B+', bobot: 3.3 };
  if (s >= 70) return { huruf: 'B', bobot: 3.0 };
  if (s >= 65) return { huruf: 'C+', bobot: 2.7 };
  if (s >= 60) return { huruf: 'C', bobot: 2.3 };
  if (s >= 50) return { huruf: 'D', bobot: 1.0 };
  return { huruf: 'E', bobot: 0.0 };
}

function computeKrsStatus(mk) {
  if (mk.status_krs === 'Ditolak') return { status_krs: 'Ditolak', disetujui_oleh: mk.disetujui_oleh || 'Ditolak' };
  const va = Boolean(mk.verifikasi_asdos);
  const ad = Boolean(mk.acc_dosen);
  if (va && ad) return { status_krs: 'Disetujui', disetujui_oleh: 'Asdos ✓ • Dosen Wali ✓' };
  if (va && !ad) return { status_krs: 'Diverifikasi Asdos', disetujui_oleh: 'Asdos ✓ • Menunggu ACC Dosen' };
  if (!va && ad) return { status_krs: 'Disetujui', disetujui_oleh: 'Dosen Wali ✓ (Direct ACC)' };
  return { status_krs: 'Menunggu Verifikasi', disetujui_oleh: 'Belum diverifikasi Asdos & Dosen' };
}

function computeTicketStatus(t) {
  if (t.status === 'Ditolak') return 'Ditolak';
  const a = Boolean(t.acc_asdos);
  const d = Boolean(t.acc_dosen);
  if (a && d) return 'Selesai (ACC Asdos ✓ & Dosen ✓)';
  if (a && !d) return 'Diverifikasi Asdos (Menunggu ACC Dosen)';
  if (!a && d) return 'ACC Dosen (Menunggu Verifikasi Asdos)';
  return 'Menunggu Verifikasi Asdos & Dosen';
}

function readSia() {
  try {
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    d.users = Array.isArray(d.users) && d.users.length ? d.users : [...DEFAULT_USERS];
    d.komplain = d.komplain || [];
    return d;
  } catch {
    return { users: [...DEFAULT_USERS], mahasiswa: {}, mata_kuliah: [], komplain: [], pengumuman: [] };
  }
}

function writeSia(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function computeSummary(data) {
  const list = data.mata_kuliah || [];
  const komplain = data.komplain || [];
  const users = data.users || [];
  const totalSks = list.reduce((sum, mk) => sum + (Number(mk.sks) || 0), 0);
  const totalBobot = list.reduce((sum, mk) => sum + (Number(mk.sks) || 0) * (Number(mk.bobot) || 0), 0);
  const ipk = totalSks > 0 ? +(totalBobot / totalSks).toFixed(2) : 0.0;
  const disetujui = list.filter((mk) => mk.status_krs === 'Disetujui').length;
  const pendingKomplain = komplain.filter((k) => !(k.acc_asdos && k.acc_dosen) && k.status !== 'Ditolak').length;
  return {
    total_mk: list.length,
    total_sks: totalSks,
    disetujui,
    ipk,
    total_komplain: komplain.length,
    pending_komplain: pendingKomplain,
    total_users: users.length,
  };
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload terlalu besar'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJSON(res, 200, { status: 'ok', service: 'Mini SIA UMC Multi-Role API (Node.js)', timestamp: new Date().toISOString() });
  }

  // ==================== AUTH: LOGIN & REGISTER ====================
  if (pathname === '/api/login' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const data = readSia();
      const u = String(body.username || '').trim().toLowerCase();
      const p = String(body.password || '');
      const user = data.users.find((a) => a.username.toLowerCase() === u && a.password === p);
      if (!user) return sendJSON(res, 401, { error: 'Username/NIM atau password salah.' });
      return sendJSON(res, 200, { message: `Login berhasil sebagai ${roleLabel(user.role)}`, user: publicUser(user) });
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  if ((pathname === '/api/register' || pathname === '/api/users') && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '').trim();
      const nama = String(body.nama || '').trim();
      if (!username || !password || !nama) {
        return sendJSON(res, 400, { error: 'NIM/Username, Nama Lengkap, dan Password wajib diisi.' });
      }
      if (password.length < 4) {
        return sendJSON(res, 400, { error: 'Password minimal 4 karakter.' });
      }
      const data = readSia();
      if (data.users.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
        return sendJSON(res, 409, { error: `Username/NIM "${username}" sudah terdaftar.` });
      }
      const allowedRoles = pathname === '/api/users' ? ['mahasiswa', 'dosen', 'asdos'] : ['mahasiswa', 'dosen'];
      const role = allowedRoles.includes(body.role) ? body.role : 'mahasiswa';
      const nextId = data.users.length ? Math.max(...data.users.map((x) => x.id)) + 1 : 1;
      const newUser = {
        id: nextId,
        username,
        password,
        role,
        nama,
        prodi: String(body.prodi || 'S1 Teknik Informatika').trim(),
        semester: Number(body.semester || (role === 'mahasiswa' ? 7 : 0)),
        dibuat_oleh: pathname === '/api/users' ? (body.dibuat_oleh || 'Portal Asdos (Operator)') : 'Daftar Mandiri',
      };
      data.users.push(newUser);
      writeSia(data);

      // Sinkron balik ke AsdosHub jika akun baru ber-role mahasiswa
      try {
        const asdosPath = path.join(__dirname, '..', '..', '06_Aplikasi_Asisten_Dosen', 'shared_data', 'asdos_db.json');
        if (role === 'mahasiswa' && fs.existsSync(asdosPath)) {
          const adb = JSON.parse(fs.readFileSync(asdosPath, 'utf-8'));
          const students = adb.students || [];
          if (!students.some((st) => String(st.nim || '').toLowerCase() === username.toLowerCase())) {
            const nextSid = students.length ? Math.max(...students.map((x) => x.id)) + 1 : 1;
            students.push({
              id: nextSid,
              nim: username,
              nama,
              kelas: 'Kelas A',
              github: '',
              password_sia: password,
              presensi: { '1': 'H' },
              nilai: { web: 80, mobile: 80, visual: 80, proyek: 80 },
              catatan: `Terdaftar otomatis dari SIA (${newUser.dibuat_oleh}).`,
            });
            adb.students = students;
            fs.writeFileSync(asdosPath, JSON.stringify(adb, null, 2), 'utf-8');
          }
        }
      } catch {}

      return sendJSON(res, 201, { message: `Akun ${username} berhasil didaftarkan & tersinkron ke AsdosHub!`, user: publicUser(newUser) });
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  if (pathname === '/api/users' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, { data: data.users.map(publicUser) });
  }

  const userMatch = pathname.match(/^\/api\/users\/(\d+)$/);
  if (userMatch && req.method === 'DELETE') {
    const id = parseInt(userMatch[1], 10);
    if ([1, 2, 3].includes(id)) {
      return sendJSON(res, 400, { error: 'Akun demo utama (ID 1–3) tidak dapat dihapus.' });
    }
    const data = readSia();
    const idx = data.users.findIndex((u) => u.id === id);
    if (idx === -1) return sendJSON(res, 404, { error: 'Akun tidak ditemukan.' });
    const removed = data.users.splice(idx, 1)[0];
    writeSia(data);
    return sendJSON(res, 200, { message: `Akun ${removed.username} dihapus.`, user: publicUser(removed) });
  }

  // ==================== SIA DATA ====================
  if (pathname === '/api/sia' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, {
      mahasiswa: data.mahasiswa,
      mata_kuliah: data.mata_kuliah,
      komplain: data.komplain,
      pengumuman: data.pengumuman,
      users: data.users.map(publicUser),
      ringkasan: computeSummary(data),
    });
  }

  // ==================== KRS / KHS ====================
  if (pathname === '/api/krs' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, { ringkasan: computeSummary(data), data: data.mata_kuliah || [] });
  }

  if (pathname === '/api/krs' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.kode || !body.nama) return sendJSON(res, 400, { error: 'Kode & nama MK wajib diisi.' });
      const data = readSia();
      const list = data.mata_kuliah || [];
      const nextId = list.length ? Math.max(...list.map((m) => m.id)) + 1 : 1;
      const nilaiAngka = Math.max(0, Math.min(100, Number(body.nilai_angka ?? 85)));
      const g = gradeFromScore(nilaiAngka);

      const newMk = {
        id: nextId,
        kode: String(body.kode).trim().toUpperCase(),
        nama: String(body.nama).trim(),
        sks: Math.max(1, Math.min(6, Number(body.sks || 3))),
        semester: Number(body.semester || 7),
        dosen: String(body.dosen || 'Dosen Pengampu UMC').trim(),
        jadwal: String(body.jadwal || 'Sabtu, 09:00 - 11:30 • Lab TI').trim(),
        verifikasi_asdos: Boolean(body.verifikasi_asdos || false),
        acc_dosen: Boolean(body.acc_dosen || false),
        nilai_angka: nilaiAngka,
        nilai_huruf: g.huruf,
        bobot: g.bobot,
      };
      Object.assign(newMk, computeKrsStatus(newMk));
      list.push(newMk);
      data.mata_kuliah = list;
      writeSia(data);
      return sendJSON(res, 201, { message: 'MK ditambahkan ke KRS', data: newMk, ringkasan: computeSummary(data) });
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  const krsMatch = pathname.match(/^\/api\/krs\/(\d+)$/);
  if (krsMatch) {
    const id = parseInt(krsMatch[1], 10);
    const data = readSia();
    const list = data.mata_kuliah || [];
    const idx = list.findIndex((m) => m.id === id);
    if (idx === -1) return sendJSON(res, 404, { error: 'MK tidak ditemukan.' });

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = await parseBody(req);
      const cur = { ...list[idx] };
      if (body.kode !== undefined) cur.kode = String(body.kode).trim().toUpperCase();
      if (body.nama !== undefined) cur.nama = String(body.nama).trim();
      if (body.sks !== undefined) cur.sks = Math.max(1, Math.min(6, Number(body.sks)));
      if (body.dosen !== undefined) cur.dosen = String(body.dosen).trim();
      if (body.jadwal !== undefined) cur.jadwal = String(body.jadwal).trim();
      if (body.nilai_angka !== undefined) {
        cur.nilai_angka = Math.max(0, Math.min(100, Number(body.nilai_angka)));
        const g = gradeFromScore(cur.nilai_angka);
        cur.nilai_huruf = g.huruf;
        cur.bobot = g.bobot;
      }
      if (body.verifikasi_asdos !== undefined) cur.verifikasi_asdos = Boolean(body.verifikasi_asdos);
      if (body.acc_dosen !== undefined) cur.acc_dosen = Boolean(body.acc_dosen);
      if (body.status_krs === 'Ditolak') {
        cur.status_krs = 'Ditolak';
        cur.verifikasi_asdos = false;
        cur.acc_dosen = false;
        cur.disetujui_oleh = body.disetujui_oleh || 'Ditolak';
      } else if (body.status_krs === 'Disetujui' && body.verifikasi_asdos === undefined && body.acc_dosen === undefined) {
        cur.verifikasi_asdos = true;
        cur.acc_dosen = true;
        cur.status_krs = 'Disetujui';
        cur.disetujui_oleh = body.disetujui_oleh || 'Asdos ✓ • Dosen Wali ✓';
      } else {
        cur.status_krs = '';
        Object.assign(cur, computeKrsStatus(cur));
      }
      list[idx] = cur;
      data.mata_kuliah = list;
      writeSia(data);
      return sendJSON(res, 200, { message: 'Data KRS/KHS diperbarui', data: cur, ringkasan: computeSummary(data) });
    }

    if (req.method === 'DELETE') {
      const removed = list.splice(idx, 1)[0];
      data.mata_kuliah = list;
      writeSia(data);
      return sendJSON(res, 200, { message: 'MK dihapus', data: removed, ringkasan: computeSummary(data) });
    }
  }

  // ==================== TIKET KOMPLAIN ====================
  if (pathname === '/api/komplain' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, { data: data.komplain || [] });
  }

  if (pathname === '/api/komplain' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.deskripsi) return sendJSON(res, 400, { error: 'Deskripsi komplain wajib diisi.' });
      const data = readSia();
      const list = data.komplain || [];
      const nextId = list.length ? Math.max(...list.map((k) => k.id)) + 1 : 1;
      const ticket = {
        id: nextId,
        tanggal: new Date().toISOString().slice(0, 10),
        pengaju: String(body.pengaju || 'Mahasiswa').trim(),
        kode_mk: String(body.kode_mk || 'UMUM').trim().toUpperCase(),
        kategori: String(body.kategori || 'Perbaikan Nilai / KRS').trim(),
        deskripsi: String(body.deskripsi).trim(),
        acc_asdos: Boolean(body.acc_asdos || false),
        catatan_asdos: String(body.catatan_asdos || '').trim(),
        acc_dosen: Boolean(body.acc_dosen || false),
        catatan_dosen: String(body.catatan_dosen || '').trim(),
        status: '',
      };
      ticket.status = computeTicketStatus(ticket);
      list.unshift(ticket);
      data.komplain = list;
      writeSia(data);
      return sendJSON(res, 201, { message: 'Tiket komplain diajukan', data: ticket });
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  const kompMatch = pathname.match(/^\/api\/komplain\/(\d+)$/);
  if (kompMatch) {
    const id = parseInt(kompMatch[1], 10);
    const data = readSia();
    const list = data.komplain || [];
    const idx = list.findIndex((k) => k.id === id);
    if (idx === -1) return sendJSON(res, 404, { error: 'Tiket tidak ditemukan.' });

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = await parseBody(req);
      const cur = { ...list[idx] };
      if (body.acc_asdos !== undefined) cur.acc_asdos = Boolean(body.acc_asdos);
      if (body.catatan_asdos !== undefined) cur.catatan_asdos = String(body.catatan_asdos).trim();
      if (body.acc_dosen !== undefined) cur.acc_dosen = Boolean(body.acc_dosen);
      if (body.catatan_dosen !== undefined) cur.catatan_dosen = String(body.catatan_dosen).trim();
      if (body.status === 'Ditolak') {
        cur.status = 'Ditolak';
      } else {
        cur.status = '';
        cur.status = computeTicketStatus(cur);
      }
      list[idx] = cur;
      data.komplain = list;
      writeSia(data);
      return sendJSON(res, 200, { message: 'Tiket komplain diperbarui', data: cur });
    }

    if (req.method === 'DELETE') {
      const removed = list.splice(idx, 1)[0];
      data.komplain = list;
      writeSia(data);
      return sendJSON(res, 200, { message: 'Tiket dihapus', data: removed });
    }
  }

  // ==================== STATIC FILE SERVER ====================
  let safePath = pathname === '/' ? '/index.html' : pathname;
  safePath = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 - Halaman tidak ditemukan');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Mini SIA UMC Multi-Role Server aktif di http://localhost:${PORT}`);
});
