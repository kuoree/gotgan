// 설정, 백업, 데이터베이스 만들기와 고치기, 휴지통, 전체 검색.
import { app, connectAndSync, sayDrive } from '../app.js';
import { uid, clip, flat, TYPES, TRASH_DAYS, isGrade } from '../model.js';
import { TEMPLATES, COLORS, makeDb } from '../templates.js';
import { exportJson, exportCsv, readJson, importPlan, importInto, importCsv } from '../files.js';
import { google } from '../google.js';
import { VERSION } from '../config.js';
import { $, $$, esc, icon, sheet, toast, cover, ago, day, download, fileName } from './dom.js';
import { show, paintCovers } from './home.js';
import { openWork } from './work.js';
const { book } = app, on = (d, map) => d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b && map[b.dataset.x]) map[b.dataset.x](b); });
const today = () => new Date().toLocaleDateString('sv');
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ── 백업 ──
export function openBackup(restore = false) {
  google.prepare().catch(() => { app.drive.error ||= 'load'; paint(); });
  const d = sheet(restore ? '예전 기록 불러오기' : '백업', '<div id="bk"></div>', { onclose: () => { alive = false; } }); let alive = true;
  const paint = () => {
    if (!alive) return; const g = app.drive, n = g.on ? app.pending() : 0;
    $('#bk', d).innerHTML = `<div class="card"><h3>내 구글 드라이브</h3>${g.on ? `<p>${esc(g.email)}</p><p class="${g.error ? 'bad' : 'soft'}">${g.busy ? '백업하고 있어요.' : g.error ? esc(sayDrive(g.error)) : n ? '아직 백업하지 않은 변경이 있어요.' : g.at ? `${ago(g.at)}에 백업했어요.` : ''}</p>` : `<p class="soft">${restore ? '전에 백업한 계정으로 연결하면 기록이 돌아와요.' : '기기를 바꾸거나 브라우저 데이터를 지워도 되찾을 수 있어요. 폰과 PC에서 같은 기록을 볼 수도 있고요.'}</p>${g.error ? `<p class="bad">${esc(sayDrive(g.error))}</p>` : ''}`}
    <div class="row"><button class="main" data-x="sync"${g.busy ? ' disabled' : ''}>${g.on ? '지금 백업' : restore ? '구글에서 불러오기' : '구글 드라이브 연결'}</button>${['blocked', 'closed', 'load'].includes(g.error) ? '<button class="line" data-x="leave">구글 페이지로 가서 연결</button>' : ''}</div>
    ${g.on ? `<label class="row" style="margin-top:16px"><input type="checkbox" id="bA"${g.auto ? ' checked' : ''}><span class="grow">담거나 고치면 자동으로 백업<br><small class="soft">구글 창이 잠깐 떴다 닫힐 수 있어요.</small></span></label><div class="row"><button class="text" data-x="other">다른 계정으로</button><button class="text" data-x="off">연결 끊기</button></div>` : '<p class="soft small" style="margin-top:12px">앱 전용 숨김 공간만 써요. 드라이브의 다른 파일은 볼 수 없고, 만든 사람도 기록을 볼 수 없어요.</p>'}</div>
    <div class="card"><h3>파일</h3><p class="soft">${restore ? '취향곳간 백업(JSON)이나 노션에서 내보낸 CSV를 고르세요.' : '구글을 쓰지 않는다면 가끔 파일로 저장해 두세요.'}</p><div class="row">${restore ? '' : '<button class="line" data-x="save">파일로 저장</button>'}<button class="line" data-x="load">파일 불러오기</button></div></div>`;
  }; paint(); const keep = setInterval(paint, 1500); d.addEventListener('close', () => clearInterval(keep));
  const go = async other => { const r = await connectAndSync({ other }); paint(); if (r) { if (restore) d.close(); toast(r.got && restore ? '기록을 불러왔어요.' : r.got ? '다른 기기의 기록을 합치고 백업했어요.' : restore ? '이 계정에는 아직 백업이 없어요. 지금 기록으로 백업을 시작했어요.' : '백업했어요.'); } };
  on(d, { sync: () => go(false), other: () => go(true), leave: () => google.leave(app.drive.email), save: saveFile, load: () => importFile(() => d.open && d.close()), off: () => openOff(paint) });
  d.addEventListener('change', e => { if (e.target.id === 'bA') app.setAuto(e.target.checked); });
}
function openOff(done) { const d = sheet('연결 끊기', `<p>이 기기의 기록은 그대로 남아요.</p><div class="row" style="margin-top:16px"><button class="main" data-x="keep">백업은 두고 끊기</button><button class="line bad" data-x="erase">드라이브 백업도 지우기</button></div>`); const end = async erase => { if (erase && !google.token) return toast('먼저 "지금 백업"을 눌러 구글에 연결해 주세요.'); if (erase && !confirm('드라이브에 있는 취향곳간 백업을 모두 지울까요?\n되돌릴 수 없어요.')) return; const e = await app.disconnect(erase); if (e) return toast(sayDrive(e)); d.close(); done(); toast(erase ? '드라이브 백업을 지우고 연결을 끊었어요.' : '연결을 끊었어요.'); }; on(d, { keep: () => end(false), erase: () => end(true) }); }
async function saveFile() { const recs = book.all(); download(`취향곳간 백업 ${today()}.json`, exportJson(recs, await app.allCovers(recs)), 'application/json'); toast('백업 파일을 저장했어요. 감상 기록이 들어 있으니 공개된 곳에 올리지 마세요.'); }
export function importFile(done) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,.csv,.tsv,application/json,text/csv';
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return; if (f.size > 2e8) return toast('200MB보다 작은 파일을 골라 주세요.');
    try {
      const text = await f.text();
      if (/\.(csv|tsv)$/i.test(f.name)) { let r; const undo = book.change(put => { r = importCsv(put, text, f.name); }); done?.(); show(r.id, 'shelf'); return toast(`${r.name}에 ${r.count}편을 불러왔어요.`, '되돌리기', undo); }
      const { recs, covers } = await readJson(text), n = importPlan(book, recs); if (!recs.length) throw new Error('empty'); if (!confirm(`이 파일에서\n\n새로 담을 작품 ${n.add}편\n되살릴 작품 ${n.revive}편\n이미 있는 작품 ${n.same}편\n\n지금 기록과 합칠까요? 더 최근에 고친 내용이 남아요.`)) return;
      await app.addCovers(covers); const undo = importInto(book, recs); app.backup(); done?.(); const first = recs.find(r => r.k === 'db' && !r.f.del); if (first) show(first.id); toast(`${n.add + n.revive}편을 불러왔어요.`, '되돌리기', undo);
    } catch (e) { toast(e.message === 'newer' ? '더 새 버전에서 만든 파일이에요. 이 페이지를 새로 고쳐 주세요.' : '읽을 수 없는 파일이에요. 취향곳간 백업(JSON)이나 CSV를 골라 주세요.'); }
  }; i.click();
}

// ── 설정 ──
export function openSettings() {
  const theme = document.documentElement.dataset.theme || 'auto', t = book.trash().length, how = app.install ? '<button class="main" data-x="install">앱으로 설치</button>' : '';
  const d = sheet('설정', `${installed() ? '' : `<div class="card"><h3>홈 화면에 추가</h3><p class="soft">${ios ? 'Safari 아래의 공유 버튼을 누르고 "홈 화면에 추가"를 고르세요. 추가한 앱은 저장 공간이 따로라서, 이미 담은 기록은 구글 드라이브 백업으로 옮겨야 해요.' : '앱처럼 바로 열려요. 안드로이드에서는 웹툰 앱의 공유 메뉴에서 바로 담을 수도 있어요.'}</p>${how ? `<div class="row">${how}</div>` : ios ? '' : '<p class="soft small">브라우저 메뉴에서 "앱 설치" 또는 "홈 화면에 추가"를 고르세요.</p>'}</div>`}
  <div class="f"><b>화면</b><div class="seg" id="sT">${[['auto', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']].map(([k, n]) => `<button data-theme-to="${k}" aria-pressed="${k === theme}">${n}</button>`).join('')}</div></div>
  <div class="f"><b>기록</b><div class="row"><button class="line" data-x="backup">백업과 불러오기</button><button class="line" data-x="trash">휴지통${t ? ' ' + t : ''}</button><button class="line" data-x="days">며칠 전으로</button></div></div>
  <div class="f"><b>이 기기에서 모두 지우기</b><p class="soft small" style="margin-bottom:10px">함께 쓰는 기기라면 떠나기 전에 지우세요. 드라이브 백업은 남아요.</p><button class="line bad" data-x="wipe">기기의 기록 지우기</button></div><p class="soft small" style="margin-top:26px">취향곳간 ${VERSION}</p>`);
  on(d, { backup: () => { d.close(); openBackup(); }, trash: () => { d.close(); openTrash(); }, days: () => { d.close(); openDays(); }, install: () => app.install?.(), wipe: async () => { const n = app.drive.on ? app.pending() : 1; if (confirm(`${n ? '백업하지 않은 기록이 있어요. 지우면 되찾을 수 없어요.\n\n' : ''}이 기기의 취향곳간 기록을 모두 지울까요?`)) await app.wipe(); } });
  $('#sT', d).onclick = e => { const k = e.target.dataset.themeTo; if (!k) return; try { k === 'auto' ? localStorage.removeItem('gotgan.theme') : localStorage.setItem('gotgan.theme', k); } catch { /* 이번만 적용 */ } k === 'auto' ? delete document.documentElement.dataset.theme : document.documentElement.dataset.theme = k; for (const b of $$('#sT button', d)) b.setAttribute('aria-pressed', b === e.target); };
}
function openTrash() {
  const d = sheet('휴지통', '<div id="tr"></div>'), paint = () => { const L = book.trash(); $('#tr', d).innerHTML = L.length ? `<p class="soft small">${TRASH_DAYS}일이 지나면 완전히 지워져요.</p>${L.map(r => `<div class="hit"><span class="grow"><strong>${esc(r.f.title || r.f.name)}</strong><small>${r.k === 'db' ? `데이터베이스 · ${book.works(r.id).length}편` : esc(book.get(r.f.db)?.f.name)} · ${ago(r.t.del)}</small></span><button class="line" data-x="back" data-i="${esc(r.id)}">되살리기</button></div>`).join('')}<div class="row" style="margin-top:18px"><button class="line bad" data-x="empty">비우기</button></div>` : '<p class="soft">비어 있어요.</p>'; }; paint();
  on(d, { back: b => { const r = book.get(b.dataset.i); book.change(put => put(r.id, r.k, { del: 0 })); app.backup(); paint(); toast(`${r.f.title || r.f.name} 되살렸어요.`); }, empty: () => { if (!confirm('휴지통을 비울까요? 되돌릴 수 없어요.')) return; book.purge(() => true); app.backup(); paint(); } });
}
async function openDays() { const L = await app.days(), d = sheet('며칠 전으로', L.length ? `<p class="soft">실수로 많이 고쳤을 때 쓰세요. 그 뒤에 새로 담은 작품은 그대로 남아요.</p>${L.map(x => `<div class="hit"><span class="grow"><strong>${day(x.at)}</strong><small>${x.works}편</small></span><button class="line" data-x="go" data-i="${esc(x.day)}">돌아가기</button></div>`).join('')}` : '<p class="soft">아직 보관한 날이 없어요. 작품을 담고 다음에 열 때부터 하루에 한 번씩 보관해요.</p>'); on(d, { go: async b => { try { const undo = await app.goBack(b.dataset.i); d.close(); toast('그때의 기록으로 되돌렸어요.', '취소', undo); } catch { toast('이 날의 기록을 읽지 못했어요.'); } } }); }

// ── 데이터베이스 ──
export function newDb() {
  let kind = '웹툰'; const d = sheet('새 데이터베이스', `<form><div class="f" style="margin-top:0"><b>무엇을 모을까요?</b><div class="chips" id="nK">${Object.keys(TEMPLATES).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${k}</button>`).join('')}</div></div><label class="f"><span>이름</span><input id="nN" maxlength="60" value="내 웹툰"></label><p class="soft small" id="nP" style="margin-top:12px"></p><div class="foot"><button class="main">만들기</button></div></form>`), name = $('#nN', d), list = () => { $('#nP', d).textContent = '들어 있는 칸: ' + TEMPLATES[kind].props.map(p => p.name).join(', ') + '. 만든 뒤에 바꿀 수 있어요.'; }; list();
  $('#nK', d).onclick = e => { const k = e.target.dataset.k; if (!k) return; if (!name.value.trim() || name.value === '내 ' + kind) name.value = k === '직접 만들기' ? '' : '내 ' + k; kind = k; for (const b of $$('#nK button', d)) b.setAttribute('aria-pressed', b === e.target); list(); };
  $('form', d).onsubmit = e => { e.preventDefault(); const n = clip(name.value, 60); if (!n) return name.focus(); let id; book.change(put => { id = makeDb(put, uid, kind, { name: n }); }); d.close(); show(id, 'shelf'); app.backup(); };
}
const NEW = { stars: ['별점', { type: 'stars' }], tier: ['티어 (S~D)', { type: 'select', tier: true, options: ['S', 'A', 'B', 'C', 'D'] }], select: ['하나 고르기', { type: 'select', options: [] }], multi: ['여러 개 고르기', { type: 'multi', options: [] }], text: ['글', { type: 'text' }], long: ['긴 글', { type: 'long' }], number: ['숫자', { type: 'number' }], date: ['날짜', { type: 'date' }], check: ['체크', { type: 'check' }], url: ['링크', { type: 'url' }] };
function addProp(db, done, only) {
  const keys = only || Object.keys(NEW); let kind = keys[0]; const d = sheet(only ? '새 기준' : '새 칸', `<form><label class="f" style="margin-top:0"><span>이름</span><input id="pN" maxlength="30" placeholder="${only ? '예) 그림체, 눈물 버튼, 다시 보고 싶은 정도' : '예) 최애 캐릭터'}"></label><div class="f"><b>${only ? '줄' : '형식'}</b><div class="chips" id="pK">${keys.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${NEW[k][0]}</button>`).join('')}</div></div><label class="f" id="pO" hidden><span>고를 것 <small>(쉼표로 나눠 적기)</small></span><input placeholder="예) 최고, 좋음, 보통"></label><div class="foot"><button class="main">추가</button></div></form>`), name = $('#pN', d), opt = $('#pO', d), paint = () => { opt.hidden = kind !== 'select'; for (const b of $$('#pK button', d)) b.setAttribute('aria-pressed', b.dataset.k === kind); }; paint(); name.focus();
  $('#pK', d).onclick = e => { if (e.target.dataset.k) { kind = e.target.dataset.k; paint(); } };
  $('form', d).onsubmit = e => { e.preventDefault(); const n = clip(name.value, 30), f = structuredClone(NEW[kind][1]), o = [...new Set($('input', opt).value.split(/[,，]/).map(x => clip(x, 40)).filter(Boolean))]; if (!n) { name.focus(); return toast('이름을 적어 주세요.'); } if (book.props(db).some(p => p.f.name === n)) return toast('같은 이름의 칸이 있어요.'); if (kind === 'select') { if (only && o.length < 2) return toast('줄을 두 개 이상 적어 주세요.'); f.options = o; if (only) f.tier = true; } if (!book.rate(db) && (kind === 'stars' || f.tier)) f.role = 'rate'; const ps = book.props(db), id = `${db}.${uid()}`; book.change(put => put(id, 'prop', { db, name: n, ord: Math.max(-1, ...ps.map(p => p.f.ord ?? 0)) + 1, del: 0, ...f })); d.close(); app.backup(); done(id); };
}
export const newTier = db => addProp(db.id, id => { app.ui.tier[db.id] = id; show(db.id, 'tier'); toast('새 기준을 만들었어요. 표지를 옮겨 보세요.'); }, ['tier', 'stars', 'select']);
// 고를 것(줄)의 이름, 순서를 고치면 이미 담은 작품의 값도 함께 바뀝니다.
function editOptions(id, done) {
  const p = book.get(id); let L = (p.f.options || []).map(o => ({ was: o, now: o })); const d = sheet(p.f.name, '<div id="oL"></div><button class="text" data-x="add">+ 추가</button><div class="foot"><button class="main" data-x="ok">저장</button></div>'), box = $('#oL', d), paint = () => { box.innerHTML = L.map((o, i) => `<div class="pe"><input data-i="${i}" value="${esc(o.now)}" maxlength="40" aria-label="${i + 1}번째"><button class="ic" data-x="up" data-i="${i}" aria-label="위로"${i ? '' : ' disabled'}>${icon('up')}</button><button class="ic" data-x="down" data-i="${i}" aria-label="아래로"${i < L.length - 1 ? '' : ' disabled'}>${icon('down')}</button><button class="ic" data-x="del" data-i="${i}" aria-label="빼기">${icon('x')}</button></div>`).join('') || '<p class="soft">아직 없어요.</p>'; }; paint();
  box.oninput = e => { L[e.target.dataset.i].now = e.target.value; }; const swap = (i, j) => { [L[i], L[j]] = [L[j], L[i]]; paint(); };
  on(d, { add: () => { L.push({ now: '' }); paint(); $$('input', box).at(-1).focus(); }, up: b => swap(+b.dataset.i, b.dataset.i - 1), down: b => swap(+b.dataset.i, +b.dataset.i + 1), del: b => { L.splice(b.dataset.i, 1); paint(); }, ok: () => {
    const N = L.map(o => ({ ...o, now: clip(o.now, 40) })).filter(o => o.now); if (new Set(N.map(o => o.now)).size < N.length) return toast('같은 이름이 두 번 있어요.'); const map = new Map(N.filter(o => o.was !== undefined).map(o => [o.was, o.now])), gone = new Set((p.f.options || []).filter(o => !map.has(o))), key = 'v:' + id, hit = book.works(p.f.db).filter(w => [].concat(w.f[key] ?? []).some(v => gone.has(v))).length;
    if (hit && !confirm(`${hit}편에서 빼는 값이 비워져요. 계속할까요?`)) return; const undo = book.change(put => { put(id, 'prop', { options: N.map(o => o.now) }); for (const w of book.works(p.f.db)) { const v = w.f[key]; if (v == null) continue; const go = x => gone.has(x) ? null : map.get(x) ?? x, n = Array.isArray(v) ? [...new Set(v.map(go).filter(Boolean))] : go(v); put(w.id, 'work', { [key]: Array.isArray(n) && !n.length ? null : n }); } }); d.close(); app.backup(); done(); toast('저장했어요.', '되돌리기', () => { undo(); done(); });
  } });
}
export function openDb(id) {
  const d = sheet('데이터베이스 설정', '<div id="ds"></div>', { cls: 'full', onclose: () => app.backup() }), box = $('#ds', d), put = (i, k, f) => book.change(x => x(i, k, f));
  const paint = () => { if (!d.isConnected) return; const db = book.get(id), ps = book.props(id); box.innerHTML = `<label class="f" style="margin-top:0"><span>이름</span><input id="dN" maxlength="60" value="${esc(db.f.name)}"></label><div class="f"><b>색</b><div class="swatch">${Object.entries(COLORS).map(([n, [c]]) => `<button data-x="color" data-c="${n}" aria-label="${n}" aria-pressed="${n === db.f.color}" style="background:${c}"></button>`).join('')}</div></div>
    <div class="f"><b>칸</b>${ps.map((p, i) => `<div class="pe"><input data-p="${esc(p.id)}" value="${esc(p.f.name)}" maxlength="30" aria-label="칸 이름">${/select|multi/.test(p.f.type) ? `<button data-x="opt" data-i="${esc(p.id)}">고를 것 ${(p.f.options || []).length}</button>` : `<button disabled>${TYPES[p.f.type]}</button>`}<button class="ic" data-x="up" data-n="${i}" aria-label="${esc(p.f.name)} 위로"${i ? '' : ' disabled'}>${icon('up')}</button><button class="ic" data-x="del" data-i="${esc(p.id)}" aria-label="${esc(p.f.name)} 칸 빼기">${icon('x')}</button></div>`).join('')}<button class="line" data-x="add">+ 칸 추가</button></div>
    <div class="f"><b>내보내기와 정리</b><div class="row"><button class="line" data-x="left">탭을 왼쪽으로</button><button class="line" data-x="csv">CSV로 저장</button><button class="line bad" data-x="trash">휴지통으로</button></div></div>`; }; paint();
  box.addEventListener('change', e => { const el = e.target, n = clip(el.value, 60); if (el.id === 'dN') { if (n) put(id, 'db', { name: n }); else el.value = book.get(id).f.name; } if (el.dataset.p) { const p = book.get(el.dataset.p); if (n && !book.props(id).some(x => x !== p && x.f.name === n)) put(p.id, 'prop', { name: clip(n, 30) }); else { el.value = p.f.name; toast(n ? '같은 이름의 칸이 있어요.' : '이름은 비울 수 없어요.'); } } });
  on(d, { color: b => { put(id, 'db', { color: b.dataset.c }); paint(); }, opt: b => editOptions(b.dataset.i, paint), add: () => addProp(id, paint),
    up: b => { const ps = book.props(id), n = +b.dataset.n; [ps[n - 1], ps[n]] = [ps[n], ps[n - 1]]; const order = ps.map(p => p.id); book.change(x => order.forEach((i, o) => x(i, 'prop', { ord: o }))); paint(); },
    del: b => { const p = book.get(b.dataset.i), n = book.works(id).filter(w => book.value(w, p) !== null).length; if (n && !confirm(`"${p.f.name}" 칸을 빼면 ${n}편에 적은 내용이 보이지 않아요. 뺄까요?`)) return; const undo = put(p.id, 'prop', { del: 1 }); paint(); toast(`"${p.f.name}" 칸을 뺐어요.`, '되돌리기', () => { undo(); paint(); }); },
    left: () => { const L = book.dbs().map(x => x.id), i = L.indexOf(id); if (i < 1) return toast('이미 맨 왼쪽이에요.'); [L[i - 1], L[i]] = [L[i], L[i - 1]]; book.change(x => L.forEach((k, o) => x(k, 'db', { ord: o }))); toast('한 칸 옮겼어요.'); },
    csv: () => { const db = book.get(id); download(fileName(db.f.name) + '.csv', exportCsv(book, id), 'text/csv'); }, trash: () => { const db = book.get(id), n = book.works(id).length; if (n && !confirm(`${db.f.name}의 ${n}편을 모두 휴지통으로 옮길까요?\n${TRASH_DAYS}일 안에 되살릴 수 있어요.`)) return; const undo = put(id, 'db', { del: 1 }); d.close(); toast(`${db.f.name} 휴지통으로 옮겼어요.`, '되돌리기', undo); } });
}

// ── 전체 검색 ──
export function openSearch() {
  const d = sheet('전체 검색', '<input id="sQ" type="search" placeholder="제목, 작가, 키워드, 남긴 말" aria-label="검색어" autocomplete="off"><div id="sR" style="margin-top:12px"></div>', { cls: 'full' }), q = $('#sQ', d), all = book.dbs().flatMap(db => book.works(db.id).map(w => { const ps = book.props(db.id), notes = book.notes(w.id).map(n => n.f.text); return { w, db, title: flat(w.f.title), text: flat([w.f.title, ...ps.filter(p => !isGrade(p) && p.f.type !== 'url').flatMap(p => book.value(w, p) ?? []), ...notes].join(' ')), notes }; }));
  const paint = () => { const k = q.value.split(/\s+/).map(flat).filter(Boolean), one = flat(q.value), L = k.length ? all.filter(x => k.every(t => x.text.includes(t))).sort((a, b) => b.title.includes(one) - a.title.includes(one)) : []; $('#sR', d).innerHTML = L.slice(0, 80).map(({ w, db, notes }) => { const n = notes.find(t => k.some(x => flat(t).includes(x))); return `<button class="hit" data-x="open" data-i="${esc(w.id)}">${cover(w, 's')}<span><strong>${esc(w.f.title)}</strong><small>${esc(db.f.name)}${n ? ' · ' + esc(n) : ''}</small></span></button>`; }).join('') || (k.length ? '<p class="soft" style="padding:16px 4px">찾는 작품이 없어요.</p>' : ''); paintCovers(d); };
  q.oninput = paint; q.focus(); on(d, { open: b => { const w = book.get(b.dataset.i); d.close(); show(w.f.db); openWork(w.id); } });
}
