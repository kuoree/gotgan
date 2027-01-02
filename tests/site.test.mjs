import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
execFileSync(process.execPath, ['tools/build.mjs']);
const read = f => readFileSync(f, 'utf8'), SCOPE = 'https://example.org/gotgan/';
test('설치한 뒤에는 인터넷 없이 모든 화면 파일이 열린다', async () => {
  const on = {}, box = new Map(), cache = { addAll: async l => { for (const r of l) box.set(r.url, read('dist/' + r.url.slice(SCOPE.length))); }, match: async u => box.get(u), put: async () => {} }, dropped = [];
  vm.runInNewContext(read('dist/sw.js'), { URL, Request, self: { registration: { scope: SCOPE }, addEventListener: (n, f) => { on[n] = f; }, clients: { claim() {} } }, caches: { open: async () => cache, keys: async () => ['gotgan6-old', 'gotgan-old', 'gotgan-extra', 'other'], delete: async n => dropped.push(n) }, fetch: () => { throw new Error('offline'); } });
  for (const n of ['install', 'activate']) { let p; on[n]({ waitUntil: v => { p = v; } }); await p; } assert.deepEqual(dropped, ['gotgan6-old', 'gotgan-old']);
  for (const p of ['', '?add', 'index.html', 'js/main.js', 'js/ui/home.js', 'style.css', 'privacy.html']) { let r; on.fetch({ request: new Request(SCOPE + p), respondWith: v => { r = v; } }); assert.ok((await r)?.length, p); }
  for (const p of ['https://www.googleapis.com/drive/v3/files', 'https://example.org/other/']) on.fetch({ request: new Request(p), respondWith: () => assert.fail('남의 요청을 가로챘어요') });
});
test('불러오는 파일이 모두 있다', () => { const list = readdirSync('public/js', { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'public/js/' + f.replaceAll('\\', '/')); for (const f of list) for (const [, to] of read(f).matchAll(/(?:from|import) '(\.[^']+)'/g)) { const t = new URL(to, 'file:///' + f).pathname.slice(1); assert.ok(existsSync(t), `${f} → ${to}`); } for (const [, t] of read('public/index.html').matchAll(/(?:src|href)="((?!https?:)[^"]+)"/g)) assert.ok(existsSync('public/' + t), t); });
test('비밀 값이 들어 있지 않고, 정해진 곳으로만 접속한다', () => { const all = readdirSync('public/js', { recursive: true }).filter(f => f.endsWith('.js')).map(f => read('public/js/' + f)).join('\n'); assert.doesNotMatch(all, /GOCSPX-\w|sk-ant-\w|prvKey/); const csp = /connect-src ([^;]+)/.exec(read('public/index.html'))[1]; assert.equal(csp, "'self' https://www.googleapis.com https://accounts.google.com/gsi/"); assert.doesNotMatch(read('public/index.html'), /unsafe-eval|script-src[^;]*unsafe-inline/); });
