/**
 * Mini SIA Mahasiswa UMC — Backend REST API & Static Web Server (Zero-Dependency Node.js)
 * Mata Kuliah : Pemrograman Berbasis Platform (Web, Mobile, dan Visual)
 * Disusun oleh: Adin Nugraha (Asisten Dosen - Semester 7)
 *
 * Cara menjalankan:
 *   node server.js
 * Lalu buka: http://localhost:3000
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
  '.ico': 'image/x-icon',
};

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

function readSia() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch {
    return { mahasiswa: {}, mata_kuliah: [], pengumuman: [] };
  }
}

function writeSia(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function computeSummary(data) {
  const list = data.mata_kuliah || [];
  const totalSks = list.reduce((sum, mk) => sum + (Number(mk.sks) || 0), 0);
  const totalBobot = list.reduce((sum, mk) => sum + (Number(mk.sks) || 0) * (Number(mk.bobot) || 0), 0);
  const ipk = totalSks > 0 ? +(totalBobot / totalSks).toFixed(2) : 0.0;
  const disetujui = list.filter((mk) => mk.status_krs === 'Disetujui').length;
  return { total_mk: list.length, total_sks: totalSks, disetujui, ipk };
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

  // ==================== REST API SIA MAHASISWA ====================
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJSON(res, 200, {
      status: 'ok',
      service: 'Mini SIA Mahasiswa UMC Multi-Platform API (Node.js)',
      timestamp: new Date().toISOString(),
    });
  }

  // GET /api/sia -> Profil mahasiswa + semua MK + ringkasan IPK/SKS + pengumuman
  if (pathname === '/api/sia' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, {
      ...data,
      ringkasan: computeSummary(data),
    });
  }

  // GET /api/krs -> Daftar mata kuliah KRS/KHS
  if (pathname === '/api/krs' && req.method === 'GET') {
    const data = readSia();
    return sendJSON(res, 200, {
      ringkasan: computeSummary(data),
      data: data.mata_kuliah || [],
    });
  }

  // POST /api/krs -> Tambah mata kuliah ke KRS
  if (pathname === '/api/krs' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.kode || !body.nama) {
        return sendJSON(res, 400, { error: 'Field "kode" dan "nama" mata kuliah wajib diisi.' });
      }
      const data = readSia();
      const list = data.mata_kuliah || [];
      const nextId = list.length > 0 ? Math.max(...list.map((m) => m.id)) + 1 : 1;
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
        status_krs: ['Disetujui', 'Menunggu ACC', 'Ditolak'].includes(body.status_krs) ? body.status_krs : 'Menunggu ACC',
        nilai_angka: nilaiAngka,
        nilai_huruf: g.huruf,
        bobot: g.bobot,
      };
      list.push(newMk);
      data.mata_kuliah = list;
      writeSia(data);
      return sendJSON(res, 201, { message: 'Mata kuliah berhasil ditambahkan ke KRS', data: newMk, ringkasan: computeSummary(data) });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // PUT / DELETE /api/krs/:id -> Update nilai KHS / status ACC KRS / hapus MK
  const krsMatch = pathname.match(/^\/api\/krs\/(\d+)$/);
  if (krsMatch) {
    const id = parseInt(krsMatch[1], 10);
    const data = readSia();
    const list = data.mata_kuliah || [];
    const idx = list.findIndex((m) => m.id === id);
    if (idx === -1) {
      return sendJSON(res, 404, { error: `Mata kuliah ID ${id} tidak ditemukan.` });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      try {
        const body = await parseBody(req);
        const cur = list[idx];
        const nilaiAngka = body.nilai_angka !== undefined ? Math.max(0, Math.min(100, Number(body.nilai_angka))) : cur.nilai_angka;
        const g = gradeFromScore(nilaiAngka);

        list[idx] = {
          ...cur,
          kode: body.kode !== undefined ? String(body.kode).trim().toUpperCase() : cur.kode,
          nama: body.nama !== undefined ? String(body.nama).trim() : cur.nama,
          sks: body.sks !== undefined ? Math.max(1, Math.min(6, Number(body.sks))) : cur.sks,
          dosen: body.dosen !== undefined ? String(body.dosen).trim() : cur.dosen,
          jadwal: body.jadwal !== undefined ? String(body.jadwal).trim() : cur.jadwal,
          status_krs: ['Disetujui', 'Menunggu ACC', 'Ditolak'].includes(body.status_krs) ? body.status_krs : cur.status_krs,
          disetujui_oleh: body.disetujui_oleh !== undefined ? String(body.disetujui_oleh).trim() : (cur.disetujui_oleh || 'Dosen Wali'),
          nilai_angka: nilaiAngka,
          nilai_huruf: g.huruf,
          bobot: g.bobot,
        };
        data.mata_kuliah = list;
        writeSia(data);
        return sendJSON(res, 200, { message: 'Data KRS/KHS berhasil diperbarui', data: list[idx], ringkasan: computeSummary(data) });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    if (req.method === 'DELETE') {
      const removed = list.splice(idx, 1)[0];
      data.mata_kuliah = list;
      writeSia(data);
      return sendJSON(res, 200, { message: 'Mata kuliah berhasil dihapus dari KRS', data: removed, ringkasan: computeSummary(data) });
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
  console.log('===================================================================');
  console.log(' Mini SIA Mahasiswa UMC (Demo Pemrograman Berbasis Platform)');
  console.log(` Portal Web SIA : http://localhost:${PORT}`);
  console.log(` Mobile SIA     : http://localhost:${PORT}/mobile-preview.html`);
  console.log(` REST API SIA   : http://localhost:${PORT}/api/sia`);
  console.log('===================================================================');
});
