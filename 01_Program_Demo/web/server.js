/**
 * CampusTask Server — Backend REST API & Static Web Server (Zero-Dependency Node.js)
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
const DATA_FILE = path.join(__dirname, '..', 'shared_data', 'tasks.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function readTasks() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    return [];
  }
}

function writeTasks(tasks) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), 'utf-8');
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

  // Handle CORS preflight (penting untuk Flutter Web & klien eksternal)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  // ==================== REST API ENDPOINTS ====================
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJSON(res, 200, {
      status: 'ok',
      service: 'CampusTask Multi-Platform API',
      timestamp: new Date().toISOString(),
    });
  }

  if (pathname === '/api/tasks' && req.method === 'GET') {
    let tasks = readTasks();
    const platform = urlObj.searchParams.get('platform');
    const status = urlObj.searchParams.get('status');

    if (platform && platform !== 'Semua') {
      tasks = tasks.filter((t) => t.platform.toLowerCase() === platform.toLowerCase());
    }
    if (status && status !== 'Semua') {
      tasks = tasks.filter((t) => t.status.toLowerCase() === status.toLowerCase());
    }
    return sendJSON(res, 200, { total: tasks.length, data: tasks });
  }

  if (pathname === '/api/tasks' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.judul || !body.judul.trim()) {
        return sendJSON(res, 400, { error: 'Field "judul" wajib diisi.' });
      }
      const tasks = readTasks();
      const nextId = tasks.length > 0 ? Math.max(...tasks.map((t) => t.id)) + 1 : 1;
      const newTask = {
        id: nextId,
        judul: body.judul.trim(),
        platform: ['Web', 'Mobile', 'Visual'].includes(body.platform) ? body.platform : 'Web',
        prioritas: ['Tinggi', 'Sedang', 'Rendah'].includes(body.prioritas) ? body.prioritas : 'Sedang',
        status: ['Belum Mulai', 'Proses', 'Selesai'].includes(body.status) ? body.status : 'Belum Mulai',
        deadline: body.deadline || new Date().toISOString().slice(0, 10),
        catatan: (body.catatan || '').trim(),
      };
      tasks.push(newTask);
      writeTasks(tasks);
      return sendJSON(res, 201, { message: 'Tugas berhasil ditambahkan', data: newTask });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  const taskIdMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
  if (taskIdMatch) {
    const id = parseInt(taskIdMatch[1], 10);
    const tasks = readTasks();
    const idx = tasks.findIndex((t) => t.id === id);

    if (idx === -1) {
      return sendJSON(res, 404, { error: `Tugas dengan ID ${id} tidak ditemukan.` });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      try {
        const body = await parseBody(req);
        tasks[idx] = {
          ...tasks[idx],
          judul: body.judul !== undefined ? String(body.judul).trim() : tasks[idx].judul,
          platform: ['Web', 'Mobile', 'Visual'].includes(body.platform) ? body.platform : tasks[idx].platform,
          prioritas: ['Tinggi', 'Sedang', 'Rendah'].includes(body.prioritas) ? body.prioritas : tasks[idx].prioritas,
          status: ['Belum Mulai', 'Proses', 'Selesai'].includes(body.status) ? body.status : tasks[idx].status,
          deadline: body.deadline !== undefined ? body.deadline : tasks[idx].deadline,
          catatan: body.catatan !== undefined ? String(body.catatan).trim() : tasks[idx].catatan,
        };
        writeTasks(tasks);
        return sendJSON(res, 200, { message: 'Tugas berhasil diperbarui', data: tasks[idx] });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    if (req.method === 'DELETE') {
      const removed = tasks.splice(idx, 1)[0];
      writeTasks(tasks);
      return sendJSON(res, 200, { message: 'Tugas berhasil dihapus', data: removed });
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
  console.log('==============================================================');
  console.log(' CampusTask Multi-Platform Server — Pemrograman Berbasis Platform');
  console.log(` Web App        : http://localhost:${PORT}`);
  console.log(` Mobile Preview : http://localhost:${PORT}/mobile-preview.html`);
  console.log(` REST API       : http://localhost:${PORT}/api/tasks`);
  console.log('==============================================================');
});
