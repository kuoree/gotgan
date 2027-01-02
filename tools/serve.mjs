// 내 컴퓨터에서 확인하기: npm run dev → http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.tsv': 'text/tab-separated-values', '.txt': 'text/plain' }, port = Number(process.env.PORT) || 8080;
createServer(async (q, r) => { try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join('dist', p.endsWith('/') ? p + 'index.html' : p)); if (!f.startsWith('dist')) throw 0; const body = await readFile(f); r.writeHead(200, { 'content-type': (TYPE[extname(f)] || 'application/octet-stream') + ';charset=utf-8', 'cache-control': 'no-store' }).end(body); } catch { r.writeHead(404).end('없는 주소예요'); } }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
