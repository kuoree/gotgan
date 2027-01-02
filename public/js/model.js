// 기록의 형태와 합치는 규칙. 화면이나 저장소를 모르는 순수한 코드입니다.
//
// 모든 것은 낱장(record) 하나입니다: { id, k: 종류, f: { 항목: 값 }, t: { 항목: 고친 시각 } }
// 종류: db(데이터베이스) prop(칸) work(작품) note(한 줄 기록)
// 두 기기의 낱장이 다르면 항목마다 더 나중에 고친 값을 씁니다. 순서와 상관없이 같은 결과가 나옵니다.
// 지우기도 항목(del)입니다. 0 살아 있음, 1 휴지통, 2 영구 삭제
// g는 영구 삭제한 시각입니다. 그보다 먼저 고친 내용은 어느 기기에서 언제 도착해도 버립니다.

export const KINDS = ['db', 'prop', 'work', 'note'];
export const TYPES = { text: '글', long: '긴 글', number: '숫자', select: '하나 고르기', multi: '여러 개 고르기', stars: '별점', date: '날짜', check: '체크', url: '링크' };
export const TRASH_DAYS = 30;

const KEY = /^[\w가-힣.:-]{1,120}$/, RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const isKey = k => typeof k === 'string' && KEY.test(k) && !RESERVED.has(k);
export const uid = () => Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');
export const clip = (v, n) => String(v ?? '').trim().slice(0, n);
export const titleKey = t => String(t ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
export const flat = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const words = v => [...new Set((Array.isArray(v) ? v : String(v ?? '').split(/[,，#\n]/)).map(x => clip(x, 40)).filter(Boolean))].slice(0, 30);

export function safeUrl(v) {
  const s = clip(v, 2000); if (!s) return '';
  try { const u = new URL(/^[a-z][\w+.-]*:/i.test(s) ? s : 'https://' + s); return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.hostname.includes('.') ? u.href : ''; } catch { return ''; }
}

// 어떤 값이 들어와도 칸의 형식에 맞춥니다. 맞지 않으면 null(비어 있음).
export function fit(type, v) {
  if (v == null || v === '' || v === false) return null;
  switch (type) {
    case 'multi': { const L = words(v); return L.length ? L : null; }
    case 'select': return clip(Array.isArray(v) ? v[0] : v, 40) || null;
    case 'number': { const n = Number(String(v).replace(/,/g, '').trim()); return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null; }
    case 'stars': { const s = String(v), n = /[★⭐]/.test(s) ? [...s.matchAll(/[★⭐]/g)].length : Math.round(Number(s)); return n >= 1 && n <= 5 ? n : null; }
    case 'check': return v === true || /^(yes|true|예|o|✓)$/i.test(v) ? true : null;
    case 'date': {
      const m = /^(\d{4})[-/.년]\s*(\d{1,2})[-/.월]\s*(\d{1,2})/.exec(String(v).trim()); if (!m) return null;
      const [y, mo, d] = m.slice(1).map(Number), x = new Date(Date.UTC(y, mo - 1, d));
      return x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
    }
    case 'url': return safeUrl(v) || null;
    default: return clip(Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? '' : v, type === 'long' ? 8000 : 300) || null;
  }
}

// 파일이나 드라이브에서 온 낱장을 믿지 않고 모양부터 확인합니다.
const okValue = v => v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 20000) || (Array.isArray(v) && v.length <= 400 && v.every(x => typeof x === 'string' && x.length <= 300));
export function clean(r) {
  if (!r || typeof r !== 'object' || !isKey(r.id) || !KINDS.includes(r.k) || !r.f || !r.t || typeof r.f !== 'object' || typeof r.t !== 'object') return null;
  const out = { id: r.id, k: r.k, f: {}, t: {} };
  for (const key of Object.keys(r.t)) {
    const t = r.t[key], v = Object.hasOwn(r.f, key) ? r.f[key] : null;
    if (isKey(key) && typeof t === 'number' && t > 0 && t < 1e14 && okValue(v)) { out.f[key] = v; out.t[key] = t; }
  }
  if (typeof r.g === 'number' && r.g > 0 && r.g < 1e14) out.g = r.g;
  return Object.keys(out.t).length ? settle(out) : null;
}
function settle(r) {
  const g = Math.max(r.g || 0, r.f.del === 2 ? r.t.del : 0); if (!g) { delete r.g; return r; }
  const f = {}, t = {}; for (const k in r.t) if (r.t[k] > g) { f[k] = r.f[k]; t[k] = r.t[k]; }
  if (!('del' in t)) { f.del = 2; t.del = g; } return { id: r.id, k: r.k, f, t, g };
}
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

// 두 낱장을 합칩니다. 바뀐 것이 없으면 a를 그대로 돌려줍니다.
export function mergeRecord(a, b) {
  if (!a) return b;
  let f, t;
  for (const key of Object.keys(b.t)) {
    const x = a.t[key] ?? 0, y = b.t[key];
    if (y > x || (y === x && !same(a.f[key], b.f[key]) && JSON.stringify(b.f[key]) > JSON.stringify(a.f[key]))) { f ||= { ...a.f }; t ||= { ...a.t }; f[key] = b.f[key]; t[key] = y; }
  }
  const g = Math.max(a.g || 0, b.g || 0); if (!f && g === (a.g || 0)) return a;
  const out = settle({ id: a.id, k: a.k, f: f || { ...a.f }, t: t || { ...a.t }, g });
  return same([out.f, out.t, out.g], [a.f, a.t, a.g]) ? a : out;
}

export class Book {
  constructor() { this.recs = new Map(); this.rev = 0; this.top = 0; this.listeners = new Set(); this.cache = null; }
  // 시계가 뒤로 가거나 기기마다 달라도, 새로 고친 값은 이미 본 어떤 값보다 나중이 됩니다.
  stamp() { return this.top = Math.max(Date.now(), this.top + 1); }
  see(r) { for (const k in r.t) if (r.t[k] > this.top) this.top = r.t[k]; }
  get(id) { return this.recs.get(id); }
  on(fn) { this.listeners.add(fn); }
  #done(ids, from) { if (ids.length) { this.rev++; this.cache = null; for (const fn of this.listeners) fn(ids, from); } return ids; }

  // 바꾸는 일은 모두 여기를 지납니다. 돌려주는 함수를 부르면 되돌립니다.
  change(fn, at) {
    const now = at || this.stamp(), before = new Map(), ids = new Set();
    const put = (id, k, fields) => {
      const old = this.recs.get(id), f = { ...old?.f }, t = { ...old?.t }; let hit = false;
      for (const key in fields) { const v = fields[key] ?? null; if (key in t ? same(f[key], v) : v === null) continue; f[key] = v; t[key] = now; hit = true; }
      if (!hit) return id;
      if (!before.has(id)) before.set(id, old || { k, f: null });
      this.recs.set(id, settle({ id, k: old?.k || k, f, t, g: old?.g })); ids.add(id); return id;
    };
    fn(put); this.#done([...ids], 'edit');
    return () => this.change(back => {
      for (const [id, old] of before) {
        const cur = this.recs.get(id); if (!cur) continue;
        if (!old.f) { back(id, old.k, { del: 2 }); continue; }
        const f = { ...old.f, del: old.f.del || 0 }; for (const key in cur.f) if (!(key in f)) f[key] = null;
        back(id, old.k, f);
      }
    });
  }
  merge(list, from = 'merge') {
    const ids = [];
    for (const raw of list) { const r = clean(raw); if (!r) continue; this.see(r); const a = this.recs.get(r.id); if (a && a.k !== r.k) continue; const m = mergeRecord(a, r); if (m !== a) { this.recs.set(r.id, m); ids.push(r.id); } }
    return this.#done(ids, from);
  }
  drop(ids) { for (const id of ids) this.recs.delete(id); return this.#done(ids, 'drop'); }
  all() { return [...this.recs.values()]; }

  // ── 읽기 ── 바뀌기 전까지 한 번만 정리합니다.
  #index() {
    if (this.cache) return this.cache;
    const c = { dbs: [], props: new Map(), works: new Map(), notes: new Map(), trash: [] }, push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
    for (const r of this.recs.values()) {
      if (r.f.del === 2) continue;
      if (r.f.del === 1) { if (r.k === 'db' || r.k === 'work') c.trash.push(r); continue; }
      if (r.k === 'db') c.dbs.push(r); else if (r.k === 'prop') push(c.props, r.f.db, r); else if (r.k === 'work') push(c.works, r.f.db, r); else push(c.notes, r.f.work, r);
    }
    const ord = (a, b) => (a.f.ord ?? 0) - (b.f.ord ?? 0) || (a.id < b.id ? -1 : 1), live = new Set(c.dbs.map(d => d.id));
    c.dbs.sort(ord); for (const L of c.props.values()) L.sort(ord);
    for (const L of c.works.values()) L.sort((a, b) => (b.f.at || 0) - (a.f.at || 0) || (a.id < b.id ? -1 : 1));
    for (const L of c.notes.values()) L.sort((a, b) => (b.f.at || 0) - (a.f.at || 0) || (a.id < b.id ? -1 : 1));
    c.trash = c.trash.filter(r => r.k === 'db' || live.has(r.f.db)).sort((a, b) => b.t.del - a.t.del);
    return this.cache = c;
  }
  dbs() { return this.#index().dbs; }
  props(db) { return this.#index().props.get(db) || []; }
  works(db) { return this.#index().works.get(db) || []; }
  notes(work) { return this.#index().notes.get(work) || []; }
  trash() { return this.#index().trash; }
  role(db, role) { return this.props(db).find(p => p.f.role === role); }
  rate(db) { return this.role(db, 'rate') || this.props(db).find(isGrade); }
  value(work, prop) { return (prop && work.f['v:' + prop.id]) ?? null; }

  // 지운 것 중 기한이 지난 것은 내용을 비웁니다. 데이터베이스를 비우면 딸린 것도 함께 비웁니다.
  purge(pick = r => r.t.del < Date.now() - TRASH_DAYS * 864e5) {
    const gone = new Set(this.all().filter(r => r.f.del === 1 && pick(r)).map(r => r.id)); if (!gone.size) return [];
    for (let grew = true; grew;) { grew = false; for (const r of this.recs.values()) if (r.f.del !== 2 && !gone.has(r.id) && (gone.has(r.f.db) || gone.has(r.f.work))) { gone.add(r.id); grew = true; } }
    this.change(put => { for (const id of gone) put(id, this.get(id).k, { del: 2 }); });
    return [...gone];
  }
}

// ── 칸의 뜻 ──
export const isGrade = p => p.f.type === 'stars' || (p.f.type === 'select' && (p.f.role === 'rate' || p.f.tier === true));
const DOING = /중$|진행/, WANT = /싶|나중|예정|찜/, DONE = /완독|완료|봤|다 읽|다 봄|엔딩|끝/;
export const phase = v => !v ? '' : WANT.test(v) ? 'want' : DONE.test(v) ? 'done' : DOING.test(v) ? 'doing' : 'stop';
export const options = (p, used = []) => p.f.type === 'stars' ? [5, 4, 3, 2, 1] : [...new Set([...(p.f.options || []), ...used])];
// 높은 평가: 별 4개 이상, 또는 위에서 3분의 1에 드는 줄
export const isHigh = (p, v) => p.f.type === 'stars' ? v >= 4 : (i => i >= 0 && i < Math.max(1, Math.round((p.f.options || []).length / 3)))((p.f.options || []).indexOf(v));
