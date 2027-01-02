// 담기: 제목이나 공유 문구 하나로 끝나게. 더 적고 싶은 사람만 펼칩니다.
import { app } from '../app.js';
import { uid, fit, titleKey, safeUrl, phase } from '../model.js';
import { parseShare, parseLines, site } from '../share.js';
import { loadCatalog, search, people } from '../catalog.js';
import { readTable } from '../files.js';
import { $, $$, esc, sheet, toast, icon } from './dom.js';
import { current, show } from './home.js';
import { openWork } from './work.js';
import { field, readField, bindFields } from './fields.js';

const { book } = app;
export function findSame(db, title, url) { const k = titleKey(title), p = book.role(db, 'url'); return book.works(db).find(w => (k && titleKey(w.f.title) === k) || (url && p && book.value(w, p) === url)); }
// 링크의 종류와 맞는 데이터베이스를 고릅니다. 지금 보던 것이 맞으면 그대로 둡니다.
const suit = (kind, now) => !kind || book.get(now)?.f.kind === kind ? now : book.dbs().find(d => d.f.kind === kind)?.id || now;
function values(db, parsed, extra = {}) { const v = {}, put = (role, x) => { const p = book.role(db, role), y = p ? fit(p.f.type, x) : null; if (y !== null) v['v:' + p.id] = y; }; put('url', parsed.url); put('site', parsed.site); put('num', parsed.num); return { ...v, ...extra }; }
function save(db, items) { const t = Date.now(); let ids; const undo = book.change(put => { ids = items.map((x, i) => put(uid(), 'work', { db, title: x.title, at: t - i, del: 0, ...x.f })); }); app.keep(); app.backup(); return { ids, undo }; }
const done = (db, { ids, undo }, title) => { show(db, 'shelf'); toast(ids.length > 1 ? `${ids.length}편을 담았어요.` : `〈${title}〉 담았어요.`, '되돌리기', undo); };

export function quickAdd(text, dbId) { const p = parseShare(text), db = suit(p.kind, dbId); if (!p.title || findSame(db, p.title, p.url)) return openAdd(text); done(db, save(db, [{ title: p.title, f: values(db, p) }]), p.title); }

export function openAdd(text = '', many = false) {
  if (!book.dbs().length) return; let db = suit(text ? parseShare(text).kind : '', current().id), chosen = false, parsed = null, state = '', picked = null, rows = [], lines = [], bad = [];
  const d = sheet('담기', `<form autocomplete="off"><div class="seg" role="group"><button type="button" data-m="one">한 편</button><button type="button" data-m="many">여러 편</button></div>
  <div data-p="one"><label class="f"><span>제목 또는 공유 문구</span><textarea id="aQ" rows="1" maxlength="3000" style="min-height:52px" placeholder="예) 화산귀환, 또는 앱에서 복사한 공유 문구"></textarea></label><div class="row" style="margin-top:8px"><button type="button" class="line" data-paste hidden>붙여넣기</button><span id="aSee" class="small soft grow"></span></div><div id="aFind"></div></div>
  <div data-p="many"><label class="f"><span>한 줄에 한 작품씩</span><textarea id="aL" rows="7" placeholder="화산귀환&#10;어느 날 공주가 되었다&#10;엑셀 표나 공유 문구도 붙여넣을 수 있어요"></textarea></label><p id="aCount" class="small soft" style="margin-top:8px"></p></div>
  <div class="f"><b>담을 곳</b><div class="chips" id="aDb"></div></div><div class="f" id="aStBox"><b>상태</b><div class="chips" id="aSt"></div></div><details id="aMore"><summary>더 적기</summary><div id="aF"></div></details><div id="aSame"></div>
  <div class="foot"><button class="main" id="aGo">담기</button></div></form>`, { guard: () => !($('#aQ', d).value.trim() && $('#aQ', d).value !== text || $('#aL', d).value.trim()) || confirm('적던 내용을 지우고 닫을까요?') });
  const q = $('#aQ', d), L = $('#aL', d), go = $('#aGo', d);
  const paintDb = () => { $('#aDb', d).innerHTML = book.dbs().map(x => `<button type="button" data-db="${esc(x.id)}" aria-pressed="${x.id === db}">${esc(x.f.name)}</button>`).join(''); const s = book.role(db, 'state'); $('#aStBox', d).hidden = !s; $('#aSt', d).innerHTML = s ? (s.f.options || []).map(o => `<button type="button" data-st="${esc(o)}" aria-pressed="${o === state}">${esc(o)}</button>`).join('') : ''; $('#aF', d).innerHTML = book.props(db).filter(p => !['state', 'url', 'site'].includes(p.f.role)).map(p => field(p, null, book, db)).join(''); };
  const setDb = id => { if (id === db) return; const old = book.role(db, 'state')?.f.options || [], ph = phase(state); db = id; const next = book.role(db, 'state')?.f.options || []; state = next.includes(state) ? state : old.includes(state) ? next.find(o => phase(o) === ph) || '' : ''; paintDb(); fill(); };
  const fill = () => { if (!picked && parsed?.num == null) return; const set = (role, v) => { const p = book.role(db, role), el = p && $(`[data-v="${CSS.escape(p.id)}"]`, d); if (el && v && !el.value) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } }; if (picked) { set('by', people(picked)); set('genre', picked.genre); } set('num', parsed?.num); };
  const paint = () => {
    if (many) { const table = /\t/.test(L.value) && !/https?:/.test(L.value) ? readTable(book, db, L.value) : null; bad = table?.bad || []; const all = table ? table.items : parseLines(L.value).map(p => ({ title: p.title, url: p.url, f: values(db, p) })), seen = new Set(); lines = all.filter(x => { const k = titleKey(x.title); if (!x.title || seen.has(k) || findSame(db, x.title, x.url)) return false; seen.add(k); return true; }).slice(0, 2000); const skip = all.length - lines.length, blank = all.filter(x => !x.title).length; $('#aCount', d).textContent = all.length ? [`${lines.length}편을 담아요`, skip - blank > 0 && `이미 있는 ${skip - blank}편은 빼요`, blank && `제목이 없는 링크 ${blank}개는 빼요`, bad.length && `읽지 못한 값 ${bad.length}개는 비워 둬요 (${bad.slice(0, 2).join(', ')})`].filter(Boolean).join(' · ') : ''; go.disabled = !lines.length; go.textContent = lines.length ? `${lines.length}편 담기` : '담기'; $('#aSame', d).innerHTML = ''; return; }
    parsed = parseShare(q.value); if (parsed.kind && !chosen) setDb(suit(parsed.kind, db));
    $('#aSee', d).textContent = parsed.url ? parsed.title ? `${parsed.site} · 〈${parsed.title}〉${parsed.num != null ? ` · ${parsed.num}화` : ''}` : `${parsed.site} 링크는 담아 뒀어요. 제목을 앞에 적어 주세요.` : '';
    const same = (parsed.title || parsed.url) && findSame(db, parsed.title, parsed.url); $('#aSame', d).innerHTML = same ? `<div class="note warn row"><span class="grow">〈${esc(same.f.title)}〉은 이미 담았어요.</span><button type="button" class="line" data-open="${esc(same.id)}">열어 보기</button></div>` : ''; go.disabled = !parsed.title; go.textContent = same ? '그래도 따로 담기' : '담기'; fill(); find();
  };
  // 만화규장각 목록에서 찾기. 웹툰을 담을 때만, 목록이 준비돼 있을 때만 보입니다.
  let run = 0; const find = async () => { const me = ++run, box = $('#aFind', d), t = parsed.title; if (book.get(db).f.kind !== '웹툰' || t.length < 2 || picked?.title === t) { box.innerHTML = ''; return; } await new Promise(ok => setTimeout(ok, 150)); if (me !== run) return; const list = await loadCatalog(); if (me !== run || !d.isConnected) return; rows = search(list, t); box.innerHTML = rows.length ? `<div class="find">${rows.map((r, i) => `<button type="button" data-row="${i}"><strong>${esc(r.title)}</strong><small>${esc([people(r), r.genre, r.sites.slice(0, 3).join(', ')].filter(Boolean).join(' · '))}</small></button>`).join('')}<p>작품 정보: 한국만화영상진흥원 만화규장각</p></div>` : ''; };
  const mode = m => { many = m; for (const b of $$('.seg button', d)) b.setAttribute('aria-pressed', (b.dataset.m === 'many') === m); $('[data-p=one]', d).hidden = m; $('[data-p=many]', d).hidden = !m; $('#aMore', d).hidden = m; paint(); (m ? L : q).focus(); };
  q.value = many ? '' : text; L.value = many ? text : ''; paintDb(); bindFields(d, book, () => db); mode(many); if (navigator.clipboard?.readText) $('[data-paste]', d).hidden = false;
  q.oninput = () => { if (picked && !q.value.includes(picked.title)) picked = null; paint(); }; L.oninput = paint; q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) go.click(); } };
  d.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.m) return mode(s.m === 'many'); if (s.db) { chosen = true; setDb(s.db); return paint(); } if (s.st !== undefined) { state = state === s.st ? '' : s.st; return paintSt(); }
    if (s.row) { picked = rows[s.row]; const url = parsed.url; q.value = picked.title + (url ? '\n' + url : ''); $('#aFind', d).innerHTML = ''; fill(); paint(); return q.focus(); } if (s.open) { d.close(); return openWork(s.open); }
    if (s.paste !== undefined) try { const t = await navigator.clipboard.readText(); if (!t.trim()) return toast('복사한 내용이 없어요.'); if (many) L.value = t; else q.value = t; paint(); } catch { toast('붙여넣기를 허용하지 않았어요. 입력 칸을 길게 눌러 붙여넣어 주세요.'); }
  });
  const paintSt = () => { for (const b of $$('[data-st]', d)) b.setAttribute('aria-pressed', b.dataset.st === state); };
  $('form', d).onsubmit = e => {
    e.preventDefault(); const st = book.role(db, 'state'), base = st && state ? { ['v:' + st.id]: state } : {};
    if (many) { if (!lines.length) return; const r = save(db, lines.map(x => ({ title: x.title, f: { ...x.f, ...(Object.keys(x.f).includes('v:' + st?.id) ? {} : base) } }))); d.close(); return done(db, r, lines[0].title); }
    if (!parsed?.title) return q.focus(); const more = {}; for (const el of $$('#aF [data-v]', d)) { const p = book.get(el.dataset.v), v = readField(p, el); if (v !== null) more['v:' + p.id] = v; }
    const sitep = book.role(db, 'site'), f = { ...values(db, parsed), ...(picked?.sites.length === 1 && !parsed.site && sitep ? { ['v:' + sitep.id]: picked.sites[0] } : {}), ...base, ...more }, r = save(db, [{ title: parsed.title, f }]); d.close(); done(db, r, parsed.title);
  };
}
