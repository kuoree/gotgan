// 만화규장각 Open API에서 웹툰 목록을 받아 public/catalog/webtoon.tsv를 만듭니다.
//   KMAS_KEY=… node tools/catalog.mjs --check   연결과 플랫폼별 건수만 확인(파일을 만들지 않음, 약 30번 호출)
//   KMAS_KEY=… node tools/catalog.mjs           전체를 받아 파일로 저장(약 500번 호출, 하루 한도 1,000번)
// 제목, 작가, 장르, 플랫폼만 담습니다. 표지와 줄거리는 권리가 따로 있어 담지 않고, 19세 작품도 뺍니다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const API = 'https://www.kmas.or.kr/openapi/search/bookAndWebtoonList', SIZE = 100, MAX_CALLS = 900;
// API에 '웹툰만' 고르는 조건이 없어 플랫폼마다 나눠 받습니다. 이름이 다르면 0건으로 나오니, 확인 결과를 보고 더하거나 고치세요.
export const PLATFORMS = ['네이버웹툰', '네이버시리즈', '카카오페이지', '카카오웹툰', '리디북스', '레진코믹스', '봄툰', '탑툰', '투믹스', '미스터블루', '원스토리', '네이트툰앤북', '버프툰', '코미코', '피너툰', '케이툰', '저스툰', '애니툰', '만화경', '배틀코믹스', '무툰', '큐툰', '포스타입', '딜리헙', '블라이스'];
const one = v => String(v ?? '').replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
const names = v => one(v).split(/[,;/]/).map(s => s.replace(/\s*(글|그림|원작|저|작가)$/, '').trim()).filter(Boolean).join(', ');
const adult = x => /19|성인|청소년\s*(관람|이용)?\s*불가/.test(one(x.ageGradCdNm)) || /19\s*세/.test(one(x.title));
export const page = j => {
  const r = j?.result && !Array.isArray(j.result) ? j.result : j ?? {}, message = one(r.resultMessage ?? j?.resultMessage), none = /데이터가 없/.test(message);
  return { items: none ? [] : j?.itemlist || r.itemlist || [], total: none ? 0 : Number(r.totalCount ?? j?.totalCount) || 0, ok: none || /success/i.test(r.resultState ?? j?.resultState ?? 'success'), message };
};
export function toRows(items) {
  const by = new Map();
  for (const x of items) {
    const title = one(x.prdctNm) || one(x.title).replace(/\s*[[(（][^\])）]*(완전판|개정판|단행본|연재|15세|외전)[^\])）]*[\])）]/g, ''); if (!title || adult(x)) continue;
    const writer = names(x.sntncWritrNm), artist = names(x.pictrWritrNm), key = [title, writer, artist].join('\t'), old = by.get(key), site = one(x.pltfomCdNm).replace(/,/g, ' ');
    if (old) { if (site) old.sites.add(site); old.genre ||= one(x.mainGenreCdNm); } else by.set(key, { title, writer, artist, genre: one(x.mainGenreCdNm), sites: new Set(site ? [site] : []) });
  }
  return [...by.values()].sort((a, b) => a.title < b.title ? -1 : a.title > b.title ? 1 : 0).map(r => [r.title, r.writer, r.artist, r.genre, [...r.sites].sort().join(',')].join('\t'));
}
const ask = async (get, q) => { const p = page(await get(q)); if (!p.ok) throw new Error('만화규장각이 거절했어요: ' + p.message); return p; };
// 명세에는 첫 쪽이 0인데 예시는 1이라, 두 쪽을 견줘서 정합니다.
export async function firstPage(get, q) { const [a, b] = [await ask(get, { ...q, pageNo: 0 }), await ask(get, { ...q, pageNo: 1 })], k = p => JSON.stringify(p.items); return a.items.length && k(a) !== k(b) ? 0 : 1; }
export async function totals(get, names = PLATFORMS) { const out = []; for (const name of names) out.push([name, (await ask(get, { pltfomCdNm: name, pageNo: 1 })).total]); return out; }
export async function collect(get, { log = () => {}, names = PLATFORMS } = {}) {
  const found = (await totals(get, names)).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); if (!found.length) throw new Error('플랫폼 이름으로 찾은 작품이 없어요. 기존 목록을 그대로 둡니다.');
  const calls = found.reduce((n, [, t]) => n + Math.ceil(t / SIZE), 0); if (calls > MAX_CALLS) throw new Error(`하루 한도에 가까워요(${calls}번 필요). 플랫폼을 나눠 받도록 고쳐 주세요.`);
  const start = await firstPage(get, { pltfomCdNm: found[0][0] }), all = [];
  for (const [name, total] of found) {
    let n = 0; for (let i = 0; i < Math.ceil(total / SIZE); i++) { const p = await ask(get, { pltfomCdNm: name, pageNo: start + i }); all.push(...p.items); n += p.items.length; }
    log(`${name} ${n}/${total}`); if (n < total * .95) throw new Error(`${name}에서 ${total}건 중 ${n}건만 받았어요. 기존 목록을 그대로 둡니다.`);
  }
  return all;
}
async function main() {
  const key = process.env.KMAS_KEY; if (!key) throw new Error('KMAS_KEY가 없어요. 저장소 Settings → Secrets and variables → Actions에 넣어 주세요.');
  const get = async cond => {
    const q = new URLSearchParams({ prvKey: key.trim(), viewItemCnt: String(SIZE), ...cond }); await new Promise(r => setTimeout(r, 150));
    for (let i = 0; ; i++) try { const r = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json', 'user-agent': 'gotgan-catalog (+https://github.com/kuoree/gotgan)' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    // 오류 내용에 주소가 섞이면 인증키가 기록에 남을 수 있어 종류만 적습니다.
    catch (e) { if (i >= 2) throw new Error(`만화규장각에 연결하지 못했어요 (${/^HTTP \d+$/.test(e.message) ? e.message : e.name})`); await new Promise(r => setTimeout(r, 3000 * (i + 1))); }
  };
  if (process.argv.includes('--check')) {
    const t = await ask(get, { title: '화산귀환', pageNo: 1 }); console.log(`'화산귀환' 검색: ${t.total}건${t.items[0] ? ` (플랫폼: ${[...new Set(t.items.map(x => one(x.pltfomCdNm) || '없음'))].join(', ')})` : ''}`);
    const list = await totals(get), hit = list.filter(x => x[1]); console.log(`\n플랫폼별 건수\n${list.map(([n, c]) => `${n}: ${c}`).join('\n')}\n\n합계 ${hit.reduce((n, x) => n + x[1], 0)}건, 받는 데 약 ${hit.reduce((n, x) => n + Math.ceil(x[1] / SIZE), 0)}번 호출`);
    if (hit.length) console.log(`첫 쪽 번호: ${await firstPage(get, { pltfomCdNm: hit[0][0] })}`); if (!t.total && !hit.length) { console.log('\n아무것도 찾지 못했어요. 인증키가 맞는지, 승인된 키인지 확인해 주세요.'); process.exitCode = 1; } return;
  }
  const rows = toRows(await collect(get, { log: console.log })); mkdirSync('public/catalog', { recursive: true }); writeFileSync('public/catalog/webtoon.tsv', rows.join('\n') + '\n'); console.log(`${rows.length}편을 저장했어요.`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e.message); process.exit(1); });
