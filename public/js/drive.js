// 사용자 본인의 구글 드라이브(앱 전용 숨김 공간)에 백업하고 합칩니다. 만든 사람의 서버는 없습니다.
// 기록은 gotgan.json 하나에, 표지는 그림마다 따로 둡니다.
import { clean, mergeRecord } from './model.js';
import { isCover } from './covers.js';
const FILES = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', MAIN = 'gotgan.json', FORMAT = 7;
export class DriveError extends Error { constructor(code, detail = '') { super(code); this.code = code; this.detail = detail; } }
const enc = encodeURIComponent;

export function driveApi(token, fetcher = fetch) {
  const call = async (url, opt = {}) => {
    let r; try { r = await fetcher(url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(90000) }); } catch { throw new DriveError('offline'); }
    if (r.ok) return r;
    let why = ''; try { const e = (await r.json()).error; why = e?.errors?.[0]?.reason || e?.status || ''; } catch { /* 내용 없는 오류 */ }
    throw new DriveError(r.status === 401 ? 'expired' : /storageQuota/.test(why) ? 'full' : r.status === 403 && /insufficient|scope/i.test(why) ? 'scope' : r.status === 429 || /rateLimit/i.test(why) ? 'busy' : r.status >= 500 ? 'busy' : 'drive', `${r.status} ${why}`);
  };
  const upload = async (id, meta, type, body) => {
    const b = 'gotgan' + crypto.randomUUID().replace(/-/g, ''), part = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(id ? meta : { ...meta, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`;
    return (await call(`${UP}${id ? '/' + enc(id) : ''}?uploadType=multipart&fields=id`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: new Blob([part, body, `\r\n--${b}--`]) })).json();
  };
  return {
    async list() {
      const out = []; let next = '';
      do { const q = new URLSearchParams({ spaces: 'appDataFolder', pageSize: '1000', fields: 'nextPageToken,files(id,name,createdTime,modifiedTime,appProperties)', ...(next ? { pageToken: next } : {}) }), j = await (await call(`${FILES}?${q}`)).json(); out.push(...j.files || []); next = j.nextPageToken; } while (next);
      return out;
    },
    text: async id => (await call(`${FILES}/${enc(id)}?alt=media`)).text(), upload,
    remove: async id => { await call(`${FILES}/${enc(id)}`, { method: 'DELETE' }); },
    email: async () => (await (await call('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json()).user?.emailAddress || ''
  };
}

const ahead = (mine, theirs) => !theirs || (mine.g || 0) > (theirs.g || 0) || Object.keys(mine.t).some(k => mine.t[k] > (theirs.t[k] ?? 0));
const topOf = recs => recs.reduce((n, r) => Math.max(n, ...Object.values(r.t)), 0);
export const pending = (recs, mark) => recs.filter(r => Object.values(r.t).some(t => t > 1 && t > mark)).length;

// 한 번 맞추기: 받아서 합치고, 이 기기에만 있는 것이 있으면 올립니다. 몇 번을 불러도 결과가 같습니다.
// host: { all(), merge(list), known(), cover(key), coverKeys(), putCover(key, data) }
export async function sync(api, host, { rev = '', force = false } = {}) {
  const files = await api.list(), mains = files.filter(f => f.name === MAIN).sort((a, b) => a.createdTime < b.createdTime ? -1 : a.createdTime > b.createdTime ? 1 : a.id < b.id ? -1 : 1);
  const remote = new Map(); let got = 0, unread = false;
  const fresh = !force && mains.length === 1 && rev && mains[0].appProperties?.rev === rev;
  if (!fresh) for (const f of mains) {
    let j; try { j = JSON.parse(await api.text(f.id)); } catch (e) { if (e instanceof DriveError) throw e; unread = true; continue; }
    if (j?.format > FORMAT) throw new DriveError('newer'); if (!Array.isArray(j?.recs)) { unread = true; continue; }
    for (const raw of j.recs) { const r = clean(raw); if (r) remote.set(r.id, mergeRecord(remote.get(r.id), r)); }
  }
  // 백업이 깨졌으면 덮어쓰지 않고 이름을 바꿔 남겨 둡니다.
  if (unread) { if (mains.length > 1 || remote.size) throw new DriveError('broken'); await api.upload(mains[0].id, { name: 'broken-' + Date.now() + '.json' }, 'application/json', await api.text(mains[0].id)); mains.length = 0; }
  if (remote.size) got = host.merge([...remote.values()], remote);
  const recs = host.all(), mark = topOf(recs), keep = mains[0];
  const need = fresh ? pending(recs, host.mark ?? 0) > 0 : !keep || mains.length > 1 || recs.some(r => ahead(r, remote.get(r.id)));
  const used = new Set(recs.filter(r => r.k === 'work' && r.f.del !== 2 && r.f.cover).map(r => r.f.cover)), stored = new Map(files.filter(f => f.name.startsWith('cover-')).map(f => [f.name.slice(6), f])), here = new Set(await host.coverKeys());
  // 표지를 먼저 올려야 다른 기기가 기록만 보고 표지를 못 찾는 일이 없습니다.
  for (const key of used) if (here.has(key) && !stored.has(key)) { const data = await host.cover(key); if (data) await api.upload('', { name: 'cover-' + key }, 'text/plain', data); }
  let now = keep?.appProperties?.rev || '';
  if (need) { now = crypto.randomUUID(); await api.upload(keep?.id || '', { name: MAIN, appProperties: { rev: now } }, 'application/json', JSON.stringify({ app: 'gotgan', format: FORMAT, recs })); for (const f of mains.slice(1)) await api.remove(f.id); }
  let covers = 0;
  for (const key of used) if (!here.has(key) && stored.has(key)) { const data = await api.text(stored.get(key).id); if (isCover(data)) { await host.putCover(key, data); covers++; } }
  // 아무 작품도 쓰지 않는 표지는 일주일 뒤에 치웁니다.
  for (const [key, f] of stored) if (!used.has(key) && Date.parse(f.createdTime) < Date.now() - 6048e5) await api.remove(f.id);
  return { got, sent: need, covers, rev: now, mark };
}
export async function eraseAll(api) { for (const f of await api.list()) await api.remove(f.id); }
