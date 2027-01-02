// 화면을 만드는 작은 도구들.
import { COLORS } from '../templates.js';
export const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PATHS = { plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM16 16l4.500 4.500', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z', cloud: 'M7 18a4 4 0 0 1-.5-7.970A6 6 0 0 1 18 9.500 4.300 4.300 0 0 1 17.500 18z', more: 'M5 12h.01M12 12h.01M19 12h.01', up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', go: 'M8 5l11 7-11 7z', share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6', filter: 'M4 6h16M7 12h10M10 18h4' };
export const icon = n => `<svg class="i${n === 'go' ? ' fill' : n === 'more' ? ' dots' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

// 알림. 열린 창이 있으면 그 안으로 옮겨야 눌립니다.
let timer; const host = () => $$('dialog[open]').at(-1) || document.body;
export function toast(text, action, run) {
  const t = $('#toast'); clearTimeout(timer); host().append(t); t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`; t.hidden = false;
  if (action) $('button', t).onclick = () => { t.hidden = true; run(); }; timer = setTimeout(() => { t.hidden = true; }, action ? 8000 : 3500);
}
// 창 하나. 바깥을 누르거나 뒤로 가면 닫힙니다. guard가 거짓이면 닫지 않습니다.
export function sheet(title, body, { cls = '', guard, onclose } = {}) {
  const d = document.createElement('dialog'); d.className = 'sheet ' + cls; d.setAttribute('aria-label', title);
  d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="ic" data-close aria-label="닫기">${icon('x')}</button></header><div class="body">${body}</div>`;
  const back = document.activeElement, shut = () => { if (!guard || guard()) d.close(); };
  d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); shut(); });
  d.addEventListener('close', () => { const t = $('#toast', d); if (t) host().append(t); d.remove(); onclose?.(); if (back?.isConnected) back.focus({ preventScroll: true }); });
  let down; d.addEventListener('pointerdown', e => { down = e.target === d; }); d.addEventListener('click', e => { if (e.target.closest('[data-close]') || (e.target === d && down)) shut(); });
  document.body.append(d); d.showModal(); d.shut = shut; return d;
}
const SHADES = Object.values(COLORS).slice(0, 7);
export const shade = t => SHADES[[...String(t)].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % SHADES.length];
// 표지가 없으면 제목으로 만든 색깔 표지를 씁니다.
export const cover = (w, cls = '') => { const [b, f] = shade(w.f.title); return `<span class="cv ${cls}" style="--b:${b};--f:${f}"${w.f.cover ? ` data-cover="${esc(w.f.cover)}"` : ''}><span>${esc(w.f.title)}</span></span>`; };
const RAMP = [['#e5304b', '#fff'], ['#ff8a4c', '#2b0a02'], ['#ffc64a', '#3a2400'], ['#69c995', '#04270f'], ['#78bdf0', '#04233a'], ['#a9b4c6', '#101a2b'], ['#cfd2d8', '#22242a']];
export const rampOf = (p, v) => { const o = p.f.type === 'stars' ? [5, 4, 3, 2, 1] : p.f.options || [], i = Math.max(0, o.indexOf(v)); return RAMP[o.length <= RAMP.length ? i : Math.round(i * (RAMP.length - 1) / (o.length - 1))]; };
export const badge = (p, v) => { const [b, f] = rampOf(p, v); return `<span class="bd" style="background:${b};color:${f}">${p.f.type === 'stars' ? `<span aria-label="별점 ${v}점">★ ${v}</span>` : esc(v)}</span>`; };
export const unit = (p, v) => `${Number(v).toLocaleString()}${esc(p?.f.unit || '')}`;
export const day = t => { const d = new Date(t); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };
export const ago = t => { const m = Math.floor((Date.now() - t) / 6e4); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : m < 43200 ? Math.floor(m / 1440) + '일 전' : day(t); };
export function download(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); }
export const fileName = s => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || '취향곳간';
