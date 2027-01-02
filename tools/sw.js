// 오프라인에서도 열리게 합니다. 아래 두 빈칸(목록, 버전)은 tools/build.mjs가 채웁니다.
const FILES = __LIST__, VERSION = 'gotgan-__VERSION__', EXTRA = 'gotgan-extra';
const at = p => new URL(p, self.registration.scope).href, known = new Set(FILES.map(at));
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(at(f), { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'activate') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (/^gotgan(6)?-/.test(n) && n !== VERSION && n !== EXTRA) await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  u.search = u.hash = ''; if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  if (known.has(u.href)) return e.respondWith(caches.open(VERSION).then(c => c.match(u.href)).then(r => r || fetch(e.request)));
  // 글꼴은 쓴 것만 보관하고, 작품 목록은 보관한 것을 먼저 주면서 뒤에서 새로 받습니다.
  if (/\/fonts\/.+\.woff2$/.test(u.pathname)) return e.respondWith(caches.open(EXTRA).then(async c => await c.match(u.href) || fetch(e.request).then(r => { if (r.ok) c.put(u.href, r.clone()); return r; })));
  if (/\/catalog\//.test(u.pathname)) return e.respondWith(caches.open(EXTRA).then(async c => { const old = await c.match(u.href), next = fetch(u.href, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(u.href, r.clone()); return r; }); if (old) { e.waitUntil(next.catch(() => {})); return old; } return next; }));
});
