import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.env.PORT || 3000);
const types = { '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.svg':'image/svg+xml' };
const server = createServer(async (req, res) => {
  let pathname;
  try {
    const url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }
  if (pathname === '/manus-routes.json') pathname = '/public/manus-routes.json';
  let file = resolve(root, `.${pathname}`);
  if (!file.startsWith(root + sep) && file !== root) { res.writeHead(403); res.end('Forbidden'); return; }
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': pathname === '/sw.js' ? 'no-cache' : 'no-store' });
    res.end(body);
  } catch {
    if (!extname(pathname) || pathname.endsWith('/')) {
      try { res.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' }); res.end(await readFile(resolve(root, 'index.html'))); }
      catch { res.writeHead(404); res.end('Not found'); }
    } else { res.writeHead(404); res.end('Not found'); }
  }
});
server.listen(port, '0.0.0.0', () => console.log(`DersPlan listening on 0.0.0.0:${port}`));
