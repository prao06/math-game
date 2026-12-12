// Local dev server: serves the static site and the /api/tutor function.
// Usage: ANTHROPIC_API_KEY=... npm start   (AI is optional; the game works without a key)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
// Local progress saving uses JSON files in .data/ (git-ignored) unless a Redis store is configured.
process.env.MQ_FILE_STORE ??= fileURLToPath(new URL('./.data/', import.meta.url));
const tutor = (await import('./api/tutor.js')).default;
const progress = (await import('./api/progress.js')).default;

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const port = Number(process.env.PORT) || 3000;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const fn = { '/api/tutor': tutor, '/api/progress': progress }[url.pathname];
  if (fn) {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 400000) return res.writeHead(413).end(); }
    try { req.body = body ? JSON.parse(body) : {}; } catch { return res.writeHead(400).end('Bad JSON'); }
    return fn(req, res);
  }
  const path = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!path.startsWith(root) || /[\\/](\.|node_modules|api|tests|middleware\.js|server\.mjs|package)/.test(path.slice(root.length - 1))) return res.writeHead(404).end('Not found');
  try {
    const data = await readFile(path);
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, () => console.log(`Math Quest running at http://localhost:${port}`));
