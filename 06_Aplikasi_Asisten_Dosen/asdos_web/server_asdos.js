/**
 * AsdosHub PBP v2 — Server Lokal Node.js (Zero-Dependency)
 * Mendukung penuh: 3 Angkatan x 15 Kelas, Bobot Persentase Editable,
 * Full CRUD Admin Master (termasuk hapus permanen akun Sistem Demo/Dosen/Asdos),
 * Bulk Delete, Bulk Reset DOB, SWOT Global, dan Static ES Modules.
 *
 * Jalankan: node server_asdos.js  ->  http://localhost:3001
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3001;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_FILE = path.join(__dirname, '..', 'shared_data', 'asdos_db.json');
const SIA_FILE = path.join(__dirname, '..', '..', '01_Program_Demo', 'shared_data', 'sia_data.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function sendJSON(res, code, data) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;
  const action = urlObj.searchParams.get('action') || '';

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (pathname === '/api/state' || pathname === '/api.php') {
    try {
      if (action === 'login' && req.method === 'POST') {
        const body = await parseBody(req);
        const u = String(body.username || '').trim().toLowerCase();
        const p = String(body.password || '').trim();
        const expectedRole = String(body.role || '').trim();
        const sia = readJson(SIA_FILE, { users: [] });
        const acc = (sia.users || []).find((x) => String(x.username || '').trim().toLowerCase() === u);
        if (!acc) return sendJSON(res, 404, { error: 'NIM / NIDN / Username tidak terdaftar di database SIA.' });
        if (expectedRole && acc.role !== expectedRole) {
          return sendJSON(res, 403, { error: `Akun ditemukan, tetapi terdaftar sebagai "${String(acc.role).toUpperCase()}", bukan "${expectedRole.toUpperCase()}".` });
        }
        if (String(acc.password || '') !== p) {
          return sendJSON(res, 401, { error: 'Password salah. Gunakan Tanggal Lahir format DDMMYYYY sesuai standar SIA.' });
        }
        const safe = { ...acc };
        delete safe.password;
        return sendJSON(res, 200, { status: 'ok', message: 'Login berhasil!', user: safe });
      }

      if (action === 'sia_full' && req.method === 'GET') {
        const sia = readJson(SIA_FILE, { users: [], mata_kuliah: [], komplain: [], pengumuman: [] });
        if (!Array.isArray(sia.users)) sia.users = [];
        return sendJSON(res, 200, sia);
      }

      if (action === 'save_user' && (req.method === 'POST' || req.method === 'PUT')) {
        const body = await parseBody(req);
        const sia = readJson(SIA_FILE, { users: [], mata_kuliah: [], komplain: [], pengumuman: [] });
        const users = Array.isArray(sia.users) ? sia.users : [];
        const username = String(body.username || '').trim();
        const nama = String(body.nama || '').trim();
        const tglLahir = String(body.tgl_lahir || '').trim();
        const password = String(body.password || tglLahir).trim();
        const role = ['mahasiswa', 'dosen', 'asdos'].includes(body.role) ? body.role : 'mahasiswa';
        const prodi = String(body.prodi || 'S1 Teknik Informatika').trim();
        const angkatan = String(body.angkatan || '').trim();
        const kelas = String(body.kelas || '').trim();
        const semester = Number(body.semester || (role === 'mahasiswa' ? 5 : 0));
        const dibuatOleh = String(body.dibuat_oleh || 'Admin Master').trim();
        const editId = Number(body.id || 0);

        if (!username || !nama || password.length < 4) {
          return sendJSON(res, 400, { error: 'NIM/NIDN/Username, Nama Lengkap, dan Password (min 4 karakter / DDMMYYYY) wajib diisi.' });
        }

        let saved;
        if (editId > 0) {
          const idx = users.findIndex((x) => Number(x.id) === editId);
          if (idx === -1) return sendJSON(res, 404, { error: 'Akun tidak ditemukan.' });
          if (users.some((x, i) => i !== idx && String(x.username || '').toLowerCase() === username.toLowerCase())) {
            return sendJSON(res, 409, { error: `NIM/NIDN/Username "${username}" sudah dipakai akun lain.` });
          }
          Object.assign(users[idx], {
            username, nama, password, tgl_lahir: tglLahir || users[idx].tgl_lahir || password,
            role, prodi, angkatan, kelas, semester,
            ...(body.dibuat_oleh ? { dibuat_oleh: dibuatOleh } : {}),
          });
          saved = users[idx];
        } else {
          if (users.some((x) => String(x.username || '').toLowerCase() === username.toLowerCase())) {
            return sendJSON(res, 409, { error: `NIM/NIDN/Username "${username}" sudah terdaftar.` });
          }
          const nextId = users.length ? Math.max(...users.map((x) => Number(x.id) || 0)) + 1 : 1;
          saved = {
            id: nextId, username, password, tgl_lahir: tglLahir || password,
            role, nama, prodi, angkatan, kelas, semester, dibuat_oleh: dibuatOleh,
          };
          users.push(saved);
        }
        sia.users = users;
        writeJson(SIA_FILE, sia);
        return sendJSON(res, 200, { status: 'ok', message: `Akun ${username} berhasil disimpan!`, user: saved, users });
      }

      if (action === 'delete_user' && req.method === 'DELETE') {
        const id = Number(urlObj.searchParams.get('id'));
        const sia = readJson(SIA_FILE, { users: [] });
        const users = Array.isArray(sia.users) ? sia.users : [];
        const idx = users.findIndex((x) => Number(x.id) === id);
        if (idx === -1) return sendJSON(res, 404, { error: 'Akun tidak ditemukan.' });
        const removed = users.splice(idx, 1)[0];
        sia.users = users;
        writeJson(SIA_FILE, sia);

        const adb = readJson(DB_FILE, null);
        if (adb) {
          const uLow = String(removed.username || '').trim().toLowerCase();
          if (Array.isArray(adb.students)) adb.students = adb.students.filter((s) => String(s.nim || '').trim().toLowerCase() !== uLow);
          if (Array.isArray(adb.dosen)) adb.dosen = adb.dosen.filter((d) => String(d.nip || '').trim().toLowerCase() !== uLow);
          writeJson(DB_FILE, adb);
        }
        return sendJSON(res, 200, { status: 'ok', message: `Akun ${removed.username} dihapus permanen.`, users });
      }

      if (action === 'bulk_delete_users' && req.method === 'POST') {
        const body = await parseBody(req);
        const idSet = new Set((body.ids || []).map(Number));
        const sia = readJson(SIA_FILE, { users: [] });
        const removedUnames = new Set();
        sia.users = (sia.users || []).filter((u) => {
          if (idSet.has(Number(u.id))) {
            removedUnames.add(String(u.username || '').trim().toLowerCase());
            return false;
          }
          return true;
        });
        writeJson(SIA_FILE, sia);

        const adb = readJson(DB_FILE, null);
        if (adb) {
          if (Array.isArray(adb.students)) adb.students = adb.students.filter((s) => !removedUnames.has(String(s.nim || '').trim().toLowerCase()));
          if (Array.isArray(adb.dosen)) adb.dosen = adb.dosen.filter((d) => !removedUnames.has(String(d.nip || '').trim().toLowerCase()));
          writeJson(DB_FILE, adb);
        }
        return sendJSON(res, 200, { status: 'ok', deleted: removedUnames.size, users: sia.users });
      }

      if (action === 'bulk_reset_dob' && req.method === 'POST') {
        const body = await parseBody(req);
        const idSet = new Set((body.ids || []).map(Number));
        const sia = readJson(SIA_FILE, { users: [] });
        let count = 0;
        for (const u of sia.users || []) {
          if (idSet.has(Number(u.id))) {
            const dob = String(u.tgl_lahir || '01012005').trim() || '01012005';
            u.tgl_lahir = dob;
            u.password = dob;
            count++;
          }
        }
        writeJson(SIA_FILE, sia);
        return sendJSON(res, 200, { status: 'ok', reset_count: count, users: sia.users });
      }

      if (action === 'sync_accounts' && req.method === 'POST') {
        const body = await parseBody(req);
        const sia = readJson(SIA_FILE, { users: [], mata_kuliah: [], komplain: [], pengumuman: [] });
        sia.users = Array.isArray(body.users) ? body.users : [];
        writeJson(SIA_FILE, sia);
        return sendJSON(res, 200, { status: 'ok', count: sia.users.length, users: sia.users });
      }

      if (req.method === 'GET') {
        return sendJSON(res, 200, readJson(DB_FILE, { version: 0, seeded: false, students: [], dosen: [], classes: [], swot: [], logs: [] }));
      }

      if (req.method === 'POST' || req.method === 'PUT') {
        const body = await parseBody(req);
        writeJson(DB_FILE, body);
        return sendJSON(res, 200, { status: 'ok', message: 'Database AsdosHub disimpan permanen.' });
      }
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  let safe = pathname === '/' ? '/index.html' : pathname;
  safe = path.normalize(safe).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(PUBLIC_DIR, safe);
  if (!full.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(full, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end('404 Not Found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`AsdosHub PBP v2 berjalan di http://localhost:${PORT}`);
});
