// DimzzERP Local Server (Zero Dependency)
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const SHEETS_CONFIG_PATH = path.join(__dirname, 'sheets-config.json');

function readSheetsConfig() {
  try {
    if (fs.existsSync(SHEETS_CONFIG_PATH)) {
      const raw = fs.readFileSync(SHEETS_CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {
    console.warn('Gagal membaca sheets-config.json:', e.message);
  }
  return {
    url: '',
    connected: false,
    disabled_by_owner: false,
    connected_at: null,
    last_sync: null,
    updated_at: null
  };
}

function writeSheetsConfig(cfg) {
  const clean = {
    url: typeof cfg.url === 'string' ? cfg.url.trim() : '',
    connected: !!cfg.connected && typeof cfg.url === 'string' && !!cfg.url.trim(),
    disabled_by_owner: !!cfg.disabled_by_owner,
    connected_at: cfg.connected_at || null,
    last_sync: cfg.last_sync || null,
    updated_at: cfg.updated_at || new Date().toISOString()
  };
  fs.writeFileSync(SHEETS_CONFIG_PATH, JSON.stringify(clean, null, 2), 'utf8');
  return clean;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

const server = http.createServer((req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let reqPath = decodeURI(req.url.split('?')[0]);

  // Persistent Cross-Device Google Sheets Config API (Desktop <-> Mobile HP)
  if (reqPath === '/api/sheets-config') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (req.method === 'GET') {
      const cfg = readSheetsConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify(cfg));
      return;
    }
    if (req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 100000) req.destroy();
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const saved = writeSheetsConfig(parsed);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=UTF-8' });
          res.end(JSON.stringify({ status: 'success', config: saved }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
          res.end(JSON.stringify({ status: 'error', message: 'Invalid JSON: ' + err.message }));
        }
      });
      return;
    }
  }

  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  }

  // Handle root and direct logo request fallback
  if (reqPath === '/logo.jpg' || reqPath === '/logo.png') {
    reqPath = '/assets/logo.jpg';
  }

  const filePath = path.join(__dirname, reqPath);

  // Security: prevent path traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA if not found
      const indexPath = path.join(__dirname, 'index.html');
      fs.readFile(indexPath, (err2, indexContent) => {
        if (err2) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('404 Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
        res.end(indexContent);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 Internal Server Error: ' + readErr.message);
        return;
      }
      const headers = { 'Content-Type': contentType };
      if (ext === '.html' || ext === '.js' || ext === '.css' || ext === '.json') {
        headers['Cache-Control'] = 'no-cache, must-revalidate';
      } else {
        headers['Cache-Control'] = 'public, max-age=86400';
      }
      res.writeHead(200, headers);
      res.end(content);
    });
  });
});

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 DimzzERP Server running at: http://localhost:${PORT}`);
  console.log(`📱 Mobile & Desktop Friendly Mini ERP Web Application`);
  console.log(`📁 Local Directory: ${__dirname}`);
  console.log(`=======================================================`);
});
