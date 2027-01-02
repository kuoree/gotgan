// 공유 문구를 제목, 주소, 플랫폼으로 나눕니다. 사이트에 접속하지 않습니다.
import { clip, flat, safeUrl } from './model.js';
// [호스트, 이름, 종류, 경로 조건]. 위에서부터 먼저 맞는 것을 씁니다.
export const SITES = [
  ['novel.naver.com', '네이버웹소설', '웹소설'], ['series.naver.com', '네이버 시리즈', '웹소설', /^\/novel/], ['series.naver.com', '네이버 시리즈', '웹툰', /^\/comic/], ['series.naver.com', '네이버 시리즈', ''], ['comic.naver.com', '네이버웹툰', '웹툰'], ['webtoon.kakao.com', '카카오웹툰', '웹툰'], ['page.kakao.com', '카카오페이지', ''],
  ['lezhin.com', '레진코믹스', '웹툰'], ['bomtoon.com', '봄툰', '웹툰'], ['toptoon.com', '탑툰', '웹툰'], ['mrblue.com', '미스터블루', ''], ['ridibooks.com', '리디', ''], ['munpia.com', '문피아', '웹소설'], ['joara.com', '조아라', '웹소설'], ['novelpia.com', '노벨피아', '웹소설'], ['postype.com', '포스타입', ''],
  ['netflix.com', '넷플릭스', '영화·드라마'], ['tving.com', '티빙', '영화·드라마'], ['wavve.com', '웨이브', '영화·드라마'], ['watcha.com', '왓챠', '영화·드라마'], ['disneyplus.com', '디즈니+', '영화·드라마'], ['coupangplay.com', '쿠팡플레이', '영화·드라마'], ['laftel.net', '라프텔', '영화·드라마'],
  ['aladin.co.kr', '알라딘', '책'], ['yes24.com', '예스24', '책'], ['kyobobook.co.kr', '교보문고', '책'], ['millie.co.kr', '밀리의서재', '책'],
  ['store.steampowered.com', '스팀', '게임'], ['youtube.com', '유튜브', ''], ['youtu.be', '유튜브', '']
];
export function site(url) {
  const href = safeUrl(url); if (!href) return null;
  const u = new URL(href), h = u.hostname, s = SITES.find(([host, , , path]) => (h === host || h.endsWith('.' + host)) && (!path || path.test(u.pathname)));
  return { name: s ? s[1] : h.replace(/^(www|m)\./, ''), kind: s ? s[2] : '', known: !!s };
}
const NAMES = [...new Set(SITES.map(s => s[1]))].concat('카카오 웹툰', '네이버 웹툰', '네이버 웹소설', '왓챠피디아', 'Netflix', '리디북스', '레진').map(n => n.replace(/[+]/g, '\\+')).join('|');
const TAIL = new RegExp(`\\s*(?:[|│:·–—-]\\s*)?(?:${NAMES})\\s*(?:에서\\s*(?:보기|감상|만나|읽|확인|시청|바로).*)?$`, 'i'), ONLY = new RegExp(`^(?:${NAMES}|웹툰|웹소설|홈|로그인)$`, 'i');
function tidy(t) {
  t = t.replace(/^\s*(?:\[공유\]|공유\s*:)\s*/, '').replace(/,?\s*지금 시청하세요.*$/, '').replace(/^Watch\s+(.+?)\s*\|\s*Netflix.*$/i, '$1');
  const box = /^\s*[[〈《「『<“"]\s*(.+?)\s*[\]〉》」』>”"]\s*(.*)$/.exec(t);
  // "[제목] 네이버웹툰에서 보기"는 괄호 안이 제목, "[독점] 제목"은 괄호가 머리말입니다.
  if (box) { const rest = box[2].replace(TAIL, '').trim(); t = !rest || /^(?:\d+\s*화|에서|보기|웹툰|웹소설)/.test(rest) ? `${box[1]} ${rest.replace(/^(?:에서.*|보기.*|웹툰|웹소설)$/, '')}` : t; }
  t = t.replace(TAIL, '').replace(/\s*[|│]\s*[^|│]*$/, m => new RegExp(NAMES, 'i').test(m) ? '' : m).replace(/\s+/g, ' ').trim();
  return ONLY.test(t) ? '' : t;
}
const LINK = /https?:\/\/[^\s<>"'\]）)]+/i;
export function parseShare(raw) {
  const text = clip(raw, 3000), hit = LINK.exec(text)?.[0] || (/^[\w-]+(\.[\w-]+)+\/\S*$/.test(text) ? text : ''), url = safeUrl(hit), s = url ? site(url) : null;
  if (!url) return { title: clip(text.replace(/\s+/g, ' '), 200), url: '', site: '', kind: '', num: null };
  let title = '', num = null;
  for (const line of text.replace(hit, '\n').split('\n')) { title = tidy(line); if (title) break; }
  const ep = /^(.{1,180}?)\s*[-–:,]?\s*(?:제\s*)?(\d{1,4})\s*화(?:\s.*)?$/.exec(title); if (ep && flat(ep[1])) { title = ep[1].trim(); num = Number(ep[2]); }
  // 카카오웹툰 주소에는 제목이 들어 있습니다: /content/제목/번호
  const slug = /^https:\/\/webtoon\.kakao\.com\/content\/([^/?#]+)/.exec(url); if (!title && slug) try { title = decodeURIComponent(slug[1]).replace(/-/g, ' '); } catch { /* 주소가 깨졌으면 제목은 비워 둡니다 */ }
  return { title: clip(title, 200), url, site: s.name, kind: s.kind, num };
}
// 여러 줄 붙여넣기. 주소만 있는 줄은 바로 앞 제목에 붙입니다.
export function parseLines(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue; const p = parseShare(line), last = out.at(-1);
    if (p.url && !p.title && last && !last.url) Object.assign(last, { url: p.url, site: p.site, kind: p.kind }); else out.push(p);
  }
  return out;
}
