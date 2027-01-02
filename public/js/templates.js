// 데이터베이스 종류마다 처음 들어 있는 칸. role은 앱이 특별하게 다루는 칸이라는 표시입니다.
const P = (name, type, role, more) => ({ name, type, ...(role ? { role } : {}), ...more }), opt = s => ({ options: s.split(' ').map(x => x.replace(/_/g, ' ')) });
const state = (name, s) => P(name, 'select', 'state', opt(s)), tail = [P('감상평', 'long', 'review'), P('링크', 'url', 'url')];
const toon = [P('작가', 'text', 'by'), P('장르', 'multi', 'genre', opt('로판 로맨스 판타지 현판 무협 액션 드라마 일상 스릴러 개그')), P('키워드', 'multi', 'tags', { options: [] }), P('별점', 'stars', 'rate'), state('읽기 상태', '보고_싶음 보는_중 완독 하차'), P('진도', 'number', 'num', { unit: '화' }), P('연재 상태', 'select', '', opt('연재중 휴재 완결')), P('플랫폼', 'text', 'site'), ...tail];
export const TEMPLATES = {
  웹툰: { id: 'webtoon', color: '하늘', props: toon },
  웹소설: { id: 'webnovel', color: '라일락', props: toon },
  '영화·드라마': { id: 'video', color: '토마토', props: [P('감독', 'text', 'by'), P('장르', 'multi', 'genre', opt('로맨스 코미디 스릴러 액션 SF 드라마 애니메이션 다큐')), P('키워드', 'multi', 'tags', { options: [] }), P('별점', 'stars', 'rate'), state('상태', '보고_싶음 보는_중 봤음 하차'), P('진도', 'number', 'num', { unit: '회' }), P('본 날짜', 'date'), P('플랫폼', 'text', 'site'), ...tail] },
  책: { id: 'book', color: '모래', props: [P('저자', 'text', 'by'), P('장르', 'multi', 'genre', opt('소설 에세이 시 인문 과학 자기계발 경제 IT')), P('키워드', 'multi', 'tags', { options: [] }), P('별점', 'stars', 'rate'), state('상태', '읽고_싶음 읽는_중 다_읽음 덮음'), P('진도', 'number', 'num', { unit: '쪽' }), P('읽은 날짜', 'date'), P('기억할 문장', 'long'), P('플랫폼', 'text', 'site'), ...tail] },
  게임: { id: 'game', color: '민트', props: [P('개발사', 'text', 'by'), P('장르', 'multi', 'genre', opt('RPG 액션 퍼즐 시뮬레이션 전략 인디')), P('키워드', 'multi', 'tags', { options: [] }), P('별점', 'stars', 'rate'), state('상태', '하고_싶음 하는_중 엔딩_봄 접음'), P('플레이 시간', 'number', 'num', { unit: '시간' }), P('플랫폼', 'text', 'site'), ...tail] },
  '직접 만들기': { id: 'custom', color: '레몬', props: [P('태그', 'multi', 'tags', { options: [] }), P('메모', 'long', 'review'), P('링크', 'url', 'url')] }
};
export const COLORS = { 하늘: ['#a3d5ff', '#06253d'], 라일락: ['#d3c6ff', '#221052'], 토마토: ['#ff8a6e', '#2b0a02'], 모래: ['#d9d4c8', '#26231b'], 민트: ['#a5e8cf', '#06301f'], 핑크: ['#ffc2d8', '#3d0a20'], 레몬: ['#ffe14d', '#1b1c20'], 먹: ['#2b2e35', '#ffffff'] };
export const VIEWS = { shelf: '작품', tier: '티어', diary: '기록', taste: '취향', table: '표' };

// 데이터베이스 하나를 만듭니다. id를 주면 어느 기기에서 만들어도 같은 낱장이 됩니다.
export function makeDb(put, uid, kind, { id = uid(), name = kind, ord = Date.now(), color, props } = {}) {
  const t = TEMPLATES[kind] || TEMPLATES['직접 만들기'];
  put(id, 'db', { name, kind: TEMPLATES[kind] ? kind : '직접 만들기', color: color || t.color, ord, del: 0 });
  (props || t.props).forEach((p, i) => put(`${id}.${i}`, 'prop', { db: id, ord: i, del: 0, ...structuredClone(p) }));
  return id;
}
// 처음 켰을 때의 네 개. 시각을 1로 적어 두면 사용자가 손댄 값이 언제나 이깁니다.
export const FIRST = ['웹툰', '웹소설', '영화·드라마', '책'];
export const firstId = kind => 'first-' + TEMPLATES[kind].id;
export const makeFirst = book => book.change(put => FIRST.forEach((k, i) => makeDb(put, null, k, { id: firstId(k), ord: i })), 1);
export const untouched = (book, db) => db.id.startsWith('first-') && Object.values(db.t).every(t => t === 1) && !book.all().some(r => (r.k === 'work' && r.f.db === db.id) || (r.k === 'prop' && r.f.db === db.id && Object.values(r.t).some(t => t > 1)));
