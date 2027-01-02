import test from 'node:test';
import assert from 'node:assert/strict';
import { parseShare, parseLines, site } from '../public/js/share.js';
const N = 'https://comic.naver.com/webtoon/list?titleId=843888';
const cases = [
  [`[완전무결한 공작님께] 네이버웹툰에서 보기 ${N}`, '완전무결한 공작님께', '네이버웹툰', '웹툰', null], [`완전무결한 공작님께 - 네이버 웹툰\n${N}`, '완전무결한 공작님께', '네이버웹툰', '웹툰', null], [`화산귀환 120화\n${N}`, '화산귀환', '네이버웹툰', '웹툰', 120], [`[독점] 상수리나무 아래 https://ridibooks.com/books/1`, '[독점] 상수리나무 아래', '리디', '', null],
  ['https://webtoon.kakao.com/content/%EB%82%98-%ED%98%BC%EC%9E%90/2320', '나 혼자', '카카오웹툰', '웹툰', null], ['https://series.naver.com/novel/detail.series?productNo=1', '', '네이버 시리즈', '웹소설', null], ['https://series.naver.com/comic/detail.series?productNo=1', '', '네이버 시리즈', '웹툰', null], [N, '', '네이버웹툰', '웹툰', null], ['page.kakao.com/content/51880368', '', '카카오페이지', '', null],
  ['〈나는 이 빙의를 끝내려 한다〉 카카오페이지에서 감상하세요 https://page.kakao.com/content/1', '나는 이 빙의를 끝내려 한다', '카카오페이지', '', null], ['기생충 | 넷플릭스 https://www.netflix.com/title/1', '기생충', '넷플릭스', '영화·드라마', null], ['레벨 999 흑막 공녀가 되었다', '레벨 999 흑막 공녀가 되었다', '', '', null], ['병아리반 헌터는 효도중', '병아리반 헌터는 효도중', '', '', null], ['알 수 없는 곳 https://example.com/a', '알 수 없는 곳', 'example.com', '', null], ['   ', '', '', '', null]
];
for (const [raw, title, name, kind, num] of cases) test('공유 문구: ' + raw.slice(0, 40).replace(/\n/g, ' '), () => { const p = parseShare(raw); assert.deepEqual([p.title, p.site, p.kind, p.num], [title, name, kind, num]); });
test('제목 속 숫자와 괄호를 잘라먹지 않는다', () => { for (const t of ['7번째 환생', '[기프트]', '1화부터 정주행', '리디아의 비밀', '왓챠, 내 인생', '이번 생은 3화 뒤에 끝난다']) assert.equal(parseShare(t).title, t); assert.equal(parseShare('기프트 ' + N).title, '기프트'); });
test('여러 줄: 주소만 있는 줄은 앞 제목에 붙는다', () => { const L = parseLines(`화산귀환\n${N}\n\n상류사회\n${N}`); assert.equal(L.length, 2); assert.equal(L[0].url, N); assert.equal(L[0].title, '화산귀환'); });
test('비슷한 이름의 가짜 주소를 플랫폼으로 여기지 않는다', () => { assert.equal(site('https://comic.naver.com.evil.com/').known, false); assert.equal(site('https://m.comic.naver.com/webtoon').name, '네이버웹툰'); assert.equal(site('javascript:1'), null); });
