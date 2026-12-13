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
    return sendJSON(res, 200, readDB());
  }

  if (pathname === '/api/state' && (req.method === 'POST' || req.method === 'PUT')) {
    try {
      const body = await parseBody(req);
      if (!body || !Array.isArray(body.students) || !Array.isArray(body.logs)) {
        return sendJSON(res, 400, { error: 'Struktur database tidak valid.' });
      }
      writeDB(body);
      return sendJSON(res, 200, { message: 'Database AsdosHub berhasil disimpan.', data: body });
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
  console.log('==============================================================');
  console.log(' AsdosHub PBP — Aplikasi Operasional Asisten Dosen (Lokal)');
  console.log(` Buka di browser: http://localhost:${PORT}`);
  console.log('==============================================================');
});
