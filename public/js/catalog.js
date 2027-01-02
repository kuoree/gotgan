// 만화규장각 작품 목록에서 찾기. 목록은 tools/catalog.mjs가 만들어 사이트에 함께 올립니다.
// 한 줄에 한 작품: 제목 \t 글 \t 그림 \t 장르 \t 플랫폼(쉼표로 여럿)
import { flat } from './model.js';
const pairs = s => { const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
// 두 글자씩 겹치는 정도(0~1). 목록이 수만 줄이라 찾는 말의 조각은 한 번만 만듭니다.
const near = (want, key) => { let n = 0; for (let i = 0; i < key.length - 1; i++) if (want.has(key.slice(i, i + 2))) n++; return 2 * Math.min(n, want.size) / (want.size + Math.max(1, key.length - 1)); };
export const readRows = text => text.split('\n').filter(Boolean).map(line => { const [title, writer = '', artist = '', genre = '', sites = ''] = line.split('\t'); return { title, writer, artist, genre, sites: sites.split(',').filter(Boolean), key: flat(title) }; });
export function search(rows, q, limit = 6) {
  const k = flat(q); if (k.length < 2) return [];
  const hit = [], want = k.length > 3 ? pairs(k) : null;
  for (const r of rows) { const s = r.key === k ? 3 : r.key.startsWith(k) ? 2 : r.key.includes(k) ? 1.5 : want && r.key.length < k.length * 2 && r.key.length * 2 > k.length ? near(want, r.key) : 0; if (s >= .6) hit.push([s - Math.min(r.key.length, 60) / 1000, r]); }
  return hit.sort((a, b) => b[0] - a[0]).slice(0, limit).map(h => h[1]);
}
export const people = r => [...new Set([r.writer, r.artist].flatMap(s => s.split(/[,;/]/)).map(s => s.trim()).filter(Boolean))].join(', ');
let loading;
export function loadCatalog() {
  return loading ||= fetch('catalog/webtoon.tsv').then(async r => { if (!r.ok) throw new Error(r.status === 404 ? 'none' : 'http'); return readRows(await r.text()); }).catch(e => { if (e.message !== 'none') loading = null; return []; });
}
