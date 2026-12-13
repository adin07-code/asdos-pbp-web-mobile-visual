/**
 * AsdosHub PBP — Server Lokal Node.js (Zero-Dependency)
 * Aplikasi Operasional Asisten Dosen Pemrograman Berbasis Platform
 * Disusun oleh: Adin Nugraha (adin.nugraha31@gmail.com)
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
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function readDB() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function syncStudentsToSia(students) {
  try {
    if (!fs.existsSync(SIA_FILE)) return 0;
    const sia = JSON.parse(fs.readFileSync(SIA_FILE, 'utf-8'));
    const users = Array.isArray(sia.users) ? sia.users : [];
    const stuMap = new Map();
    for (const s of students || []) {
      const nim = String(s.nim || '').trim();
      if (nim) stuMap.set(nim.toLowerCase(), s);
    }
    const kept = [];
    const existing = new Set();
    let maxId = 0;
    for (const u of users) {
      if ((u.id || 0) > maxId) maxId = u.id;
      const uname = String(u.username || '').trim().toLowerCase();
      const fromAsdos = String(u.dibuat_oleh || '').toLowerCase().includes('asdoshub');
      if (fromAsdos && !stuMap.has(uname)) continue;
      if (stuMap.has(uname) && u.role === 'mahasiswa') {
        const st = stuMap.get(uname);
        u.nama = String(st.nama || u.nama).trim();
        u.prodi = `S1 Teknik Informatika (${String(st.kelas || 'Kelas A').trim()})`;
        if (st.password_sia) u.password = String(st.password_sia).trim();
      }
      kept.push(u);
      existing.add(uname);
    }
    for (const [unameLower, st] of stuMap.entries()) {
      if (!existing.has(unameLower)) {
        maxId++;
        kept.push({
          id: maxId,
          username: String(st.nim).trim(),
          password: st.password_sia ? String(st.password_sia).trim() : 'umc123',
          role: 'mahasiswa',
          nama: String(st.nama).trim(),
          prodi: `S1 Teknik Informatika (${String(st.kelas || 'Kelas A').trim()})`,
          semester: 7,
          dibuat_oleh: 'Auto-Sync AsdosHub',
        });
      }
    }
    sia.users = kept;
    fs.writeFileSync(SIA_FILE, JSON.stringify(sia, null, 2), 'utf-8');
    return stuMap.size;
  } catch {
    return 0;
  }
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  return syncStudentsToSia(db.students || []);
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
        reject(new Error('JSON tidak valid'));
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
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    const action = urlObj.searchParams.get('action');
    if (action === 'sia_full') {
      const sia = fs.existsSync(SIA_FILE) ? JSON.parse(fs.readFileSync(SIA_FILE, 'utf-8')) : { users: [], mata_kuliah: [], komplain: [] };
      return sendJSON(res, 200, sia);
    }
    return sendJSON(res, 200, readDB());
  }

  if (pathname === '/api/state' && (req.method === 'POST' || req.method === 'PUT')) {
    try {
      const action = urlObj.searchParams.get('action');
      const body = await parseBody(req);
      if (action === 'save_user') {
        const sia = JSON.parse(fs.readFileSync(SIA_FILE, 'utf-8'));
        const users = sia.users || [];
        const username = String(body.username || '').trim();
        const nama = String(body.nama || '').trim();
        const password = String(body.password || '').trim();
        const role = ['mahasiswa', 'dosen', 'asdos'].includes(body.role) ? body.role : 'mahasiswa';
        const prodi = String(body.prodi || 'S1 Teknik Informatika').trim();
        const semester = Number(body.semester || (role === 'mahasiswa' ? 7 : 0));
        if (!username || !nama || password.length < 4) return sendJSON(res, 400, { error: 'Username, Nama, dan Password (min 4) wajib diisi.' });
        if (Number(body.id) > 0) {
          const idx = users.findIndex((u) => u.id === Number(body.id));
          if (idx === -1) return sendJSON(res, 404, { error: 'Akun tidak ditemukan.' });
          Object.assign(users[idx], { username, nama, password, role, prodi, semester });
        } else {
          if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) return sendJSON(res, 409, { error: `Username "${username}" sudah ada.` });
          const nextId = users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1;
          users.push({ id: nextId, username, password, role, nama, prodi, semester, dibuat_oleh: 'AsdosHub (Operator)' });
        }
        sia.users = users;
        fs.writeFileSync(SIA_FILE, JSON.stringify(sia, null, 2), 'utf-8');
        return sendJSON(res, 200, { status: 'ok', message: `Akun ${username} tersimpan!`, users });
      }
      if (!body || !Array.isArray(body.students) || !Array.isArray(body.logs)) {
        return sendJSON(res, 400, { error: 'Struktur database tidak valid.' });
      }
      writeDB(body);
      return sendJSON(res, 200, { message: 'Database AsdosHub berhasil disimpan.', data: body });
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
  }

  if (pathname === '/api/state' && req.method === 'DELETE' && urlObj.searchParams.get('action') === 'delete_user') {
    const id = Number(urlObj.searchParams.get('id'));
    if ([1, 2, 3].includes(id)) return sendJSON(res, 400, { error: '3 akun utama tidak dapat dihapus.' });
    const sia = JSON.parse(fs.readFileSync(SIA_FILE, 'utf-8'));
    sia.users = (sia.users || []).filter((u) => u.id !== id);
    fs.writeFileSync(SIA_FILE, JSON.stringify(sia, null, 2), 'utf-8');
    return sendJSON(res, 200, { status: 'ok', message: 'Akun dihapus.' });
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
  console.log('==============================================================');
  console.log(' AsdosHub PBP — Aplikasi Operasional Asisten Dosen (Lokal)');
  console.log(` Buka di browser: http://localhost:${PORT}`);
  console.log('==============================================================');
});
