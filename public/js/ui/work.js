// 작품 창: 고치면 바로 저장됩니다.
import { app } from '../app.js';
import { uid, clip, fit, phase } from '../model.js';
import { site, parseShare } from '../share.js';
import { shrink } from '../covers.js';
import { $, esc, icon, sheet, cover, toast, day } from './dom.js';
import { field, readField, fieldOk, bindFields } from './fields.js';
import { paintCovers } from './home.js';
const { book } = app;
const where = w => { const n = book.role(w.f.db, 'num'), v = book.value(w, n), s = book.value(w, book.role(w.f.db, 'state')); return v !== null ? `${v}${n.f.unit || ''}` : s || ''; };
// +1을 누르면 진도를 올리고, 아직 '보고 싶음'이면 '보는 중'으로 바꿉니다.
function step(w, by) { const n = book.role(w.f.db, 'num'), s = book.role(w.f.db, 'state'), v = Math.max(0, (book.value(w, n) || 0) + by), f = { ['v:' + n.id]: v, ed: Date.now() }, st = book.value(w, s), doing = s?.f.options?.find(o => phase(o) === 'doing'); if (by > 0 && doing && (!st || phase(st) === 'want')) f['v:' + s.id] = doing; return book.change(put => put(w.id, 'work', f)); }
export function stepUp(id) { const w = book.get(id), undo = step(w, 1), n = book.role(w.f.db, 'num'); app.backup(); toast(`${w.f.title} · ${book.value(book.get(id), n)}${n.f.unit || ''}`, '되돌리기', undo); }
export function begin(id) { const w = book.get(id), s = book.role(w.f.db, 'state'), o = s?.f.options?.find(x => phase(x) === 'doing'); if (o) { const undo = book.change(put => put(id, 'work', { ['v:' + s.id]: o, ed: Date.now() })); app.backup(); toast(`〈${w.f.title}〉 ${o}`, '되돌리기', undo); } }

export function openWork(id) {
  const first = book.get(id); if (!first || first.f.del) return; const db = first.f.db, now = () => book.get(id), props = book.props(db), by = r => book.role(db, r), TOP = ['state', 'rate', 'num'], top = TOP.map(by).filter(Boolean), rest = props.filter(p => !top.includes(p) && p.f.role !== 'url'), url = by('url');
  let touched = false; const save = f => { const a = book.get(id); if (!a || a.f.del) return; touched = true; book.change(put => put(id, 'work', { ...f, ed: Date.now() })); };
  const d = sheet('작품', `<div class="hero"><button type="button" data-cv aria-label="표지 바꾸기"></button><div><textarea id="wT" rows="1" maxlength="200" aria-label="작품명">${esc(first.f.title)}</textarea><div id="wGo"></div></div></div>
  ${top.map(p => p.f.role === 'num' ? `<div class="f"><b>${esc(p.f.name)}</b><div class="step"><button type="button" class="line" data-step="-1" aria-label="하나 내리기">−</button><input data-v="${esc(p.id)}" inputmode="decimal" aria-label="${esc(p.f.name)}" value="${book.value(first, p) ?? ''}" placeholder="0"><span>${esc(p.f.unit || '')}</span><button type="button" class="line" data-step="1" aria-label="하나 올리기">+1</button></div></div>` : field(p, book.value(first, p), book, db)).join('')}
  <div class="f"><label><span style="display:block;font-weight:700;margin-bottom:7px">한 줄 기록</span><input id="wN" maxlength="500" placeholder="기억에 남는 장면이나 생각" autocomplete="off"></label><div class="row" style="margin-top:8px"><button type="button" class="line" data-note>남기기</button></div><ul class="notes" id="wL"></ul></div>
  <details${rest.some(p => book.value(first, p) !== null) || !top.length ? ' open' : ''}><summary>작품 정보</summary>${rest.map(p => field(p, book.value(first, p), book, db)).join('')}${url ? field(url, book.value(first, url), book, db) : ''}${book.dbs().length > 1 ? `<label class="f"><span>담긴 곳</span><select id="wD">${book.dbs().map(x => `<option value="${esc(x.id)}"${x.id === db ? ' selected' : ''}>${esc(x.f.name)}</option>`).join('')}</select></label>` : ''}<p class="soft small" style="margin-top:16px">${day(first.f.at)}에 담음</p><p style="margin-top:8px"><button type="button" class="line bad" data-del>휴지통으로</button></p></details><input type="file" id="wF" accept="image/*" hidden>`, { cls: 'work full', onclose: () => { removeEventListener('visibilitychange', away); flush(); if (touched) app.backup(); } });
  const away = () => { if (document.hidden) flush(); }; addEventListener('visibilitychange', away);
  const title = $('#wT', d), bad = new Set();
  const paint = () => { const w = now(); if (!w || w.f.del) return d.close(); const v = url && book.value(w, url), s = v && site(v); $('[data-cv]', d).innerHTML = cover(w); paintCovers(d); $('#wGo', d).innerHTML = s ? `<a class="go" href="${esc(v)}" target="_blank" rel="noopener">${icon('go')}${esc(s.name)}에서 이어보기</a>` : ''; $('#wL', d).innerHTML = book.notes(id).map(n => `<li><div><small>${[n.f.pos, day(n.f.at)].filter(Boolean).map(esc).join(' · ')}</small>${esc(n.f.text)}</div><button type="button" class="ic" data-edit="${esc(n.id)}" aria-label="이 기록 고치기">${icon('more')}</button></li>`).join(''); }; paint();
  // 글자를 칠 때마다 저장하지 않고 잠깐 쉴 때 모아서 저장합니다.
  const draft = new Map(); let timer; const flush = () => { clearTimeout(timer); const f = {}; for (const [el, p] of draft) { if (!fieldOk(p, el)) continue; const v = readField(p, el); if (JSON.stringify(v) !== JSON.stringify(book.value(now(), p))) f['v:' + p.id] = v; } draft.clear(); const t = clip(title.value.replace(/\s+/g, ' '), 200); if (t && t !== now().f.title) f.title = t; if (Object.keys(f).length) { save(f); paint(); } };
  const soon = () => { clearTimeout(timer); timer = setTimeout(flush, 500); };
  bindFields(d, book, () => db, (el, end) => {
    const p = book.get(el.dataset.v); if (p.f.role === 'url' && end && el.value.trim()) { const u = parseShare(el.value).url; if (u) { el.value = u; const sp = by('site'), se = sp && $(`[data-v="${CSS.escape(sp.id)}"]`, d); if (se && !se.value && site(u).known) { se.value = site(u).name; draft.set(se, sp); } } }
    const ok = fieldOk(p, el); el.setAttribute('aria-invalid', !ok); if (!ok) { if (end && !bad.has(el)) { bad.add(el); toast(`${p.f.name}에 맞지 않는 값이라 저장하지 않았어요.`); } return; } bad.delete(el); draft.set(el, p); end ? flush() : soon();
  });
  title.oninput = soon; title.onblur = () => { flush(); title.value = now()?.f.title || ''; }; title.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); title.blur(); } };
  const note = () => { const i = $('#wN', d), text = clip(i.value, 500); if (!text) return i.focus(); flush(); touched = true; book.change(put => { put(uid(), 'note', { work: id, text, pos: where(now()), at: Date.now(), del: 0 }); put(id, 'work', { ed: Date.now() }); }); i.value = ''; paint(); app.backup(); };
  $('#wN', d).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); note(); } };
  const setCover = async f => { try { const key = await app.addCover(await shrink(f)); save({ cover: key }); paint(); } catch { toast('이 이미지는 열 수 없어요. 30MB 이하의 사진을 골라 주세요.'); } };
  $('#wF', d).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) setCover(f); }; d.addEventListener('paste', e => { const f = [...e.clipboardData?.files || []].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); setCover(f); } });
  const move = $('#wD', d); if (move) move.onchange = () => {
    flush(); const w = now(), to = move.value, f = { db: to, ed: Date.now() }, lost = [];
    for (const p of props) { const v = book.value(w, p); if (v === null) continue; f['v:' + p.id] = null; const q = (p.f.role && book.role(to, p.f.role)) || book.props(to).find(x => x.f.name === p.f.name), x = q ? q.f.type === 'select' && p.f.role === 'state' ? (q.f.options || []).find(o => phase(o) === phase(v)) ?? null : fit(q.f.type, v) : null; if (x !== null) f['v:' + q.id] = x; else lost.push(p.f.name); }
    if (lost.length && !confirm(`${book.get(to).f.name}에는 맞는 칸이 없어서 이 내용은 빠져요.\n${lost.join(', ')}\n\n그래도 옮길까요?`)) { move.value = db; return; } const undo = book.change(put => put(id, 'work', f)); touched = true; d.close(); toast(`〈${w.f.title}〉 ${book.get(to).f.name}(으)로 옮겼어요.`, '되돌리기', undo);
  };
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.step) { flush(); step(now(), +b.dataset.step); touched = true; $(`[data-v="${CSS.escape(by('num').id)}"]`, d).value = book.value(now(), by('num')); const s = by('state'); if (s) for (const c of d.querySelectorAll(`[data-one="${CSS.escape(s.id)}"] button`)) c.setAttribute('aria-pressed', c.dataset.o === book.value(now(), s)); }
    if (b.dataset.note !== undefined) note();
    if (b.dataset.cv !== undefined) { if (!now().f.cover) return $('#wF', d).click(); const m = sheet('표지', '<div class="row"><button class="line" data-x="new">다른 이미지</button><button class="line bad" data-x="del">표지 빼기</button></div>'); m.onclick = x => { const a = x.target.dataset.x; if (!a) return; m.close(); if (a === 'new') $('#wF', d).click(); else { save({ cover: null }); paint(); } }; }
    if (b.dataset.edit) { const n = book.get(b.dataset.edit), m = sheet('한 줄 기록', `<textarea maxlength="500" aria-label="기록">${esc(n.f.text)}</textarea><div class="foot"><button class="line bad" data-x="del">지우기</button><button class="main" data-x="ok">저장</button></div>`); m.addEventListener('click', x => { const a = x.target.dataset?.x; if (!a) return; const t = clip($('textarea', m).value, 500); if (a === 'ok' && !t) return; const undo = book.change(put => put(n.id, 'note', a === 'ok' ? { text: t } : { del: 1 })); touched = true; m.close(); paint(); if (a === 'del') toast('기록을 지웠어요.', '되돌리기', () => { undo(); if (d.isConnected) paint(); }); }); }
    if (b.dataset.del !== undefined) { const t = now().f.title; flush(); d.close(); const undo = book.change(put => put(id, 'work', { del: 1 })); app.backup(); toast(`〈${t}〉 휴지통으로 옮겼어요.`, '되돌리기', undo); }
  });
}

