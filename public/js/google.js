// 구글 연결. 연결 도구는 사용자가 백업을 켰거나 켜려고 할 때만 불러옵니다.
import { GOOGLE_CLIENT_ID } from './config.js';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', TOKEN = 'gotgan.token', BACK = 'gotgan.back';
const here = () => location.origin + location.pathname.replace(/index\.html$/, '');
const box = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v ? sessionStorage.setItem(k, JSON.stringify(v)) : sessionStorage.removeItem(k); } catch { /* 저장이 막혀도 이번 화면에서는 동작합니다 */ } } };
let token = null, client = null, script = null, done = null;
const grant = r => {
  if (r.error) throw new Error(r.error === 'access_denied' ? 'denied' : 'google'); if (!String(r.scope || '').split(' ').includes(SCOPE)) throw new Error('scope');
  token = { value: r.access_token, until: Date.now() + (Number(r.expires_in) - 90) * 1000 }; box.set(TOKEN, token); return token.value;
};
export const google = {
  get token() { token ||= box.get(TOKEN); return token?.until > Date.now() ? token.value : ''; },
  forget() { token = null; box.set(TOKEN, null); },
  get ready() { return !!window.google?.accounts?.oauth2; },
  prepare() { return script ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { script = null; s.remove(); no(new Error('load')); }; document.head.append(s); }); },
  // 반드시 누름(click, submit) 처리 안에서 바로 불러야 브라우저가 창을 막지 않습니다.
  connect(hint) {
    return new Promise((ok, no) => {
      if (!this.ready) return no(new Error('load'));
      done = { ok, no };
      client ||= window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: SCOPE, prompt: '', callback: r => { try { done.ok(grant(r)); } catch (e) { done.no(e); } }, error_callback: e => done.no(new Error({ popup_closed: 'closed', popup_failed_to_open: 'blocked' }[e.type] || 'google')) });
      client.requestAccessToken({ prompt: hint ? '' : 'select_account', ...(hint ? { login_hint: hint } : {}) });
    });
  },
  // 창이 막히는 기기를 위한 방법: 구글 페이지로 갔다가 돌아옵니다.
  leave(hint) { const state = crypto.randomUUID(); box.set(BACK, { state, at: Date.now() }); location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: here(), response_type: 'token', scope: SCOPE, state, ...(hint ? { login_hint: hint } : {}) })); },
  returned() {
    if (!/(^#|&)(access_token|error)=/.test(location.hash)) return null;
    const r = Object.fromEntries(new URLSearchParams(location.hash.slice(1))), p = box.get(BACK); history.replaceState(null, '', here()); box.set(BACK, null);
    if (!p || p.state !== r.state || Date.now() - p.at > 6e5) return { error: 'google' }; try { grant(r); return { ok: true }; } catch (e) { return { error: e.message }; }
  },
  revoke() { const v = this.token; this.forget(); if (v && this.ready) window.google.accounts.oauth2.revoke(v, () => {}); }
};
