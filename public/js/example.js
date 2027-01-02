// 구경용 데이터베이스. 사용자가 누를 때만 만들어지고, 지우면 사라집니다. 별점과 진도는 예시입니다.
import { makeDb } from './templates.js';
export const EXAMPLE = 'example-webtoon';
// 제목 | 작가 | 장르 | 키워드 | 별점 | 상태 | 진도 | 플랫폼 | 링크
const ROWS = `화산귀환|스튜디오 아르케, 비가|무협|환생, 성장물, 먼치킨|5|보는 중|120|네이버웹툰|
이번 생은 가주가 되겠습니다|앤트스튜디오, 몬, 김로아|로판|회귀, 육아물, 능력녀|5|보는 중|88||
어느 날 공주가 되었다|스푼, 플루토스|로판|빙의, 육아물, 가족후회물|5|완독||카카오페이지|https://page.kakao.com/content/51880368
악역의 엔딩은 죽음뿐|수월, 권겨을|로판|빙의, 악녀, 역하렘|5|완독||카카오페이지|https://page.kakao.com/content/54845189
악녀는 모래시계를 되돌린다|앤트스튜디오, 산소비|로판|회귀, 복수, 악녀|5|완독|||
다정한 그대를 지키는 방법|하운드, 김지의, 마약젤리|로판|회귀, 계약결혼, 다정남|5|완독||카카오페이지|https://page.kakao.com/content/56704518
역대급 영지 설계사|김현수, 이현민, 문백경|판타지|빙의, 성장물, 능력남|4|완독|||
버림 받은 황비|인아, 정유나|로판|회귀, 정략결혼, 후회남|4|완독|||
그녀가 공작저로 가야했던 사정|고래, 밀차|로판|빙의, 계약결혼, 능력녀|4|완독|||
악녀는 두 번 산다|피치베리, 한민트|로판|회귀, 악녀, 계약결혼|4|완독|||
사실은 내가 진짜였다|유운, 삼월|로판|회귀, 가족후회물, 복수|4|완독|||
아빠 나 이 결혼 안할래요|미르하, 유리, Roal|로판|빙의, 계약관계, 엉뚱발랄녀|3|완독|||
악녀의 정의|윤쓰, 민, 주해온|로판|빙의, 악녀, 삼각관계|3|완독|||
당신의 이해를 돕기 위하여|라뇽, 오션, 이보라|로판|빙의, 정략결혼, 후회남||보고 싶음||카카오페이지|https://page.kakao.com/content/56657309
결혼 장사|한흔, 앤트스튜디오, KEN|로판|회귀, 정략결혼, 계략녀||보고 싶음|||`;
export function addExample(put) {
  const id = makeDb(put, null, '웹툰', { id: EXAMPLE, name: '웹툰 예시', color: '민트', ord: 50 }), list = s => s ? s.split(', ') : null;
  ROWS.split('\n').forEach((row, i) => { const [title, by, genre, tags, rate, state, num, site, url] = row.split('|'), v = [by, list(genre), list(tags), rate ? +rate : null, state, num ? +num : null, null, site || null, null, url || null], f = { db: id, title, at: 1e12 - i, del: 0 }; v.forEach((x, n) => { f[`v:${id}.${n}`] = x; }); put(`${EXAMPLE}.w${i}`, 'work', f); });
  put(`${EXAMPLE}.n0`, 'note', { work: `${EXAMPLE}.w0`, text: '이렇게 한 줄씩 남겨 두면 나중에 검색으로 찾을 수 있어요.', pos: '120화', at: 1e12, del: 0 });
  return id;
}
