// 취향 보기와 '오늘 뭐 보지?'
import { app } from '../app.js';
import { taste } from '../taste.js';
import { isGrade, options } from '../model.js';
import { $, esc, badge, cover, sheet, icon } from './dom.js';
import { openWork, begin } from './work.js';
import { shareTaste } from './image.js';
import { paintCovers } from './home.js';
const { book, ui } = app;
const axis = db => book.props(db.id).find(p => p.id === ui.rate[db.id] && isGrade(p)) || book.rate(db.id);
export const headline = m => m.pairs.length ? m.pairs[0].k.split(' × ') : m.love.slice(0, 3).map(x => x.k);
export function tasteView(db) {
  const rate = axis(db), all = book.props(db.id).filter(isGrade), m = taste(book, db.id, rate), n = m.rated.length;
  if (!m.enough) return `<div class="empty"><h2>${rate ? `별점을 ${3 - n}편만 더 매기면<br>취향이 보여요` : '점수 칸이 있어야 취향이 보여요'}</h2><p class="soft">${rate ? '높은 점수를 준 작품에 어떤 키워드가 많은지 찾아드려요.' : '티어 탭에서 기준을 하나 만들어 보세요.'}</p><p style="margin-top:18px"><button class="main" data-a="view" data-v="tier">티어에서 매기기</button></p></div>`;
  const high = rate.f.type === 'stars' ? '별 4개 이상' : `${options(rate)[Math.max(1, Math.round(rate.f.options.length / 3)) - 1]} 이상`, H = headline(m);
  const row = (x, lo) => `<div class="bw${lo ? ' lo' : ''}">${x.k.includes(' × ') ? `<strong>${esc(x.k)}</strong>` : `<button data-a="tag" data-v="${esc(x.k)}">${esc(x.k)}</button>`}<i style="width:${Math.round(x.p * 100)}%"></i><small>${x.n}편 중 ${x.h}</small></div>`, box = (t, L, lo) => L.length ? `<section><h2 class="h">${t}</h2>${L.map(x => row(x, lo)).join('')}</section>` : '';
  const dist = options(rate).map(v => [v, m.rated.filter(w => book.value(w, rate) === v).length]), top = Math.max(...dist.map(x => x[1]), 1);
  return `<p class="say">${H.length ? `${H.map(k => `<mark>${esc(k)}</mark>`).join(m.pairs.length ? ' × ' : ' ')}에 약하시네요` : '아직 뚜렷하게 좋아하는 키워드가 없어요'}</p>
  <div class="row" style="margin-top:14px"><p class="soft grow" style="flex-basis:240px">평가한 ${n}편 중 ${m.high.length}편에 ${esc(high)}을 줬어요.${m.sure ? '' : ' 아직 작품이 적어서 결과가 쉽게 바뀔 수 있어요.'}</p>${all.length > 1 ? `<select data-a="rate" aria-label="평가 기준" style="width:auto">${all.map(p => `<option value="${esc(p.id)}"${p === rate ? ' selected' : ''}>${esc(p.f.name)}</option>`).join('')}</select>` : ''}<button class="line row" data-taste>${icon('share')}이미지로 저장</button></div>
  <div class="two">${box('좋아하는 키워드', m.love.slice(0, 7))}${box('좋아하는 조합', m.pairs.slice(0, 5))}${box('믿고 보는 이름', m.makers.slice(0, 5))}${box('자주 봐도 점수는 짠 키워드', m.cold.slice(0, 5), true)}<section><h2 class="h">점수 분포</h2>${dist.filter(x => x[1]).map(([v, c]) => `<div class="bw"><span>${badge(rate, v)}</span><i style="width:${c / top * 100}%"></i><small>${c}편</small></div>`).join('')}</section></div>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-taste]')) { const db = book.get(ui.db) || book.dbs()[0]; shareTaste(db, taste(book, db.id, axis(db))); } });
export function openPick(db) {
  const m = taste(book, db.id, axis(db)); let i = 0; const d = sheet('오늘은 이거 어때요?', '<div id="pk"></div>');
  const paint = () => { const z = m.picks[i % m.picks.length]; $('#pk', d).innerHTML = z ? `<div class="hero" style="align-items:center"><button data-x="open" aria-label="작품 열기">${cover(z.w)}</button><div><strong style="font-size:21px;line-height:1.35;display:block">${esc(z.w.f.title)}</strong><p class="soft" style="margin-top:8px">${esc(z.pair ? `좋아하는 조합이에요. ${z.pair}` : z.liked.length ? `높은 점수를 자주 준 키워드가 있어요. ${z.liked.slice(0, 3).join(', ')}` : '먼저 담아 둔 순서로 골랐어요.')}</p></div></div><div class="foot">${m.picks.length > 1 ? '<button class="line" data-x="next">다른 작품</button>' : ''}<button class="main" data-x="go">볼래요</button></div>` : '<p>보고 싶은 작품을 담아 두면 여기서 골라드려요.</p>'; paintCovers(d); }; paint();
  d.addEventListener('click', e => { const x = e.target.closest('[data-x]')?.dataset.x, z = m.picks[i % m.picks.length]; if (x === 'next') { i++; paint(); } if (x === 'open' || x === 'go') { d.close(); if (x === 'go') begin(z.w.id); openWork(z.w.id); } });
}
