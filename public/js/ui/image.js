// 티어표와 취향을 그림으로. 남의 표지를 퍼뜨리지 않도록 직접 만든 색깔 표지만 그립니다.
import { isGrade } from '../model.js';
import { headline } from './taste.js';
import { rampOf, shade, download, fileName, sheet, toast, $, esc } from './dom.js';
import { HOME } from '../config.js';
const W = 1080, FONT = '"Pretendard Variable",Pretendard,sans-serif', FOOT = '취향곳간  ·  ' + HOME.replace(/^https:\/\/|\/$/g, '');
const seg = 'Segmenter' in Intl ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null, letters = s => seg ? [...seg.segment(s)].map(x => x.segment) : [...s];
function wrap(g, text, width, max) { const out = []; let line = ''; for (const word of text.split(/(\s+)/)) { if (g.measureText(line + word).width <= width) { line += word; continue; } if (line.trim()) { out.push(line.trim()); line = ''; } for (const ch of letters(word.trimStart())) { if (g.measureText(line + ch).width > width) { out.push(line); line = ''; } line += ch; } } if (line.trim()) out.push(line.trim()); if (out.length > max) { out.length = max; out[max - 1] = letters(out[max - 1]).slice(0, -1).join('') + '…'; } return out; }
async function canvas(height, text) { await document.fonts.load(`700 20px ${FONT}`, text + FOOT).catch(() => {}); const c = document.createElement('canvas'); c.width = W; c.height = height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, height); g.textBaseline = 'middle'; return [c, g]; }
async function give(c, name) {
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); if (!blob) return toast('이미지를 만들지 못했어요.'); const file = new File([blob], fileName(name) + '.png', { type: 'image/png' }), url = URL.createObjectURL(blob), share = navigator.canShare?.({ files: [file] });
  const d = sheet('이미지', `<img src="${url}" alt="${esc(name)}" style="display:block;width:100%;border:1px solid var(--line);border-radius:10px"><div class="foot"><button class="${share ? 'line' : 'main'}" data-x="save">저장</button>${share ? '<button class="main" data-x="share">공유</button>' : ''}</div>`, { onclose: () => URL.revokeObjectURL(url) });
  d.addEventListener('click', e => { const x = e.target.dataset?.x; if (x === 'save') download(file.name, blob); if (x === 'share') navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') download(file.name, blob); }); });
}
export async function shareTier(db, p, lanes) {
  const cw = 100, ch = 138, gap = 8, left = 150, per = Math.floor((W - 40 - left - gap) / (cw + gap)), CAP = per * 4, L = lanes.filter(l => l.v !== null && l.works.length); if (!L.length) return toast('먼저 한 작품이라도 줄에 올려 보세요.');
  const rows = L.map(l => Math.ceil(Math.min(l.works.length, CAP) / per)), H = rows.map(r => r * (ch + gap) + gap), [c, g] = await canvas(150 + H.reduce((a, b) => a + b + 6, 0) + 70, db.f.name + p.f.name + L.flatMap(l => [l.name, ...l.works.map(w => w.f.title)]).join(''));
  g.fillStyle = '#17191d'; g.font = `800 46px ${FONT}`; g.fillText(wrap(g, db.f.name, W - 80, 1)[0], 40, 62); g.fillStyle = '#5f636b'; g.font = `500 24px ${FONT}`; g.fillText(`${p.f.name} 기준 · ${L.reduce((n, l) => n + l.works.length, 0)}편`, 40, 112); let y = 150;
  L.forEach((l, i) => {
    const [b, f] = isGrade(p) ? rampOf(p, l.v) : ['#a3d5ff', '#06253d']; g.fillStyle = b; g.fillRect(20, y, left - 4, H[i]); g.fillStyle = f; g.textAlign = 'center'; g.font = `800 ${l.name.length > 4 ? 24 : 38}px ${FONT}`; const n = wrap(g, l.name, left - 20, 3); n.forEach((t, k) => g.fillText(t, 18 + left / 2, y + H[i] / 2 + (k - (n.length - 1) / 2) * 32)); g.fillStyle = '#f2f3f4'; g.fillRect(20 + left, y, W - 40 - left, H[i]);
    l.works.slice(0, CAP).forEach((w, k) => { const x = 20 + left + gap + k % per * (cw + gap), yy = y + gap + Math.floor(k / per) * (ch + gap), [cb, cf] = shade(w.f.title), more = k === CAP - 1 && l.works.length > CAP; g.fillStyle = more ? '#17191d' : cb; g.beginPath(); g.roundRect(x, yy, cw, ch, 8); g.fill(); g.fillStyle = more ? '#fff' : cf; g.font = `700 16px ${FONT}`; const t = more ? [`+${l.works.length - CAP + 1}편`] : wrap(g, w.f.title, cw - 14, 6); t.forEach((s, j) => g.fillText(s, x + cw / 2, yy + ch / 2 + (j - (t.length - 1) / 2) * 20)); }); g.textAlign = 'left'; y += H[i] + 6;
  });
  g.fillStyle = '#5f636b'; g.font = `600 22px ${FONT}`; g.fillText(FOOT, 40, y + 34); give(c, `${db.f.name} ${p.f.name}`);
}
export async function shareTaste(db, m) {
  const H = headline(m), rows = m.love.slice(0, 6), [c, g] = await canvas(1080 + Math.max(0, rows.length - 4) * 60, db.f.name + H.join('') + rows.map(r => r.k).join('') + '나는 에 약해요 평가한 편 중 을 줬어요 좋아하는 키워드 아직 취향을 찾는 중이에요'); const [b, f] = ['#a3d5ff', '#06253d'];
  g.fillStyle = b; g.fillRect(0, 0, W, 560); g.fillStyle = f; g.font = `600 30px ${FONT}`; g.fillText(wrap(g, db.f.name, W - 140, 1)[0], 70, 90); g.font = `800 78px ${FONT}`; const t = H.length ? wrap(g, H.join(m.pairs.length ? ' × ' : ', ') + '에 약해요', W - 140, 3) : ['아직 취향을', '찾는 중이에요']; t.forEach((s, i) => g.fillText(s, 70, 220 + i * 102)); g.font = `500 28px ${FONT}`; g.fillText(`${m.rated.length}편을 평가한 결과`, 70, 510);
  g.fillStyle = '#17191d'; g.font = `800 32px ${FONT}`; if (rows.length) g.fillText('좋아하는 키워드', 70, 630); rows.forEach((r, i) => { const y = 700 + i * 62; g.fillStyle = '#17191d'; g.font = `600 28px ${FONT}`; g.fillText(wrap(g, r.k, 250, 1)[0], 70, y); g.fillStyle = b; g.beginPath(); g.roundRect(340, y - 18, Math.max(10, 480 * r.p), 36, 8); g.fill(); g.fillStyle = '#5f636b'; g.font = `500 24px ${FONT}`; g.fillText(`${r.n}편 중 ${r.h}`, 850, y); });
  g.fillStyle = '#5f636b'; g.font = `600 22px ${FONT}`; g.fillText(FOOT, 70, c.height - 44); give(c, `${db.f.name} 취향`);
}
