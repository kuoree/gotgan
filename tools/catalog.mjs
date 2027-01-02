// 만화규장각 Open API에서 웹툰 목록을 받아 public/catalog/webtoon.tsv를 만듭니다.
//   KMAS_KEY=… node tools/catalog.mjs --check   한 번만 불러 연결과 건수를 확인(파일을 만들지 않음)
//   KMAS_KEY=… node tools/catalog.mjs           전체를 받아 파일로 저장(약 500번 호출, 하루 한도 1,000번)
// 제목, 작가, 장르, 플랫폼만 담습니다. 표지와 줄거리는 권리가 따로 있어 담지 않고, 19세 작품도 뺍니다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const API = 'https://www.kmas.or.kr/openapi/search/bookAndWebtoonList', SIZE = 100, MAX_CALLS = 900;
const one = v => String(v ?? '').replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
const names = v => one(v).split(/[,;/]/).map(s => s.replace(/\s*(글|그림|원작|저|작가)$/, '').trim()).filter(Boolean).join(', ');
const adult = x => /19|성인|청소년\s*(관람|이용)?\s*불가/.test(one(x.ageGradCdNm)) || /19\s*세/.test(one(x.title));
export const page = j => { const r = j?.result && !Array.isArray(j.result) ? j.result : j ?? {}; return { items: j?.itemlist || r.itemlist || [], total: Number(r.totalCount ?? j?.totalCount) || 0, ok: /success/i.test(r.resultState ?? j?.resultState ?? 'success'), message: one(r.resultMessage ?? j?.resultMessage) }; };
export function toRows(items) {
  const by = new Map();
  for (const x of items) {
    const title = one(x.prdctNm) || one(x.title).replace(/\s*[[(（][^\])）]*(완전판|개정판|단행본|연재|15세|외전)[^\])）]*[\])）]/g, ''); if (!title || adult(x)) continue;
    const writer = names(x.sntncWritrNm), artist = names(x.pictrWritrNm), key = [title, writer, artist].join('\t'), old = by.get(key), site = one(x.pltfomCdNm).replace(/,/g, ' ');
    if (old) { if (site) old.sites.add(site); old.genre ||= one(x.mainGenreCdNm); } else by.set(key, { title, writer, artist, genre: one(x.mainGenreCdNm), sites: new Set(site ? [site] : []) });
  }
  return [...by.values()].sort((a, b) => a.title < b.title ? -1 : a.title > b.title ? 1 : 0).map(r => [r.title, r.writer, r.artist, r.genre, [...r.sites].sort().join(',')].join('\t'));
}
export async function collect(get, { log = () => {}, wait = 150 } = {}) {
  const first = page(await get(1)); if (!first.ok) throw new Error('만화규장각이 거절했어요: ' + first.message);
  if (!first.total || !first.items.length) throw new Error('목록이 비어 있어요. 제목 없이는 전체 목록을 주지 않는 것 같아요.');
  if (first.total > MAX_CALLS * SIZE) throw new Error(`웹툰만 골라지지 않았어요(${first.total}건). 요청 조건을 확인해 주세요.`);
  const all = [...first.items], seen = new Set([JSON.stringify(first.items)]), pages = Math.ceil(first.total / SIZE);
  // 문서에 첫 쪽이 0인지 1인지 분명하지 않아 0쪽도 확인하고, 같은 쪽이면 버립니다.
  for (const n of [0, ...Array.from({ length: pages - 1 }, (_, i) => i + 2)]) {
    const p = page(await get(n)), k = JSON.stringify(p.items); if (!p.ok) throw new Error(`${n}쪽에서 멈췄어요: ${p.message}`);
    if (p.items.length && !seen.has(k)) { seen.add(k); all.push(...p.items); }
    if (n % 50 === 0) log(`${n}/${pages}쪽, ${all.length}건`); if (wait) await new Promise(r => setTimeout(r, wait));
  }
  if (all.length < first.total * .95) throw new Error(`${first.total}건 중 ${all.length}건만 받았어요. 기존 목록을 그대로 둡니다.`);
  return all;
}
async function main() {
  const key = process.env.KMAS_KEY; if (!key) throw new Error('KMAS_KEY가 없어요. 저장소 Settings → Secrets and variables → Actions에 넣어 주세요.');
  const get = async n => {
    const q = new URLSearchParams({ prvKey: key, listSeCd: '1', pageNo: String(n), viewItemCnt: String(SIZE) });
    for (let i = 0; ; i++) try { const r = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json', 'user-agent': 'gotgan-catalog (+https://github.com/kuoree/gotgan)' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    // 오류 내용에 주소가 섞이면 인증키가 기록에 남을 수 있어 종류만 적습니다.
    catch (e) { if (i >= 2) throw new Error(`만화규장각에 연결하지 못했어요 (${/^HTTP \d+$/.test(e.message) ? e.message : e.name})`); await new Promise(r => setTimeout(r, 3000 * (i + 1))); }
  };
  if (process.argv.includes('--check')) { const p = page(await get(1)); console.log(`연결 ${p.ok ? '성공' : '거절: ' + p.message}\n웹툰 전체 ${p.total}건, 이번에 받은 ${p.items.length}건\n항목: ${Object.keys(p.items[0] || {}).join(', ') || '없음'}`); if (!p.ok || !p.items.length) process.exitCode = 1; return; }
  const rows = toRows(await collect(get, { log: console.log })); mkdirSync('public/catalog', { recursive: true }); writeFileSync('public/catalog/webtoon.tsv', rows.join('\n') + '\n'); console.log(`${rows.length}편을 저장했어요.`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e.message); process.exit(1); });
