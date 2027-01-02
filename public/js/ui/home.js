// 첫 화면: 머리, 데이터베이스 고르기, 보기 다섯 가지.
import { app, runSync, connectAndSync, sayDrive } from '../app.js';
import { phase, options, isGrade, words } from '../model.js';
import { COLORS, VIEWS } from '../templates.js';
import { site } from '../share.js';
import { addExample, EXAMPLE } from '../example.js';
import { $, $$, esc, icon, cover, badge, unit, day, toast } from './dom.js';
import { openAdd, quickAdd } from './add.js';
import { openWork, stepUp } from './work.js';
import { tierView, bindTier } from './tier.js';
import { tasteView, openPick } from './taste.js';
import { openSettings, openBackup, openDb, openSearch, newDb, importFile } from './settings.js';

const { book, ui } = app;
export const current = () => book.get(ui.db)?.f.del === 0 && book.get(ui.db).k === 'db' ? book.get(ui.db) : book.dbs()[0];
const view = db => VIEWS[ui.view[db.id]] ? ui.view[db.id] : 'shelf';
export const show = (db, v) => { ui.db = db; if (v) ui.view[db] = v; app.saveUi(); drawHome(); };
const SORTS = { at: '최근에 담은 순', ed: '최근에 본 순', title: '제목 순', rate: '별점 높은 순' };
const last = w => Math.max(w.f.ed || 0, w.f.at || 0);

function pick(db) {
  const state = book.role(db.id, 'state'), rate = book.rate(db.id), s = ui.state[db.id] || '', tag = ui.tags[db.id], marks = book.props(db.id).filter(p => /multi|text/.test(p.f.type));
  const L = book.works(db.id).filter(w => (!s || (s === '-' ? book.value(w, state) === null : book.value(w, state) === s)) && (!tag || marks.some(p => { const v = book.value(w, p); return Array.isArray(v) ? v.includes(tag) : v !== null && words(v).includes(tag); })));
  const sort = ui.sort[db.id] || 'at', o = rate ? options(rate) : [], rank = w => { const i = o.indexOf(book.value(w, rate)); return i < 0 ? 999 : i; };
  return sort === 'at' ? L : [...L].sort(sort === 'title' ? (a, b) => a.f.title.localeCompare(b.f.title, 'ko') : sort === 'ed' ? (a, b) => last(b) - last(a) : (a, b) => rank(a) - rank(b));
}
const link = w => { const p = book.role(w.f.db, 'url'), v = book.value(w, p); return v && site(v) ? { href: v, name: site(v).name } : null; };
const meta = w => { const num = book.role(w.f.db, 'num'), st = book.role(w.f.db, 'state'), n = book.value(w, num), by = book.value(w, book.role(w.f.db, 'by')); return [n !== null && unit(num, n), esc(book.value(w, st) || '')].filter(Boolean).join(' · ') || esc(by || ''); };

function shelf(db) {
  const all = book.works(db.id), L = pick(db), state = book.role(db.id, 'state'), rate = book.rate(db.id), num = book.role(db.id, 'num'), s = ui.state[db.id] || '', tag = ui.tags[db.id];
  const doing = !s && !tag && state ? all.filter(w => phase(book.value(w, state)) === 'doing').sort((a, b) => last(b) - last(a)).slice(0, 20) : [];
  const count = v => all.filter(w => book.value(w, state) === v).length, used = state ? options(state, all.map(w => book.value(w, state)).filter(Boolean)).filter(count) : [], none = state ? all.filter(w => book.value(w, state) === null).length : 0;
  return `${doing.length ? `<section><h2 class="h">${/책|소설/.test(db.f.kind) ? '이어 읽기' : db.f.kind === '게임' ? '이어 하기' : '이어보기'}</h2><div id="cont">${doing.map(w => { const g = link(w), n = book.value(w, num); return `<div class="ct" data-w="${esc(w.id)}"><button data-a="open" aria-label="${esc(w.f.title)} 열기">${cover(w, 'm')}</button><div><strong>${esc(w.f.title)}</strong><p class="soft">${num ? n === null ? '어디까지 봤나요?' : unit(num, n) + '까지' : esc(book.value(w, state))}</p><div class="row">${num ? `<button class="line" data-a="step" aria-label="${esc(w.f.title)} 한 ${esc(num.f.unit || '칸')} 올리기">+1${esc(num.f.unit || '')}</button>` : ''}${g ? `<a class="go" href="${esc(g.href)}" target="_blank" rel="noopener">${icon('go')}이어보기</a>` : ''}</div></div></div>`; }).join('')}</div></section>` : ''}
  <section>${all.length > 5 ? `<div class="bar"><div class="chips slide" role="group" aria-label="상태로 거르기"><button data-a="state" data-v="" aria-pressed="${!s}">전체 ${all.length}</button>${used.map(v => `<button data-a="state" data-v="${esc(v)}" aria-pressed="${s === v}">${esc(v)} ${count(v)}</button>`).join('')}${none && used.length ? `<button data-a="state" data-v="-" aria-pressed="${s === '-'}">미정 ${none}</button>` : ''}</div><select data-a="sort" aria-label="순서">${Object.entries(SORTS).filter(([k]) => k !== 'rate' || rate).map(([k, v]) => `<option value="${k}"${(ui.sort[db.id] || 'at') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}
  ${tag ? `<p style="margin-bottom:16px"><button class="line" data-a="untag">${esc(tag)} ${L.length}편 · 거르기 풀기</button></p>` : ''}
  ${L.length ? `<div id="grid">${L.map(w => { const r = book.value(w, rate); return `<button class="g" data-a="open" data-w="${esc(w.id)}">${cover(w)}${r !== null ? badge(rate, r) : ''}<strong>${esc(w.f.title)}</strong><small>${meta(w)}</small></button>`; }).join('')}</div>` : '<p class="empty soft">여기에 맞는 작품이 없어요.</p>'}</section>`;
}
const empty = db => { const first = !book.all().some(r => r.k === 'work'); return `<div class="empty"><h2>${first ? '어디서 보던 작품이든<br>한곳에 담고 이어보세요' : '첫 작품을 담아 보세요'}</h2><p class="soft">제목을 적거나, 웹툰 앱에서 복사한 공유 문구를 그대로 붙여넣으세요.</p><form data-f="quick"><input name="q" aria-label="제목이나 공유 문구" placeholder="제목 또는 공유 문구" autocomplete="off" maxlength="3000"><button class="main">담기</button></form><div class="row"><button class="text" data-a="many">여러 편 한꺼번에</button>${first ? `${book.get(EXAMPLE) ? '' : '<button class="text" data-a="example">예시 구경하기</button>'}<button class="text" data-a="restore">예전 기록 불러오기</button>` : ''}</div></div>`; };
const diary = db => { const L = book.works(db.id).flatMap(w => book.notes(w.id).map(n => ({ w, n }))).sort((a, b) => b.n.f.at - a.n.f.at); return L.length ? `<div>${L.slice(0, 300).map(({ w, n }) => `<button class="hit" data-a="open" data-w="${esc(w.id)}">${cover(w, 's')}<span><em>${esc(n.f.text)}</em><small>${esc(w.f.title)}${n.f.pos ? ' · ' + esc(n.f.pos) : ''} · ${day(n.f.at)}</small></span></button>`).join('')}</div>${L.length > 300 ? '<p class="soft" style="margin-top:16px">최근 300개만 보여요. 더 오래된 기록은 검색으로 찾을 수 있어요.</p>' : ''}` : '<div class="empty"><h2>한 줄 기록이 여기 모여요</h2><p class="soft">작품을 열고 기억에 남는 장면이나 생각을 한 줄 남겨 보세요.</p></div>'; };
const table = db => { const ps = book.props(db.id), cell = (w, p) => { const v = book.value(w, p); return v === null ? '' : isGrade(p) ? badge(p, v) : Array.isArray(v) ? v.map(x => '#' + esc(x)).join(' ') : v === true ? '✓' : p.f.type === 'number' ? unit(p, v) : p.f.type === 'url' ? esc(site(v)?.name || '') : esc(v); }; return `<div class="scroll"><table><thead><tr><th><button data-a="order" data-v="title">작품명</button></th>${ps.map(p => `<th>${isGrade(p) ? `<button data-a="order" data-v="rate">${esc(p.f.name)}</button>` : `<button disabled style="opacity:1">${esc(p.f.name)}</button>`}</th>`).join('')}</tr></thead><tbody>${pick(db).map(w => `<tr><td><button data-a="open" data-w="${esc(w.id)}">${esc(w.f.title)}</button></td>${ps.map(p => `<td>${cell(w, p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };

function cloud() {
  const d = app.drive, n = d.on ? app.pending() : 0, label = d.busy ? '백업 중' : !d.on ? '백업 켜기' : d.error || n ? '백업 필요' : '백업됨';
  return `<button id="cloud" data-a="cloud" class="${d.on && (d.error || n) && !d.busy ? 'alert' : ''}" aria-label="구글 드라이브 ${label}">${icon('cloud')}<span>${label}</span></button>`;
}
function banner() {
  const B = (t, a, b) => `<div id="banner" role="alert"><div class="wrap"><p>${t}</p><button data-a="${a}">${b}</button></div></div>`;
  if (app.trouble === 'save') return B('이 기기에 저장하지 못했어요. 창을 닫지 말고 저장 공간을 확인해 주세요.', 'retry', '다시 저장') ;
  if (app.trouble === 'memory') return B('이 창에는 기록을 저장할 수 없어요. 시크릿 창이 아닌 일반 창에서 열어 주세요.', 'file', '파일로 내보내기');
  if (app.trouble === 'legacy') return B('예전 기록을 자동으로 옮기지 못했어요. 예전 백업 파일이 있다면 불러와 주세요.', 'import', '파일 고르기');
  if (app.update) return B('새 버전이 준비됐어요. 기록은 그대로 남아요.', 'update', '업데이트');
  if (!app.drive.on && !app.store.temporary && !ui.later && book.all().filter(r => r.k === 'work' && !r.f.del && r.f.db !== EXAMPLE).length >= 5) return `<div id="banner"><div class="wrap"><p>지금 기록은 이 기기에만 있어요. 브라우저 데이터를 지우면 함께 사라져요.</p><button data-a="cloud">구글 드라이브에 백업</button><button data-a="later">나중에</button></div></div>`;
  return '';
}
export function drawHome() {
  const db = current(), dbs = book.dbs(), root = $('#app'), keep = {}; for (const id of ['dbs', 'cont']) keep[id] = $('#' + id)?.scrollLeft; const typed = $('[data-f=quick] input'), q = typed?.value, focus = document.activeElement === typed && typed, slide = $('.chips.slide')?.scrollLeft;
  const [c, i] = COLORS[db?.f.color] || COLORS.하늘; document.documentElement.style.setProperty('--c', c); document.documentElement.style.setProperty('--ci', i); $('meta[name=theme-color]').content = c;
  const v = db && view(db), works = db ? book.works(db.id) : [], state = db && book.role(db.id, 'state');
  const body = !db ? '<div class="empty"><h2>데이터베이스가 없어요</h2><p class="soft">웹툰, 책처럼 모으고 싶은 것을 골라 새로 만드세요.</p><p style="margin-top:18px"><button class="main" data-a="newdb">새로 만들기</button></p></div>' : !works.length ? empty(db) : { shelf, diary, table, tier: tierView, taste: tasteView }[v](db);
  root.innerHTML = `<header id="head"><div class="wrap"><div id="top"><b>취향곳간</b>${cloud()}<button class="ic" data-a="search" aria-label="전체 검색">${icon('search')}</button><button class="ic" data-a="settings" aria-label="설정">${icon('gear')}</button></div>
  <nav id="dbs" aria-label="데이터베이스">${dbs.map(d => `<button data-a="db" data-v="${esc(d.id)}" aria-current="${d === db}">${esc(d.f.name)} <small>${book.works(d.id).length || ''}</small></button>`).join('')}<button data-a="newdb" aria-label="새 데이터베이스">${icon('plus')}</button></nav>
  ${db ? `<div id="title"><div class="grow"><h1>${esc(db.f.name)} <button class="ic" data-a="dbset" aria-label="${esc(db.f.name)} 설정" style="display:inline-grid;vertical-align:middle">${icon('more')}</button></h1>${works.length ? `<p>${works.length}편${state && works.some(w => phase(book.value(w, state)) === 'want') ? ` · <button data-a="pick" style="padding:0 6px;min-height:32px;text-decoration:underline;text-underline-offset:4px;font-weight:600">오늘 뭐 ${/책|소설/.test(db.f.kind) ? '읽지' : db.f.kind === '게임' ? '하지' : '보지'}?</button>` : ''}</p>` : ''}</div>${works.length ? '<button class="add" data-a="add">+ 담기</button>' : ''}</div>` : ''}</div></header>
  ${banner()}${works.length ? `<div id="views"><div class="wrap" role="tablist">${Object.entries(VIEWS).map(([k, n]) => `<button role="tab" data-a="view" data-v="${k}" aria-selected="${k === v}">${n}</button>`).join('')}</div></div>` : ''}
  <main class="wrap">${body}</main><footer class="wrap"><a href="privacy.html">개인정보와 출처</a><a href="https://github.com/kuoree/gotgan/issues" target="_blank" rel="noopener">문의하기</a><span style="align-self:center">기록은 이 기기와 내 드라이브에만 저장돼요</span></footer>`;
  for (const id in keep) { const el = $('#' + id); if (el && keep[id]) el.scrollLeft = keep[id]; } if (slide) { const el = $('.chips.slide'); if (el) el.scrollLeft = slide; }
  const now = $('[data-f=quick] input'); if (now && q) now.value = q; if (now && focus) now.focus({ preventScroll: true }); paintCovers();
}
// 표지는 화면 가까이 왔을 때만 읽습니다.
const eye = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { eye.unobserve(e.target); loadCover(e.target); } }, { rootMargin: '400px' });
async function loadCover(el) { const src = await app.cover(el.dataset.cover); if (!src || !el.isConnected || $('img', el)) return; const img = new Image(); img.alt = ''; img.onload = () => el.append(img); img.src = src; }
export const paintCovers = (root = document) => { for (const el of $$('[data-cover]', root)) if (!$('img', el)) eye.observe(el); };

export async function pressCloud() {
  const d = app.drive; if (!d.on) return openBackup(); if (d.busy) return;
  const r = google_ready() ? await connectAndSync() : await runSync(); toast(r ? r.got ? '다른 기기의 기록을 합치고 백업했어요.' : '백업했어요.' : sayDrive(d.error), ...(d.error === 'blocked' || d.error === 'load' ? ['다른 방법', () => openBackup()] : []));
}
const google_ready = () => !!window.google?.accounts?.oauth2;

export function bindHome() {
  const root = $('#app');
  const act = {
    open: id => openWork(id), step: id => stepUp(id), add: () => openAdd(), many: () => openAdd('', true), search: openSearch, settings: openSettings, newdb: newDb, cloud: pressCloud, import: importFile,
    dbset: () => openDb(current().id), pick: () => openPick(current()), retry: () => app.retry(), update: () => app.update(), file: () => openSettings(), later: () => { ui.later = true; app.saveUi(); drawHome(); },
    restore: () => openBackup(true), example: () => { const undo = book.change(addExample); show(EXAMPLE, 'shelf'); scrollTo(0, 0); toast('예시를 넣었어요. 둘러보고 지워도 돼요.', '지우기', () => { undo(); show(book.dbs()[0]?.id || ''); }); }
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const a = b.dataset.a, db = current(), id = b.closest('[data-w]')?.dataset.w, v = b.dataset.v;
    if (act[a]) return act[a](id);
    if (a === 'db') { show(v); scrollTo(0, 0); $('#dbs [aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if (a === 'view') { ui.view[db.id] = v; delete ui.tags[db.id]; app.saveUi(); drawHome(); const top = $('#views').offsetTop; if (scrollY > top) scrollTo(0, top); }
    if (a === 'state') { ui.state[db.id] = v; app.saveUi(); drawHome(); } if (a === 'untag') { delete ui.tags[db.id]; drawHome(); } if (a === 'tag') { ui.tags[db.id] = v; ui.state[db.id] = ''; show(db.id, 'shelf'); scrollTo(0, 0); } if (a === 'order') { ui.sort[db.id] = ui.sort[db.id] === v ? 'at' : v; app.saveUi(); drawHome(); }
  });
  root.addEventListener('change', e => { const db = current(), k = e.target.dataset.a; if (k === 'sort') ui.sort[db.id] = e.target.value; else if (k === 'tier' || k === 'rate') ui[k][db.id] = e.target.value; else return; app.saveUi(); drawHome(); });
  root.addEventListener('submit', e => { if (e.target.dataset.f !== 'quick') return; e.preventDefault(); const i = e.target.elements.q, t = i.value; if (!t.trim()) return i.focus(); i.value = ''; quickAdd(t, current().id); });
  root.addEventListener('paste', e => { const t = e.clipboardData?.getData('text/plain') || ''; if (e.target.name === 'q' && /\n/.test(t.trim())) { e.preventDefault(); openAdd(t, t.trim().split(/\n/).length > 2 || /\t/.test(t)); } });
  bindTier(root);
}
