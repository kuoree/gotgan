// 시작점: 기록을 읽고, 화면을 그리고, 바깥에서 들어온 것(공유, 구글에서 돌아옴)을 처리합니다.
import { app, start, afterReturn, sayDrive } from './app.js';
import { google } from './google.js';
import { drawHome, bindHome } from './ui/home.js';
import { openAdd } from './ui/add.js';
import { toast, $ } from './ui/dom.js';

const back = google.returned(), q = new URLSearchParams(location.search), shared = ['title', 'text', 'url'].map(k => q.get(k)).filter(Boolean).filter((v, i, a) => !a.some((w, j) => j !== i && w.includes(v) && (w !== v || j < i))).join('\n');
if (location.search) history.replaceState(null, '', location.pathname);
await start();
bindHome(); app.draw = schedule; drawHome();

// 한꺼번에 여러 번 바뀌어도 화면은 한 번만 다시 그립니다.
let queued = false; function schedule() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; drawHome(); }); }

if (app.moved) toast(`예전 기록 ${app.moved}편을 그대로 옮겨 왔어요.`);
if (back?.ok) { const r = await afterReturn(); toast(r ? '구글 드라이브에 백업했어요.' : sayDrive(app.drive.error)); } else if (back?.error) toast(sayDrive(back.error));
if (shared || q.has('add')) openAdd(shared);

// ── 오프라인과 새 버전 ──
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const had = !!navigator.serviceWorker.controller; let moving = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !moving) { moving = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const offer = () => { if (reg.waiting && had) { app.update = () => { reg.waiting?.postMessage('activate'); }; schedule(); } };
    offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
    addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
let install; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; app.install = async () => { await install?.prompt(); install = null; app.install = null; }; });
addEventListener('keydown', e => {
  if (e.isComposing || e.altKey || $('dialog[open]')) return; const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName), key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && key === 'k' || (!typing && !e.ctrlKey && !e.metaKey && key === '/')) { e.preventDefault(); $('[data-a=search]')?.click(); } else if (!typing && !e.ctrlKey && !e.metaKey && key === 'n') { e.preventDefault(); openAdd(); }
});
