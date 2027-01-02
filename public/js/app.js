// 앱의 중심: 기록(book), 저장소(store), 백업을 묶고 바뀐 것을 화면에 알립니다.
import { Book, clean } from './model.js';
import { openStore, memoryStore, readLegacy } from './store.js';
import { makeFirst, untouched } from './templates.js';
import { fromLegacy } from './files.js';
import { coverKey } from './covers.js';
import { driveApi, sync, pending, eraseAll, DriveError } from './drive.js';
import { google } from './google.js';

export const app = {
  book: new Book(), store: null, trouble: '', ui: { db: '', view: {}, sort: {}, state: {}, tags: {}, tier: {}, rate: {} }, covers: new Map(),
  // on: 백업 사용, rev: 마지막으로 본 백업, mark: 거기까지 올린 시각, at: 마지막 백업 시각, email, auto: 담을 때 자동 백업
  drive: { on: false, rev: '', mark: 0, at: 0, email: '', auto: true, busy: false, error: '' },
  draw: () => {}, notify: () => {}
};
const { book } = app, chan = 'BroadcastChannel' in globalThis ? new BroadcastChannel('gotgan') : null;
const SAVED = ['on', 'rev', 'mark', 'at', 'email', 'auto'], waiting = new Set(); let writing = null;

// ── 저장 ──
async function writeAll() {
  while (waiting.size) {
    const ids = [...waiting]; waiting.clear();
    try { const newer = await app.store.write(ids.map(id => book.get(id)).filter(Boolean)); if (newer.length) book.merge(newer, 'store'); if (app.trouble === 'save') { app.trouble = ''; app.draw(); } chan?.postMessage({ ids }); }
    catch { ids.forEach(id => waiting.add(id)); app.trouble = 'save'; app.draw(); return; }
  }
}
// 한 번에 하나씩만 씁니다. 끝났다는 표시는 약속이 정해진 뒤에 지워야 다음 저장이 막히지 않습니다.
function flush() {
  if (!writing) { const run = writeAll(); writing = run; run.finally(() => { if (writing === run) writing = null; }); }
  return writing;
}
book.on((ids, from) => { if (from !== 'store' && from !== 'load' && from !== 'drop') { ids.forEach(id => waiting.add(id)); flush(); } app.draw(ids, from); });
if (chan) chan.onmessage = async e => { if (e.data?.reload) return location.reload(); if (e.data?.ids) try { book.merge((await app.store.load()).filter(r => e.data.ids.includes(r.id)), 'store'); } catch { /* 다음에 열 때 읽습니다 */ } };
app.retry = flush;
// 저장이 끝나기 전에 닫으려 하면 브라우저가 한 번 물어봅니다.
addEventListener('beforeunload', e => { if (waiting.size || writing) { flush(); e.preventDefault(); } });
addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
app.saveUi = () => { app.store.set('ui', app.ui).catch(() => {}); };
const saveDrive = () => app.store.set('drive', Object.fromEntries(SAVED.map(k => [k, app.drive[k]]))).catch(() => {});

export async function start() {
  try { app.store = await openStore(); } catch { app.store = memoryStore(); app.trouble = 'memory'; }
  const rows = await app.store.load().catch(() => { app.trouble = 'memory'; app.store = memoryStore(); return []; });
  book.merge(rows, 'load');
  if (!rows.length && !app.store.temporary && !await app.store.get('fresh').catch(() => 0)) try { const old = await readLegacy(); if (old) { const { recs, covers } = await fromLegacy(old); if (recs.length) { for (const k in covers) await app.store.putCover(k, covers[k]); book.merge(recs, 'edit'); app.moved = recs.filter(r => r.k === 'work' && !r.f.del).length; } } } catch { app.trouble = 'legacy'; }
  if (!book.all().some(r => r.k === 'db')) makeFirst(book);
  Object.assign(app.ui, await app.store.get('ui').catch(() => null)); Object.assign(app.drive, await app.store.get('drive').catch(() => null));
  book.purge(); await flush(); snapshot();
  if (app.drive.on) google.prepare().catch(() => {});
}
// 사용자가 처음 담을 때, 저장 공간이 모자라도 지우지 말라고 브라우저에 부탁합니다.
app.keep = () => { navigator.storage?.persist?.().catch(() => {}); };

// ── 표지 ── 보일 때 읽고, 한 번 읽은 것은 기억합니다.
app.cover = async key => { if (!app.covers.has(key)) app.covers.set(key, app.store.cover(key).catch(() => '')); return app.covers.get(key); };
app.addCover = async data => { const key = await coverKey(data); await app.store.putCover(key, data); app.covers.set(key, Promise.resolve(data)); return key; };
app.allCovers = async recs => { const out = {}; for (const k of new Set(recs.map(r => r.k === 'work' && r.f.del !== 2 && r.f.cover).filter(Boolean))) { const d = await app.cover(k); if (d) out[k] = d; } return out; };
app.addCovers = async covers => { for (const k in covers) { await app.store.putCover(k, covers[k]); app.covers.set(k, Promise.resolve(covers[k])); } };

// ── 하루 한 번 보관 ── 실수로 많이 고쳤을 때 돌아갈 곳. 최근 5일치를 이 기기에 둡니다.
async function snapshot() {
  try { const list = await app.store.get('days') || [], today = new Date().toDateString(), works = book.all().filter(r => r.k === 'work' && !r.f.del).length; if (!works || list[0]?.day === today) return; await app.store.set('day-' + today, book.all()); const next = [{ day: today, at: Date.now(), works }, ...list]; await app.store.set('days', next.slice(0, 5)); for (const x of next.slice(5)) await app.store.set('day-' + x.day, null); } catch { /* 보관은 덤이라 실패해도 기록에는 영향이 없습니다 */ }
}
app.days = async () => await app.store.get('days').catch(() => null) || [];
app.goBack = async day => { const recs = (await app.store.get('day-' + day) || []).map(clean).filter(Boolean); if (!recs.length) throw new Error('empty'); return book.change(put => { for (const r of recs) if (r.f.del !== 2) put(r.id, r.k, { ...Object.fromEntries(Object.keys(book.get(r.id)?.f || {}).map(k => [k, null])), ...r.f, del: r.f.del || 0 }); }); };

// ── 백업 ──
app.pending = () => pending(book.all().filter(r => r.f.del === 2 || !isEmptyFirst(r)), app.drive.mark);
const isEmptyFirst = r => r.id.startsWith('first-') && Object.values(r.t).every(t => t === 1);
const host = {
  all: () => book.all(), get mark() { return app.drive.mark; },
  // 새 기기의 빈 기본 데이터베이스는, 백업에 내 것이 있으면 조용히 비켜 줍니다.
  merge(list, remote) { if (list.some(r => r.k === 'db')) { const extra = book.dbs().filter(d => !remote.has(d.id) && untouched(book, d)).flatMap(d => [d.id, ...book.props(d.id).map(p => p.id)]); if (extra.length) { book.drop(extra); app.store.remove(extra).catch(() => {}); } } return book.merge(list, 'drive').length; },
  cover: k => app.cover(k), coverKeys: () => app.store.coverKeys(), putCover: async (k, d) => { await app.store.putCover(k, d); app.covers.set(k, Promise.resolve(d)); app.draw([], 'cover'); }
};
const SAY = { offline: '인터넷에 연결되면 다시 백업할게요.', expired: '구글 연결이 풀렸어요. 백업을 한 번 눌러 주세요.', full: '구글 드라이브 저장 공간이 가득 찼어요.', busy: '구글이 잠시 바빠요. 조금 뒤에 다시 해 주세요.', newer: '다른 기기의 취향곳간이 더 새 버전이에요. 이 페이지를 새로 고쳐 주세요.', broken: '드라이브의 백업을 읽지 못해 덮어쓰지 않았어요.', scope: '드라이브 권한이 꺼져 있어요. 다시 연결하면서 권한을 켜 주세요.', denied: '구글 연결을 취소했어요.', closed: '구글 창이 닫혔어요.', blocked: '브라우저가 구글 창을 막았어요.', load: '구글에 연결하지 못했어요. 인터넷을 확인해 주세요.' };
export const sayDrive = code => SAY[code] || '백업하지 못했어요. 잠시 뒤 다시 해 주세요.';
let again = false;
export async function runSync({ force = false } = {}) {
  const d = app.drive, token = google.token; if (!token) { d.error = d.on ? 'expired' : ''; app.draw([], 'drive'); return null; } if (d.busy) { again = true; return null; }
  d.busy = true; app.draw([], 'drive');
  try {
    const api = driveApi(token), work = async () => { await flush(); return sync(api, host, { rev: d.rev, force }); };
    const r = await (navigator.locks ? navigator.locks.request('gotgan-sync', work) : work());
    Object.assign(d, { on: true, rev: r.rev, mark: r.mark, at: Date.now(), error: '' }); await flush(); await saveDrive(); return r;
  } catch (e) { const code = e instanceof DriveError ? e.code : 'drive'; if (code === 'expired') google.forget(); d.error = code; if (!(e instanceof DriveError)) console.error(e); return null; }
  finally { d.busy = false; app.draw([], 'drive'); if (again) { again = false; later(); } }
}
// 누름 처리 안에서 불러야 합니다. 연결돼 있으면 바로, 아니면 구글 창을 거쳐 백업합니다.
export async function connectAndSync({ other = false } = {}) {
  const d = app.drive;
  if (!google.token || other) { try { await google.connect(other ? '' : d.email); } catch (e) { d.error = e.message; if (e.message === 'load') google.prepare().catch(() => {}); app.draw([], 'drive'); return null; } const ok = await checkAccount(); if (!ok) return null; }
  return runSync({ force: true });
}
async function checkAccount() {
  const d = app.drive; let email = ''; try { email = await driveApi(google.token).email(); } catch { return true; }
  if (email && d.email && email !== d.email) { if (!confirm(`지금까지 ${d.email} 계정에 백업했어요.\n${email} 계정으로 바꿀까요?\n\n이 기기의 기록과 그 계정의 백업이 합쳐져요.`)) { google.forget(); return false; } Object.assign(d, { rev: '', mark: 0 }); }
  if (email) { d.email = email; await saveDrive(); } return true;
}
export const afterReturn = async () => { if (await checkAccount()) return runSync({ force: true }); };
// 담거나 저장한 뒤에 부릅니다. 연결이 풀려 있으면 3시간에 한 번까지만 구글 창을 띄웁니다.
let timer, asked = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(() => runSync(), 2500); };
app.backup = () => { const d = app.drive; if (!d.on || !d.auto) return; if (google.token) return later(); if (navigator.onLine && google.ready && Date.now() - asked > 108e5) { asked = Date.now(); connectAndSync(); } else app.draw([], 'drive'); };
addEventListener('visibilitychange', () => { const d = app.drive; if (!document.hidden && d.on && google.token && Date.now() - d.at > 12e4) runSync(); });
addEventListener('online', () => { if (app.drive.on && google.token) runSync(); });
app.setAuto = v => { app.drive.auto = v; saveDrive(); };
app.disconnect = async erase => { if (erase) { try { await eraseAll(driveApi(google.token)); } catch (e) { return e.code || 'drive'; } } google.revoke(); Object.assign(app.drive, { on: false, rev: '', mark: 0, at: 0, email: '', error: '' }); await saveDrive(); app.draw([], 'drive'); return ''; };
app.wipe = async () => { waiting.clear(); google.forget(); await app.store.wipe(); await app.store.set('fresh', true); chan?.postMessage({ reload: true }); location.reload(); };
