// 파일로 내보내고 불러오기. 6.0 이하의 백업과 노션 CSV도 읽습니다.
import { clean, clip, fit, uid, titleKey, TYPES, words } from './model.js';
import { TEMPLATES, COLORS, makeDb } from './templates.js';
import { isCover, coverKey } from './covers.js';

// ── 6.0 이하 → 지금 ── 같은 자료를 두 기기에서 옮겨도 같은 낱장이 되도록 원래의 id와 시각을 씁니다.
const oldId = v => typeof v === 'string' && /^[\w-]{3,40}$/.test(v) ? v : uid();
const ROLES = [['rate', p => p.type === 'stars'], ['rate', p => p.type === 'select' && !p.tier && /별점|평점|등급|점수/.test(p.name)], ['state', p => p.type === 'select' && (p.state || (/상태/.test(p.name) && !/연재/.test(p.name)))], ['num', p => p.type === 'number' && !/^총|전체/.test(p.name) && /진도|화|회차|쪽|시간/.test(p.name)], ['url', p => p.type === 'url'], ['genre', p => p.type === 'multi' && /장르/.test(p.name)], ['tags', p => p.type === 'multi' && /키워드|태그|소재/.test(p.name)], ['by', p => /^(작가|저자|감독|개발사)$/.test(p.name) && p.type === 'text'], ['site', p => p.type === 'text' && p.name === '플랫폼'], ['review', p => p.type === 'long' && /감상|메모|후기/.test(p.name)]];
export function setRoles(props) { const used = new Set(props.map(p => p.role).filter(Boolean)); for (const [role, is] of ROLES) { if (used.has(role)) continue; const p = props.find(p => !p.role && is(p)); if (p) { p.role = role; used.add(role); } } return props; }
export async function fromLegacy(saved) {
  const recs = [], covers = {}, sec = v => Number.isFinite(+v) && +v > 1e9 ? +v : 1e12;
  const rec = (id, k, f, at) => { const r = { id, k, f: {}, t: {} }; for (const key in f) if (f[key] != null) { r.f[key] = f[key]; r.t[key] = at; } recs.push(r); };
  const addWork = async (x, dbId, props, del) => {
    const title = clip(x?.title, 200); if (!title) return; const id = oldId(x.id), at = sec(x.at), ed = Math.max(at, sec(x.ed)); let cover = null;
    if (isCover(x.cover)) { cover = await coverKey(x.cover); covers[cover] = x.cover; }
    const f = { db: dbId, title, cover, at, ed, del: del ? 1 : 0 }; for (const p of props) { const v = fit(p.type, x.v?.[p.old]); if (v !== null) f['v:' + p.id] = v; }
    rec(id, 'work', f, ed); if (del) recs.at(-1).t.del = Math.max(ed, sec(del));
    (Array.isArray(x.notes) ? x.notes : []).forEach((z, i) => { const text = clip(z?.text, 500); if (text) rec(`${id}.n${sec(z.at)}.${i}`, 'note', { work: id, text, pos: clip(z.pos, 60), at: sec(z.at), del: 0 }, sec(z.at)); });
  };
  const addDb = async (d, i, del) => {
    const id = oldId(d.id), kind = d.kind === '기타' || !TEMPLATES[d.kind] ? '직접 만들기' : d.kind, at = Math.max(1e12, ...(d.items || []).map(x => sec(x.at)));
    let list = Array.isArray(d.props) ? d.props : null;
    if (!list) { const t = TEMPLATES[kind].props; list = t.map((p, n) => ({ ...p, id: 'p' + n })); const M = { author: 'by', genres: 'genre', keywords: 'tags', rating: 'rate', read: 'state', review: 'review', url: 'url' }; if (d.scale === 'grade') { const r = list.find(p => p.role === 'rate'); Object.assign(r, { type: 'select', options: ['Legend', 'SSS', 'SS', 'S', 'A+', 'A', 'A-', 'B', 'C'] }); } for (const x of d.items || []) { x.v = {}; for (const k in M) { const p = list.find(p => p.role === M[k]); if (p) x.v[p.id] = x[k]; } } }
    const props = setRoles(list.map((p, n) => ({ id: `${id}.${oldId(p.id)}`, old: p.id, ord: n, name: clip(p.name, 30) || '이름 없음', type: Object.hasOwn(TYPES, p.type) ? p.type : 'text', ...(p.tier ? { tier: true } : {}), ...(p.state ? { state: 1 } : {}), ...(p.role ? { role: p.role } : {}), ...(p.unit ? { unit: clip(p.unit, 8) } : {}), ...(/select|multi/.test(p.type) ? { options: words(Array.isArray(p.options) ? p.options : []).concat((p.options || []).slice(30).map(o => clip(o, 40)).filter(Boolean)) } : {}) })));
    rec(id, 'db', { name: clip(d.name, 60) || '내 데이터베이스', kind, color: COLORS[d.color] ? d.color : TEMPLATES[kind].color, ord: i, del: del ? 1 : 0 }, at); if (del) recs.at(-1).t.del = Math.max(at, sec(del));
    for (const { id: pid, old, state, ...f } of props) rec(pid, 'prop', { ...f, db: id, del: 0 }, at);
    for (const x of d.items || []) await addWork(x, id, props); return [id, props];
  };
  const made = new Map(); let i = 0; for (const d of saved.dbs || []) if (d && typeof d === 'object' && !d.ex) made.set(d.id, await addDb(d, i++));
  for (const b of Array.isArray(saved.bin52) ? saved.bin52 : []) { if (b.db) await addDb(b.db, i++, b.at || 1); else if (b.item) { const hit = made.get(b.dbid); if (hit) await addWork(b.item, hit[0], hit[1], b.at || 1); } }
  return { recs: recs.map(clean).filter(Boolean), covers };
}

export const exportJson = (recs, covers) => JSON.stringify({ app: 'gotgan', format: 7, saved: new Date().toISOString(), recs: recs.filter(r => r.f.del !== 2), covers });
export async function readJson(text) {
  const j = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (j?.app === 'damadum' && Array.isArray(j.dbs)) return fromLegacy(j);
  if (j?.app !== 'gotgan' || !Array.isArray(j.recs)) throw new Error('format'); if (j.format > 7) throw new Error('newer');
  const covers = {}; for (const [k, v] of Object.entries(j.covers || {})) if (isCover(v) && await coverKey(v) === k) covers[k] = v;
  return { recs: j.recs.map(clean).filter(Boolean), covers };
}
// 파일의 기록을 지금 기록에 더합니다. 지금 것이 더 새로우면 그대로 두고, 지운 것은 되살립니다.
export function importPlan(book, recs) { const n = { add: 0, revive: 0, same: 0 }; for (const r of recs) if (r.k === 'work' && !r.f.del) { const a = book.get(r.id); n[!a ? 'add' : a.f.del ? 'revive' : 'same']++; } return n; }
export function importInto(book, recs) {
  const dead = new Set(recs.filter(r => !r.f.del && book.get(r.id)?.f.del).map(r => r.id)), before = new Set(book.recs.keys());
  book.merge(recs, 'edit');
  const undoRevive = dead.size ? book.change(put => { for (const r of recs) if (dead.has(r.id)) put(r.id, r.k, { ...r.f, del: 0 }); }) : () => {};
  return () => { undoRevive(); book.change(put => { for (const r of recs) if (!before.has(r.id)) put(r.id, r.k, { del: 2 }); }); };
}

// ── CSV ──
export function parseCsv(t, sep = ',') { const R = [[]]; let c = '', q = false; t = t.replace(/^\uFEFF/, ''); for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else q = false; } else if (x === '"' && !c) q = true; else if (x === sep) { R.at(-1).push(c); c = ''; } else if (x === '\n') { R.at(-1).push(c.replace(/\r$/, '')); c = ''; R.push([]); } else c += x; } R.at(-1).push(c); return R.filter(r => r.some(x => x.trim())); }
const cell = v => { v = Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : String(v ?? ''); if (/^[\s\uFEFF]*[=+@\-]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
export function exportCsv(book, db) { const ps = book.props(db); return '\uFEFF' + [['작품명', ...ps.map(p => p.f.name), '한 줄 기록'], ...book.works(db).map(w => [w.f.title, ...ps.map(p => book.value(w, p)), book.notes(w.id).map(n => n.f.text).join(' / ')])].map(r => r.map(cell).join(',')).join('\r\n'); }
// 열 이름과 내용을 보고 칸 형식을 정합니다.
export function guess(name, V) {
  const all = re => V.every(v => re.test(v)), P = (type, more) => ({ name: clip(name, 30), type, ...more }), parts = V.flatMap(v => v.split(',').map(x => x.trim()).filter(Boolean)), pu = [...new Set(parts)], u = [...new Set(V)];
  if (!V.length) return P('text'); if (all(/^https?:\/\//)) return P('url'); if (all(/^(yes|no)$/i)) return P('check'); if (V.every(v => fit('date', v))) return P('date');
  if (/별점|평점|rating/i.test(name) && V.every(v => /^([1-5]|[★⭐]+)$/.test(v) && fit('stars', v))) return P('stars'); if (all(/^-?[\d,]+(\.\d+)?$/)) return P('number');
  if (/감상|메모|후기|소개|줄거리/.test(name) || V.some(v => v.length > 60 && !v.split(',').every(x => x.trim().length < 20))) return P('long'); if (/작가|저자|감독/.test(name)) return P('text');
  if (/장르|태그|키워드/.test(name) || (V.some(v => v.includes(',')) && pu.length < parts.length * .7)) return P('multi', { options: pu.slice(0, 300) });
  return u.length <= 15 && (u.length < V.length * .6 || u.length < 4) ? P('select', { options: u }) : P('text');
}
export function importCsv(put, text, fileName) {
  const [H = [], ...R] = parseCsv(text), ti = Math.max(0, H.findIndex(h => /^(작품명|작품 ?제목|제목|이름|name|title)$/i.test(h.trim()))), cols = H.map((h, i) => [h.trim(), i]).filter(([h, i]) => h && i !== ti).slice(0, 40), rows = R.filter(r => clip(r[ti], 200)); if (!H.length || !rows.length) throw new Error('empty');
  const props = setRoles(cols.map(([h, i]) => guess(h, R.map(r => (r[i] || '').trim()).filter(Boolean)))), name = clip(fileName.replace(/\.(csv|tsv)$/i, '').replace(/\s[0-9a-f]{32}.*$/, '').replace(/_all$/, ''), 60) || '불러온 데이터베이스', id = makeDb(put, uid, '직접 만들기', { name, props }), t = Date.now();
  rows.forEach((r, n) => { const f = { db: id, title: clip(r[ti], 200), at: t - n, del: 0 }; cols.forEach(([, i], c) => { f[`v:${id}.${c}`] = fit(props[c].type, (r[i] || '').trim()); }); put(uid(), 'work', f); });
  return { id, name, count: rows.length };
}

// ── 여러 편 붙여넣기(표) ── 첫 줄이 열 이름이면 이름으로, 아니면 정해진 순서로 읽습니다.
const ALIAS = { title: /^(제목|작품명|작품제목|title)$/i, by: /^(작가|저자|감독|개발사)$/, genre: /^(장르)$/, tags: /^(키워드|태그)$/, rate: /^(별점|평점|티어)$/, num: /^(진도|회차)$/, state: /^(상태|읽기상태|시청상태)$/, url: /^(링크|주소|url)$/i, review: /^(감상평|감상|메모)$/ };
export function readTable(book, db, text) {
  const rows = parseCsv(text, '\t'), name = s => s.replace(/\s/g, ''), ps = book.props(db), heads = (rows[0] || []).map(h => Object.keys(ALIAS).find(k => ALIAS[k].test(name(h))) || ps.find(p => name(p.f.name) === name(h))?.id || ''), header = heads.includes('title') && heads.filter(Boolean).length > 1;
  const order = header ? heads : ['title', 'by', 'genre', 'rate', 'num', 'state'], bad = [];
  const items = (header ? rows.slice(1) : rows).map(r => { const out = { title: '', f: {} }; order.forEach((h, i) => { const v = (r[i] || '').trim(); if (!h || !v) return; if (h === 'title') { out.title = clip(v, 200); return; } const p = book.role(db, h) || book.get(h); const x = p && fit(p.f.type, v); if (x === null || x === undefined) bad.push(`${clip(r[order.indexOf('title')], 20)} · ${v}`); else out.f['v:' + p.id] = x; }); return out; }).filter(x => x.title);
  return { items, bad, header };
}
export const dupKey = titleKey;
