// 티어: 끌어서 옮기거나, 눌러서 줄을 고릅니다.
import { app } from '../app.js';
import { isGrade, options } from '../model.js';
import { $, $$, esc, cover, rampOf, sheet, toast, icon } from './dom.js';
import { current } from './home.js';
import { openWork } from './work.js';
import { newTier } from './settings.js';
import { shareTier } from './image.js';
const { book, ui } = app;
const usable = db => book.props(db.id).filter(p => p.f.type === 'stars' || p.f.type === 'select');
const axis = db => usable(db).find(p => p.id === ui.tier[db.id]) || book.rate(db.id) || usable(db)[0];
function lanes(db, p) { const W = book.works(db.id), o = options(p, W.map(w => book.value(w, p)).filter(v => v !== null)); return [...o.map(v => ({ v, name: p.f.type === 'stars' ? '★ ' + v : v, works: W.filter(w => book.value(w, p) === v) })), { v: null, name: '아직', works: W.filter(w => book.value(w, p) === null) }]; }
export function tierView(db) {
  const p = axis(db); if (!p) return '<div class="empty"><h2>무엇으로 줄 세울까요?</h2><p class="soft">S부터 D까지, 또는 원하는 이름으로 줄을 만들 수 있어요.</p><p style="margin-top:18px"><button class="main" data-t="new">기준 만들기</button></p></div>';
  return `<div class="bar"><select data-a="tier" aria-label="줄 세우는 기준">${usable(db).map(x => `<option value="${esc(x.id)}"${x === p ? ' selected' : ''}>${esc(x.f.name)}</option>`).join('')}</select><button class="line" data-t="new">+ 새 기준</button><span class="grow"></span><button class="line row" data-t="image">${icon('share')}이미지로 저장</button></div>
  ${lanes(db, p).filter(l => l.v !== null || l.works.length).map(l => { const [b, f] = l.v === null ? ['var(--line)', 'var(--ink)'] : isGrade(p) ? rampOf(p, l.v) : ['var(--c)', 'var(--ci)']; return `<div class="tr"><h3 class="${l.name.length > 4 ? 'lg' : ''}" style="background:${b};color:${f}">${esc(l.name)}<small>${l.works.length}편</small></h3><div class="tz" data-lane="${l.v === null ? '' : esc(l.v)}">${l.works.slice(0, 200).map(w => `<button class="k" data-k="${esc(w.id)}" aria-label="${esc(w.f.title)}" title="${esc(w.f.title)}">${cover(w)}</button>`).join('')}${l.works.length > 200 ? `<span class="soft small">외 ${l.works.length - 200}편</span>` : ''}</div></div>`; }).join('')}<p class="soft small" style="margin-top:14px">표지를 누르거나 끌어서 옮겨요. 폰에서는 길게 누른 뒤 끌면 돼요.</p>`;
}
function put(id, lane) { const p = axis(current()), w = book.get(id), v = lane === '' ? null : p.f.type === 'stars' ? +lane : lane; if (book.value(w, p) === v) return; const undo = book.change(x => x(id, 'work', { ['v:' + p.id]: v })); app.backup(); toast(`〈${w.f.title}〉 ${v === null ? '아직' : p.f.type === 'stars' ? '★ ' + v : v}`, '되돌리기', undo); }
function choose(id) { const db = current(), p = axis(db), w = book.get(id), d = sheet(w.f.title, `<div class="chips">${lanes(db, p).map(l => `<button data-l="${l.v === null ? '' : esc(l.v)}" aria-pressed="${book.value(w, p) === l.v}">${esc(l.name)}</button>`).join('')}</div><p style="margin-top:20px"><button class="line" data-l="@open">작품 열기</button></p>`); d.addEventListener('click', e => { const l = e.target.closest('[data-l]')?.dataset.l; if (l === undefined) return; d.close(); l === '@open' ? openWork(id) : put(id, l); }); }
export function bindTier(root) {
  let g = null, skip = false; const clear = () => { clearTimeout(g?.timer); g?.ghost?.remove(); g?.el.classList.remove('lift'); $$('.tz.over').forEach(z => z.classList.remove('over')); cancelAnimationFrame(g?.frame); g = null; };
  const lift = () => { g.on = true; g.ghost = document.createElement('div'); g.ghost.id = 'ghost'; g.ghost.append(g.el.firstElementChild.cloneNode(true)); document.body.append(g.ghost); g.el.classList.add('lift'); navigator.vibrate?.(10); move(); roll(); };
  const move = () => { g.ghost.style.left = g.x - 40 + 'px'; g.ghost.style.top = g.y - 64 + 'px'; const z = document.elementFromPoint(g.x, g.y)?.closest('.tz'); if (z !== g.zone) { g.zone?.classList.remove('over'); z?.classList.add('over'); g.zone = z; } };
  const roll = () => { if (!g?.on) return; const edge = g.y < 110 ? -9 : g.y > innerHeight - 90 ? 9 : 0; if (edge) { scrollBy(0, edge); move(); } g.frame = requestAnimationFrame(roll); };
  root.addEventListener('pointerdown', e => { const el = e.target.closest('.k'); if (!el || e.button || g) return; g = { el, id: el.dataset.k, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse', pid: e.pointerId }; if (g.touch) g.timer = setTimeout(lift, 320); });
  addEventListener('pointermove', e => { if (!g || e.pointerId !== g.pid) return; g.x = e.clientX; g.y = e.clientY; const far = Math.hypot(g.x - g.sx, g.y - g.sy); if (g.on) move(); else if (g.touch) { if (far > 9) clear(); } else if (far > 6) lift(); });
  addEventListener('pointerup', e => { if (!g || e.pointerId !== g.pid) return; const { on, zone, id } = g; clear(); if (on) { skip = true; setTimeout(() => { skip = false; }); if (zone) put(id, zone.dataset.lane); } });
  addEventListener('pointercancel', clear); root.addEventListener('touchmove', e => { if (g?.on) e.preventDefault(); }, { passive: false }); root.addEventListener('contextmenu', e => { if (e.target.closest('.k')) e.preventDefault(); }); root.addEventListener('dragstart', e => { if (e.target.closest('.k')) e.preventDefault(); });
  root.addEventListener('click', e => { const k = e.target.closest('.k'), t = e.target.closest('[data-t]')?.dataset.t; if (k && !skip) choose(k.dataset.k); if (t === 'new') newTier(current()); if (t === 'image') { const db = current(), p = axis(db); shareTier(db, p, lanes(db, p)); } });
}
