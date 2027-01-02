// 이 기기에 저장하기(IndexedDB). 바뀐 낱장만, 저장된 것과 합쳐서 씁니다.
// 그래서 탭을 여러 개 열어도 서로의 기록을 덮어쓰지 않습니다.
import { clean, mergeRecord } from './model.js';
const NAME = 'gotgan', want = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function openStore() {
  const db = await new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('rec', { keyPath: 'id' }); r.result.createObjectStore('cover'); r.result.createObjectStore('meta'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  db.onversionchange = () => db.close();
  const tx = (names, mode, fn) => new Promise((ok, no) => { const t = db.transaction(names, mode); let out; t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('write')); Promise.resolve(fn(t)).then(v => { out = v; }, e => { try { t.abort(); } catch { /* 이미 끝남 */ } no(e); }); });
  const read = (s, fn) => tx(s, 'readonly', t => want(fn(t.objectStore(s))));
  return {
    load: () => read('rec', s => s.getAll()),
    // 합친 결과가 화면의 것과 다르면(다른 탭이 먼저 고침) 그 낱장들을 돌려줍니다.
    write: recs => tx('rec', 'readwrite', async t => {
      const s = t.objectStore('rec'), newer = [];
      await Promise.all(recs.map(async r => { const old = clean(await want(s.get(r.id))), m = mergeRecord(r, old || r); s.put(m); if (m !== r) newer.push(m); }));
      return newer;
    }),
    remove: ids => tx('rec', 'readwrite', t => { for (const id of ids) t.objectStore('rec').delete(id); }),
    get: key => read('meta', s => s.get(key)), set: (key, v) => tx('meta', 'readwrite', t => { t.objectStore('meta').put(v, key); }),
    cover: key => read('cover', s => s.get(key)), putCover: (key, data) => tx('cover', 'readwrite', t => { t.objectStore('cover').put(data, key); }),
    coverKeys: () => read('cover', s => s.getAllKeys()), dropCover: key => tx('cover', 'readwrite', t => { t.objectStore('cover').delete(key); }),
    wipe: () => tx(['rec', 'cover', 'meta'], 'readwrite', t => { for (const n of ['rec', 'cover', 'meta']) t.objectStore(n).clear(); })
  };
}
// 저장소를 못 쓰는 창(일부 시크릿 창)에서는 기억만 합니다.
export function memoryStore() {
  const cover = new Map(), meta = new Map();
  return { temporary: true, load: async () => [], write: async () => [], remove: async () => {}, get: async k => meta.get(k), set: async (k, v) => { meta.set(k, v); }, cover: async k => cover.get(k), putCover: async (k, v) => { cover.set(k, v); }, coverKeys: async () => [...cover.keys()], dropCover: async k => { cover.delete(k); }, wipe: async () => { cover.clear(); meta.clear(); } };
}
// 6.0 이하의 저장소. 읽기만 하고 지우지 않습니다.
export async function readLegacy() {
  const names = await indexedDB.databases?.().catch(() => null); if (names && !names.some(d => d.name === 'damadum')) return null;
  const db = await new Promise(ok => { const r = indexedDB.open('damadum'); let made = false; r.onupgradeneeded = () => { made = true; r.transaction.abort(); }; r.onsuccess = () => ok(made ? null : r.result); r.onerror = () => ok(null); });
  if (!db) return null;
  try { if (!db.objectStoreNames.contains('s')) return null; const s = db.transaction('s').objectStore('s'); for (const k of ['state5', 'state4', 'state2', 'state']) { const v = await want(s.get(k)); if (v?.dbs?.length) return v; } return null; } finally { db.close(); }
}
