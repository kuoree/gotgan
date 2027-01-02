// 칸 하나를 입력하는 모양. 담기 창과 작품 창에서 같이 씁니다.
import { fit, options, words } from '../model.js';
import { esc, $, $$ } from './dom.js';
const usedIn = (book, db, p) => { const n = new Map(); for (const w of book.works(db)) for (const v of [].concat(book.value(w, p) ?? [])) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
export function field(p, v, book, db) {
  const id = `data-v="${esc(p.id)}"`, name = esc(p.f.name), head = `<span>${name}${p.f.unit ? ` <small>(${esc(p.f.unit)})</small>` : ''}</span>`, type = p.f.type;
  if (type === 'stars') return `<div class="f"><b>${name}</b><input type="hidden" ${id} value="${v ?? ''}"><div class="stars" data-stars="${esc(p.id)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" class="${n <= v ? 'on' : ''}" aria-label="${n}점" aria-pressed="${n === v}">★</button>`).join('')}</div></div>`;
  if (type === 'select') { const o = options(p, v ? [v] : []); return `<div class="f"><b>${name}</b><input type="hidden" ${id} value="${esc(v ?? '')}"><div class="chips" data-one="${esc(p.id)}">${o.map(x => `<button type="button" data-o="${esc(x)}" aria-pressed="${x === v}">${esc(x)}</button>`).join('') || '<span class="soft small">데이터베이스 설정에서 고를 것을 추가하세요.</span>'}</div></div>`; }
  if (type === 'multi') { const o = [...new Set([...(v || []), ...usedIn(book, db, p), ...(p.f.options || [])])].slice(0, 18); return `<div class="f"><label><span style="display:block;font-weight:700;margin-bottom:7px">${name}</span><input ${id} value="${esc((v || []).join(', '))}" placeholder="쉼표로 나눠 적기" autocomplete="off"></label>${o.length ? `<div class="chips" style="margin-top:8px" data-many="${esc(p.id)}">${o.map(x => `<button type="button" data-o="${esc(x)}" aria-pressed="${(v || []).includes(x)}">${esc(x)}</button>`).join('')}</div>` : ''}</div>`; }
  if (type === 'check') return `<label class="f row"><input type="checkbox" ${id}${v ? ' checked' : ''}><b>${name}</b></label>`;
  if (type === 'long') return `<label class="f">${head}<textarea ${id} maxlength="8000">${esc(v ?? '')}</textarea></label>`;
  return `<label class="f">${head}<input ${id} ${{ number: 'type="text" inputmode="decimal"', date: 'type="date"', url: 'type="text" inputmode="url" placeholder="https://"' }[type] || 'type="text" maxlength="300"'} value="${esc(v ?? '')}" autocomplete="off"></label>`;
}
export const readField = (p, el) => fit(p.f.type, el.type === 'checkbox' ? el.checked : el.value);
export const fieldOk = (p, el) => el.type === 'checkbox' || !el.value.trim() || readField(p, el) !== null;
export function bindFields(root, book, db, changed = () => {}) {
  const box = k => $(`[data-v="${CSS.escape(k)}"]`, root);
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-n],[data-o]'); if (!b) return; const s = b.closest('[data-stars],[data-one],[data-many]'); if (!s) return; const { stars, one, many } = s.dataset, el = box(stars || one || many);
    if (many) { const L = words(el.value), x = b.dataset.o; el.value = (L.includes(x) ? L.filter(y => y !== x) : [...L, x]).join(', '); } else { const x = stars ? b.dataset.n : b.dataset.o; el.value = el.value === x ? '' : x; }
    paint(s, el); changed(el, true);
  });
  const paint = (s, el) => { const L = s.dataset.many ? words(el.value) : [el.value]; for (const b of $$('button', s)) { const x = b.dataset.n || b.dataset.o; b.setAttribute('aria-pressed', L.includes(x)); if (b.dataset.n) b.classList.toggle('on', +x <= +el.value); } };
  root.addEventListener('input', e => { const el = e.target.closest('[data-v]'); if (!el) return; const s = $(`[data-many="${CSS.escape(el.dataset.v)}"]`, root); if (s) paint(s, el); changed(el, false); });
  root.addEventListener('change', e => { const el = e.target.closest('[data-v]'); if (el) changed(el, true); });
}
