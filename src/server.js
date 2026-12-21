// Card-a-Rowt web server — serves public/, src/ and docs/ with no dependencies.
// Usage: npm start  (PORT env optional, default 3000)
// Also used by the Electron desktop app (/?platform=desktop) on an
// ephemeral port, and by the mobile/PWA version (/?platform=mobile).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

export function createCardServer(options) {
  const root = (options && options.root) || ROOT;
  return createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, status: 'healthy', service: 'Card-a-Rowt', time: new Date().toISOString() }));
    }
    if (path === '/') path = '/public/index.html';
    if (!path.startsWith('/public/') && !path.startsWith('/src/') && !path.startsWith('/docs/')) {
      res.writeHead(404, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: 'not_found', path }));
    }
    const filePath = normalize(join(root, path));
    if (!filePath.startsWith(normalize(root))) {
      res.writeHead(403, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: 'forbidden' }));
    }
    try {
      const body = await readFile(filePath);
      const headers = { 'content-type': TYPES[extname(filePath)] || 'application/octet-stream' };
      // Let the PWA service worker (in /public/) control the whole origin.
      if (path === '/public/sw.js') headers['service-worker-allowed'] = '/';
      res.writeHead(200, headers);
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'not_found', path }));
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const port = Number(process.env.PORT || 3000);
  createCardServer().listen(port, () => console.log('Card-a-Rowt listening on http://localhost:' + port));
}
