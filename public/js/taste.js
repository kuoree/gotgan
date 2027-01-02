// 취향 계산. 이 기기에 있는 기록만 씁니다.
import { isGrade, isHigh, phase, words } from './model.js';
const LEAN = 4; // 작품 수가 적은 키워드가 우연히 튀지 않도록 평균 쪽으로 당기는 힘
export function taste(book, db, rate = book.rate(db)) {
  const props = book.props(db), marks = props.filter(p => p.f.type === 'multi'), by = book.role(db, 'by'), state = book.role(db, 'state'), works = book.works(db);
  const tags = w => [...new Set(marks.flatMap(p => book.value(w, p) || []))], score = w => book.value(w, rate);
  const rated = rate ? works.filter(w => score(w) !== null) : [], high = rated.filter(w => isHigh(rate, score(w))), avg = rated.length ? high.length / rated.length : 0;
  const tally = keys => { const m = new Map(); for (const w of rated) for (const k of keys(w)) { const s = m.get(k) || m.set(k, { k, n: 0, h: 0, works: [] }).get(k); s.n++; s.works.push(w.id); if (isHigh(rate, score(w))) s.h++; } return [...m.values()].map(s => ({ ...s, p: s.h / s.n, s: (s.h + avg * LEAN) / (s.n + LEAN) })).sort((a, b) => b.s - a.s || b.n - a.n); };
  const min = Math.max(2, Math.round(rated.length / 25)), one = tally(tags).filter(x => x.n >= min), two = tally(w => { const t = tags(w).sort().slice(0, 16), out = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) out.push(t[i] + ' × ' + t[j]); return out; });
  const love = one.filter(x => x.p > avg), pairs = two.filter(x => x.h >= 2 && x.p > avg), makers = by ? tally(w => words(book.value(w, by))).filter(x => x.h >= 2) : [];
  const waiting = state ? works.filter(w => phase(book.value(w, state)) === 'want' && !props.some(p => isGrade(p) && book.value(w, p) !== null)) : [];
  const picks = waiting.map(w => { const t = tags(w), pair = pairs.find(x => x.k.split(' × ').every(k => t.includes(k))), liked = love.filter(x => x.h >= 2 && t.includes(x.k)).map(x => x.k); return { w, pair: pair?.k || '', liked, score: (pair ? 20 : 0) + liked.length }; }).sort((a, b) => b.score - a.score || (a.w.f.at || 0) - (b.w.f.at || 0));
  return { rate, rated, high, avg, love, cold: one.filter(x => x.p < avg).reverse(), pairs, makers, picks, enough: rated.length >= 3, sure: rated.length >= 8 };
}
