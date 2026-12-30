// Slace — single page app (no build step)
import { initLang, getLang } from './i18n.js';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const S = { me: null, review: ls.get('review', false), days: ls.get('days', 28), timers: [] };
if (new URLSearchParams(location.search).get('review') === '1') { S.review = true; ls.set('review', true); }
if (new URLSearchParams(location.search).get('review') === '0') { S.review = false; ls.set('review', false); }
const every = (fn, ms) => S.timers.push(setInterval(fn, ms));
const clearTimers = () => { S.timers.forEach(clearInterval); S.timers = []; };

// ---------------------------------------------------------------- icons
const P = {
  home: '<path d="M3 10.8 12 3l9 7.8V19a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ext: '<path d="M7 17 17 7M8 7h9v9"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.94 17.94A10 10 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c6.5 0 10 7 10 7a18 18 0 0 1-2.16 3.19M1 1l22 22"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4M12 2v13"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  pencil: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  film: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  circle: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.8.7 1.3 1.5 1.3 2.4h5c0-.9.5-1.7 1.3-2.4A6 6 0 0 0 12 3z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  live: '<circle cx="12" cy="12" r="2.2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
const ic = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const IG = '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:#fff;stroke-width:2"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.6" cy="6.4" r="1.1" fill="#fff" stroke="none"/></svg>';
const BRAND = `<a class="brand slace" href="#/start" aria-label="Slace — overview"><img src="/brand/slace-logo-color.png" alt="Slace" width="132" height="36"></a>`;
const obj = (name, size, style = '') => `<span class="obj o-${name}" style="width:${size}px;height:${size}px;${style}" aria-hidden="true"></span>`;
const perm = (p) => `<span class="perm" title="Meta permission used on this screen">${ic('lock')}${esc(p)}</span>`;
const tech = (t) => (S.review ? `<p class="sub">${t}</p>` : ''); // API details: App Review mode only
const PB = 'instagram_basic', PP = 'instagram_content_publish', PC = 'instagram_manage_comments', PM = 'instagram_manage_messages', PI = 'instagram_manage_insights';

// ---------------------------------------------------------------- format
const num = (v) => new Intl.NumberFormat(loc()).format(Math.round(Number(v || 0)));
const compact = (v) => new Intl.NumberFormat(loc(), { notation: 'compact', maximumFractionDigits: 1 }).format(Number(v || 0));
const loc = () => (getLang() === 'pt' ? 'pt-BR' : 'en-US');
const date = (d) => (d ? new Date(d).toLocaleDateString(loc(), { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const dateTime = (d) => (d ? new Date(d).toLocaleString(loc(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const ago = (d) => {
  if (!d) return '';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return getLang() === 'pt' ? 'agora' : 'now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 604800) return Math.floor(s / 86400) + 'd';
  return date(d);
};
const initials = (n) => String(n || '?').replace('@', '').split(/[\s._]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase() || '?';
const titleCase = (s) => String(s || '').toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const thumbOf = (m) => m.media_type === 'VIDEO' ? m.thumbnail_url || '' : m.media_url || m.thumbnail_url || '';
const kindLabel = (m) => m.media_product_type === 'REELS' ? 'REEL' : m.media_product_type === 'STORY' ? 'STORY' : m.media_type === 'CAROUSEL_ALBUM' ? 'CAROUSEL' : m.media_type === 'VIDEO' ? 'VIDEO' : '';

// ---------------------------------------------------------------- api
class ApiError extends Error { constructor(e, status) { super(e?.message || 'Request failed'); Object.assign(this, e || {}); this.httpStatus = status; } }
// the account shown in this tab goes with every request (see the session middleware on the server)
const accHeader = () => (S.me?.user?.id ? { 'x-slace-account': S.me.user.id } : {});
async function api(path, opts = {}, retried = false) {
  let res;
  try { res = await fetch(path, { method: opts.method || 'GET', headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(path === '/api/me' && !opts.sameAccount ? {} : accHeader()) }, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' }); }
  catch (e) { if (!retried) { await new Promise((r) => setTimeout(r, 1500)); return api(path, opts, true); } throw new ApiError({ message: 'No connection to the server. Check your internet and try again.' }, 0); }
  // 502/503/504 = the server is restarting (deploy): retry once for read requests
  if ([502, 503, 504].includes(res.status) && !retried && (!opts.method || opts.method === 'GET')) { await new Promise((r) => setTimeout(r, 2000)); return api(path, opts, true); }
  const json = await res.json().catch(() => (res.ok ? {} : { error: { message: res.status >= 500 ? 'The server is restarting — try again in a few seconds.' : 'Request failed' } }));
  if (!res.ok) {
    const err = new ApiError(json.error, res.status);
    if (json.error?.fields) err.fields = json.error.fields;
    if (json.error?.code === 'PLAN_LIMIT') { upgradeBox(json.error.message, json.error.upgrade); err.planLimit = true; err.message = ''; }
    if (err.rateLimited) err.message = 'Meta temporarily limited this app\'s API calls (#' + err.code + '). Wait a few minutes and try again.';
    if ((res.status === 401 && !path.startsWith('/api/auth/')) || err.tokenInvalid) { S.me = await (await fetch('/api/me')).json(); route(); }
    throw err;
  }
  // keep the plan usage (campaigns this month) up to date
  if (opts.method && opts.method !== 'GET' && path.startsWith('/api/campaigns')) fetch('/api/me', { headers: accHeader() }).then((r) => r.json()).then((m) => { if (m.member) S.me = m; }).catch(() => {});
  return json;
}
const errBox = (e) => `<div class="err-box" role="alert"><b>Meta API error.</b> ${esc(e.message)}${e.code ? `<br><span class="mono">code ${esc(e.code)}${e.subcode ? ' · subcode ' + esc(e.subcode) : ''}${e.fbtrace_id ? ' · fbtrace_id ' + esc(e.fbtrace_id) : ''}</span>` : ''}</div>`;
const skel = (h = 120) => `<div class="skel" style="height:${h}px"></div>`;

// ---------------------------------------------------------------- ui helpers
function toast(msg, ok = true) {
  if (!msg) return;
  const t = document.createElement('div');
  t.className = 'toast ' + (ok ? 'ok' : 'bad');
  t.innerHTML = ic(ok ? 'check' : 'info') + `<span>${msg}</span>`;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 5200);
}
// ---------------------------------------------------------------- plans
const brl = (v) => Number(v).toFixed(2).replace('.', ',');
const myPlan = () => S.me.member?.plan || null;
const can = (f) => !!myPlan()?.features?.[f];
const usage = () => S.me.member?.usage || {};
const PLAN_FEAT = {
  start: ['Overview of your account', '1 Instagram account', '3 campaigns per month', '10 AI arts per month', 'Direct audiences'],
  growth: ['Everything in Start', '2 Instagram accounts', '10 campaigns per month', '30 AI arts per month', 'Spreadsheet audiences', 'Automations (comment → Direct)'],
  pro: ['Everything in Growth', '5 Instagram accounts', 'Unlimited campaigns', '100 AI arts per month', 'Live', 'All features'],
};
const lockTag = (planId) => `<span class="lock-tag">${ic('lock')}${planId === 'pro' ? 'Pro' : 'Growth'}</span>`;
function upgradeBox(message, need = 'growth') {
  const pl = (S.me.plans || []).find((x) => x.id === need);
  const d = dialog(`<div class="up-box"><span class="up-ic">${ic('lock')}</span><h3>Upgrade your plan</h3><p>${esc(message || 'This feature is not included in your plan.')}</p>
    ${pl ? `<div class="up-plan"><div><b>${esc(pl.name)}</b><small>R$ ${brl(pl.price)} /month</small></div><ul>${(PLAN_FEAT[pl.id] || []).map((f) => `<li>${ic('check')}${f}</li>`).join('')}</ul></div>` : ''}
    <div class="actions"><button class="btn ghost" data-close>Not now</button><a class="btn" href="#/signup?plan" data-close>${ic('arrow')}See plans</a></div></div>`, 'up-modal');
  $('a.btn', d.el).addEventListener('click', () => $$('.overlay').forEach((o) => o.remove())); // close every open dialog
  return d;
}
const lockedView = (el, title, message, need) => {
  el.innerHTML = `<div class="card locked-view"><span class="up-ic">${ic('lock')}</span><h2>${title}</h2><p>${message}</p><div class="row" style="justify-content:center;margin-top:18px"><a class="btn" href="#/signup?plan">${ic('arrow')}See plans</a></div>${lockTag(need)}</div>`;
};
// "Connect account" respects the number of accounts of the plan
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href="/auth/instagram"]');
  if (!a || a.dataset.reconnect != null || !S.me?.member) return;
  const u = usage();
  if (u.accountsLimit != null && u.accounts >= u.accountsLimit) {
    e.preventDefault();
    upgradeBox(`Your plan allows ${u.accountsLimit} Instagram account${u.accountsLimit === 1 ? '' : 's'}. Upgrade to connect more.`, myPlan()?.id === 'start' ? 'growth' : 'pro');
  }
}, true);

// Generic dialog: returns { el, close }
function dialog(html, cls = '') {
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { o.remove(); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-close]')) close(); });
  document.body.append(o);
  return { el: $('.modal', o), close };
}
function confirmBox({ title, body, confirm = 'Confirm', danger = false, textarea = null }) {
  return new Promise((resolve) => {
    const d = dialog(`<h3>${title}</h3><p>${body}</p>${textarea ? `<label class="field"><span>${esc(textarea.label)}</span><textarea id="m-in" maxlength="${textarea.max || 1000}" placeholder="${esc(textarea.placeholder || '')}">${esc(textarea.value || '')}</textarea></label>` : ''}
      <div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn ${danger ? 'danger' : ''}" id="m-ok">${confirm}</button></div>`);
    const done = (v) => { d.close(); resolve(v); };
    $('[data-close]', d.el).onclick = () => done(false);
    $('#m-ok', d.el).onclick = () => done(textarea ? $('#m-in', d.el).value.trim() || false : true);
    ($('#m-in', d.el) || $('#m-ok', d.el)).focus();
  });
}
function caption(step, permission, text) {
  const c = $('#caption');
  document.body.classList.toggle('review', !!S.review);
  if (!S.review) { c.hidden = true; return; }
  c.hidden = false;
  c.innerHTML = `${step ? `<span class="stepno">${esc(step)}</span>` : ''}${permission ? `<span class="perm">${esc(permission)}</span>` : ''}<span>${esc(text)}</span>`;
}
const avatar = (u, size = 32) => `<span class="avatar" style="width:${size}px;height:${size}px">${u?.picture ? `<img src="${esc(u.picture)}" alt="" data-ini="${esc(initials(u.username || u.name))}">` : initials(u?.username || u?.name)}</span>`;
// Instagram picture links expire: show the initials instead of a broken image
document.addEventListener('error', (e) => { if (e.target.dataset?.ini) e.target.replaceWith(e.target.dataset.ini); }, true);

// Simple bar/line chart for [{label, value}] series
function drawChart(box, series, { fmt = num, line = false, area = false, soft = false } = {}) { // soft: overview look, smooth line and only two guide lines
  if (!series.length) { box.innerHTML = `<div class="empty"><b>No data yet</b>Data appears here as soon as Meta returns it for this period.</div>`; return; }
  const W = Math.max(box.clientWidth, 320), H = 220, pl = soft ? 8 : 50, pr = 8, pt = 14, pb = 28;
  const vals = series.map((d) => Number(d.value || 0));
  const minV = line ? Math.min(...vals) : 0;
  const maxV = Math.max(...vals, 1);
  const lo = line ? Math.max(0, Math.floor(minV - (maxV - minV) * 0.15)) : 0;
  const hi = (() => { const span = maxV - lo || 1; const p = Math.pow(10, Math.floor(Math.log10(span))); return lo + Math.ceil(span / p) * p; })();
  const bw = (W - pl - pr) / vals.length;
  const y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo || 1));
  const every = Math.ceil(vals.length / Math.min(8, Math.floor((W - pl - pr) / 66))); // date labels never overlap on phones
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart">`;
  if (soft) s += [0, .5, 1].map((k) => `<line x1="${pl}" x2="${W - pr}" y1="${y(lo + (hi - lo) * k)}" y2="${y(lo + (hi - lo) * k)}" stroke="#F0F2F6"/>`).join('');
  else for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) / 4) * i; s += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#F0F2F6"/><text x="${pl - 10}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#A9B0BB">${compact(v)}</text>`; }
  if (line) {
    const pts = vals.map((v, i) => `${pl + i * bw + bw / 2},${y(v)}`).join(' ');
    if (area) s += `<defs><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0866FF" stop-opacity=".16"/><stop offset="1" stop-color="#0866FF" stop-opacity="0"/></linearGradient></defs><polygon points="${pl + bw / 2},${H - pb} ${pts} ${pl + (vals.length - 1) * bw + bw / 2},${H - pb}" fill="url(#ag)"/>`;
    if (soft) {
      // Monotone curve: goes through every real point and never rises above or drops below them
      const X = (i) => pl + i * bw + bw / 2, Y = vals.map(y), n = vals.length, sl = Y.slice(1).map((v, i) => (v - Y[i]) / bw);
      const m = Y.map((_, i) => { if (!i) return sl[0] || 0; if (i === n - 1) return sl[n - 2]; const p = sl[i - 1], q = sl[i]; return p * q <= 0 ? 0 : (2 * p * q) / (p + q); });
      const path = Y.map((v, i) => (i ? `C${X(i - 1) + bw / 3},${Y[i - 1] + (m[i - 1] * bw) / 3} ${X(i) - bw / 3},${v - (m[i] * bw) / 3} ${X(i)},${v}` : `M${X(0)},${v}`)).join('');
      s = s.replace(/<polygon[^>]*>/, `<path d="${path}L${X(vals.length - 1)},${H - pb}L${X(0)},${H - pb}Z" fill="url(#ag)"/>`) + `<path d="${path}" fill="none" stroke="#0866FF" stroke-width="2.5" stroke-linecap="round"/>`;
    } else s += `<polyline points="${pts}" fill="none" stroke="#0866FF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (vals.length <= 31) vals.forEach((v, i) => { if (i === vals.length - 1 || vals.length <= 14) s += `<circle cx="${pl + i * bw + bw / 2}" cy="${y(v)}" r="${i === vals.length - 1 ? 4 : 2.5}" fill="#0866FF" stroke="#fff" stroke-width="2"/>`; });
  }
  vals.forEach((v, i) => {
    if (!line) { const x = pl + i * bw + bw * 0.18, w = Math.max(bw * 0.64, 2); s += `<rect x="${x}" y="${y(v)}" width="${w}" height="${Math.max(H - pb - y(v), v > 0 ? 2 : 0)}" rx="${Math.min(5, w / 2)}" fill="${i === vals.length - 1 ? '#0866FF' : '#CFE0FD'}"/>`; }
    s += `<rect data-i="${i}" x="${pl + i * bw}" y="${pt}" width="${bw}" height="${H - pt - pb}" fill="transparent"/>`;
    if (i % every === 0) s += `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="${soft && !i ? 'start' : 'middle'}" font-size="${soft ? 11 : 10}" fill="${soft ? '#6B7382' : '#9CA3AF'}">${esc(series[i].label)}</text>`;
  });
  s += '</svg><div class="tip"></div>';
  box.innerHTML = s;
  const tip = $('.tip', box);
  box.onmousemove = (e) => {
    const r = e.target.closest('rect[data-i]');
    if (!r) { tip.style.opacity = 0; return; }
    const i = +r.dataset.i, bb = box.getBoundingClientRect();
    tip.innerHTML = `<b>${fmt(vals[i])}</b><br>${esc(series[i].label)}`;
    tip.style.left = (pl + i * bw + bw / 2) * (bb.width / W) + 'px';
    tip.style.top = y(vals[i]) * (bb.height / H) + 'px';
    tip.style.opacity = 1;
  };
  box.onmouseleave = () => { tip.style.opacity = 0; };
}
const dayLabel = (d) => new Date(d.length <= 10 ? d + 'T12:00' : d).toLocaleDateString(loc(), { month: 'short', day: 'numeric' });

// ---------------------------------------------------------------- landing
// ---------------------------------------------------------------- public screens: login, signup (3 steps), connect Instagram
const heroHtml = () => `<section class="hero" aria-label="About">
      ${BRAND}
      <div style="margin-top:58px">
        <span class="eyebrow">Instagram account management</span>
        <h1>Your Instagram.<br>One clear panel.</h1>
        <p>Send Direct campaigns, answer messages, publish content and follow your results — in one simple place.</p>
      </div>
      <div class="orbit" aria-hidden="true">
        <span class="ring" style="width:320px;height:320px"></span><span class="ring" style="width:440px;height:440px;border-color:#E2EBFA"></span>
        ${obj('chart', 170, 'position:absolute;left:calc(50% + 40px);top:calc(50% - 20px);transform:rotate(6deg)')}${obj('people', 96, 'position:absolute;left:calc(50% - 190px);top:calc(50% - 130px);transform:rotate(-8deg);opacity:.9')}
        <div class="float" style="left:calc(50% - 70px);top:calc(50% - 150px);transform:rotate(3deg);min-width:190px;z-index:2">Followers<strong>Live from Instagram</strong><div class="bars"><i style="height:35%"></i><i style="height:45%"></i><i style="height:52%"></i><i style="height:60%"></i><i style="height:70%"></i><i style="height:82%"></i><i style="height:94%"></i></div></div>
        <div class="float" style="z-index:2;left:calc(50% - 200px);top:calc(50% + 70px);transform:rotate(-3deg);display:flex;gap:10px;align-items:center"><span class="chip green"><i></i>Published</span>Posts, comments and Direct in one place</div>
      </div>
      <div class="footnote"><span>Slace · Instagram campaigns, Direct and automations.</span><span><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/data-deletion">Data deletion</a></span></div>
    </section>`;
function authShell(inner, { wide = false, top = '' } = {}) {
  clearTimers();
  $('#app').innerHTML = `<div class="landing ${wide ? 'wide' : ''}">${heroHtml()}<section class="connect" aria-label="Account"><div class="connect-lang">${top}</div><div class="inner ${wide ? 'wide' : ''}">${inner}</div></section></div>`;
  return $('.connect .inner');
}
const fieldErr = (form, fields = {}) => { $$('.f-err', form).forEach((x) => x.remove()); $$('.invalid', form).forEach((x) => x.classList.remove('invalid')); for (const [k, msg] of Object.entries(fields)) { const i = form.querySelector(`[name="${k}"]`); if (!i) continue; i.classList.add('invalid'); i.insertAdjacentHTML('afterend', `<small class="f-err">${esc(msg)}</small>`); } const first = form.querySelector('.invalid'); first?.focus(); };
const maskPhone = (v) => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : d.replace(/(\d{2})(\d{0,4})(\d{0,4})/, (m, a, b2, c2) => (b2 ? `(${a}) ${b2}${c2 ? '-' + c2 : ''}` : a)); };
const maskDoc = (v) => { const d = v.replace(/\D/g, '').slice(0, 14); return d.length <= 11 ? d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2') : d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); };
const signupSteps = (n) => `<ol class="su-steps">${['Account', 'Plan', 'Payment'].map((l, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''}"><span>${i + 1 < n ? '✓' : i + 1}</span>${l}</li>`).join('')}</ol>`;
async function logoutMember() { await fetch('/auth/logout', { method: 'POST' }); S.me = await (await fetch('/api/me')).json(); location.hash = '#/login'; route(); }

function viewLogin() {
  const err = new URLSearchParams(location.search).get('error');
  const box = authShell(`<span class="eyebrow">Welcome back</span><h2>Log in to<br>your panel.</h2>
    ${err ? `<div class="alert err" role="alert">${ic('info')}<span>${esc(err)}</span></div>` : ''}
    <form id="lf" class="auth-form" novalidate>
      <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required placeholder="you@company.com"></label>
      <label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required placeholder="Your password"></label>
      <button class="btn big full" type="submit">Log in ${ic('arrow')}</button>
    </form>
    <p class="auth-alt">New here? <a href="#/signup">Create your account</a></p>`);
  caption('LOGIN', '', 'The user logs in to the panel with email and password, then connects the Instagram professional account.');
  const f = $('#lf', box);
  setTimeout(() => f.email.focus(), 30);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true;
    try { await api('/api/auth/login', { method: 'POST', body: { email: f.email.value, password: f.password.value } }); S.me = await api('/api/me'); location.hash = '#/start'; route(); }
    catch (er) { toast(esc(er.message), false); btn.disabled = false; f.password.select(); }
  };
}

// a personal invitation: #/signup?invite=TOKEN
async function viewInvite(token) {
  if (S.me.member) {
    const box = authShell(`<span class="eyebrow">Invitation</span><h2>You are already<br>logged in.</h2><p class="lead">To use this invitation, log out of ${esc(S.me.member.email)} first.</p><button type="button" class="btn big full" id="iv-out">Log out and continue</button><p class="auth-alt"><a href="#/start">Back to the panel</a></p>`);
    $('#iv-out', box).onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); S.me = await (await fetch('/api/me')).json(); route(); };
    return;
  }
  try { const r = await api('/api/auth/invite', { method: 'POST', body: { token } }); viewSignup({ token, email: r.email }); }
  catch (e) { authShell(`<span class="eyebrow">Invitation</span><h2>${esc(e.message)}</h2><p class="auth-alt">Already have an account? <a href="#/login">Log in</a></p>`); }
}

function viewSignup(invite = null) {
  const m = S.me.member;
  const step = !m ? 1 : !m.plan ? 2 : 3;
  if (step === 1) {
    const box = authShell(`${invite ? '<span class="eyebrow">Invitation</span>' : signupSteps(1)}<h2>Create your<br>account.</h2>${invite ? '<p class="lead">Your access has everything unlocked. Choose your password to begin.</p>' : ''}
      <form id="sf" class="auth-form" novalidate>
        <label class="field"><span>Full name</span><input name="name" autocomplete="name" required placeholder="First and last name"></label>
        <div class="two"><label class="field"><span>Phone</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="(00) 00000-0000"></label>
          <label class="field"><span>CPF or CNPJ</span><input name="doc" inputmode="numeric" required placeholder="000.000.000-00"></label></div>
        <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required placeholder="you@company.com" ${invite ? `value="${esc(invite.email)}" readonly` : ''}></label>
        <div class="two"><label class="field"><span>Password</span><input name="password" type="password" autocomplete="new-password" required placeholder="8+ letters and numbers"></label>
          <label class="field"><span>Confirm password</span><input name="confirm" type="password" autocomplete="new-password" required placeholder="Repeat the password"></label></div>
        <button class="btn big full" type="submit">Continue ${ic('arrow')}</button>
        <p class="fine">By creating an account you agree to our <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</p>
      </form>
      <p class="auth-alt">Already have an account? <a href="#/login">Log in</a></p>`);
    caption('SIGN UP · STEP 1', '', 'The user creates a panel account: name, phone, CPF/CNPJ, email and password.');
    const f = $('#sf', box);
    setTimeout(() => f.name.focus(), 30);
    f.phone.oninput = () => { f.phone.value = maskPhone(f.phone.value); };
    f.doc.oninput = () => { f.doc.value = maskDoc(f.doc.value); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(f));
      if (invite) body.invite = invite.token;
      if (body.password !== body.confirm) return fieldErr(f, { confirm: 'The passwords do not match.' });
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      try { await api('/api/auth/signup', { method: 'POST', body }); S.me = await api('/api/me'); if (invite) location.hash = '#/start'; else route(); }
      catch (er) { if (er.fields) fieldErr(f, er.fields); else toast(esc(er.message), false); btn.disabled = false; }
    };
    return;
  }
  if (step === 2 || location.hash.includes('plan')) {
    const FEAT = PLAN_FEAT;
    const TAG = { growth: 'Most popular', pro: 'Everything' };
    const box = authShell(`${signupSteps(2)}<h2>Choose your plan.</h2><p class="lead" style="margin-bottom:22px">Hi ${esc(m.name.split(' ')[0])}! Pick the plan that fits you. You can change it later.</p>
      <div class="plans">${S.me.plans.map((p) => `<button type="button" class="plan ${p.id === 'growth' ? 'featured' : ''} ${m.plan?.id === p.id ? 'on' : ''}" data-plan="${esc(p.id)}">
        ${TAG[p.id] ? `<span class="plan-tag">${TAG[p.id]}</span>` : ''}<b class="plan-n">${esc(p.name)}</b>
        <span class="plan-p"><small>R$</small>${brl(p.price).split(',')[0]}<small>,${brl(p.price).split(',')[1]} /month</small></span>
        <ul>${(FEAT[p.id] || []).map((f) => `<li>${ic('check')}${f}</li>`).join('')}</ul>
        <span class="btn ${p.id === 'growth' ? '' : 'ghost'} full">Choose ${esc(p.name)}</span></button>`).join('')}</div>
      <p class="auth-alt"><a href="#" id="lo">Log out</a></p>`, { wide: true });
    caption('SIGN UP · STEP 2', '', 'The user chooses a subscription plan.');
    $$('[data-plan]', box).forEach((b) => b.onclick = async () => {
      try { await api('/api/account/plan', { method: 'POST', body: { plan: b.dataset.plan } }); S.me = await api('/api/me'); location.hash = '#/signup?pay'; route(); }
      catch (er) { toast(esc(er.message), false); }
    });
    $('#lo', box).onclick = (e) => { e.preventDefault(); logoutMember(); };
    return;
  }
  // step 3 — payment (gateway not connected yet: card data never leaves the browser)
  const p = m.plan;
  const box = authShell(`${signupSteps(3)}<h2>Payment</h2>
    <div class="pay-sum"><div><small>Plan</small><b>${esc(p.name)}</b></div><div class="pay-total"><small>Total today</small><b>R$ ${brl(p.price)}<small>/month</small></b></div><a href="#/signup?plan" class="link">Change</a></div>
    <div class="card-vis" id="cv"><div class="cv-top"><span class="cv-chip"></span><span class="cv-brand" id="cv-b"></span></div><div class="cv-num" id="cv-n">•••• •••• •••• ••••</div><div class="cv-bot"><div><small>Card holder</small><span id="cv-h">YOUR NAME</span></div><div><small>Expires</small><span id="cv-e">MM/YY</span></div></div></div>
    <form id="pf" class="auth-form" novalidate autocomplete="off">
      <label class="field"><span>Name on card</span><input name="holder" autocomplete="cc-name" placeholder="As printed on the card"></label>
      <label class="field"><span>Card number</span><input name="number" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000"></label>
      <div class="two"><label class="field"><span>Expiry</span><input name="exp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY"></label><label class="field"><span>CVC</span><input name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123"></label></div>
      <button class="btn big full" type="submit">${ic('lock')}Pay R$ ${brl(p.price)}</button>
      <p class="fine center">${ic('lock')}Secure payment. Card data is processed by the payment provider and never stored by us.</p>
    </form>`);
  caption('SIGN UP · STEP 3', '', 'Payment step of the subscription.');
  const f = $('#pf', box);
  const brand = (n) => (/^4/.test(n) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(n) ? 'MASTERCARD' : /^3[47]/.test(n) ? 'AMEX' : /^(636368|438935|504175|451416|636297|5067|4576|4011|506699)/.test(n) ? 'ELO' : /^(606282|3841)/.test(n) ? 'HIPERCARD' : '');
  const luhn = (n) => { let s2 = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s2 += d; alt = !alt; } return n.length >= 13 && s2 % 10 === 0; };
  f.holder.oninput = () => { $('#cv-h', box).textContent = f.holder.value.toUpperCase() || 'YOUR NAME'; };
  f.number.oninput = () => { const d = f.number.value.replace(/\D/g, '').slice(0, 19); f.number.value = d.replace(/(\d{4})(?=\d)/g, '$1 '); $('#cv-n', box).textContent = (d + '•'.repeat(Math.max(0, 16 - d.length))).replace(/(.{4})(?=.)/g, '$1 '); $('#cv-b', box).textContent = brand(d); };
  f.exp.oninput = () => { const d = f.exp.value.replace(/\D/g, '').slice(0, 4); f.exp.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; $('#cv-e', box).textContent = f.exp.value || 'MM/YY'; };
  f.cvc.oninput = () => { f.cvc.value = f.cvc.value.replace(/\D/g, '').slice(0, 4); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const n = f.number.value.replace(/\D/g, ''), [mm, yy] = f.exp.value.split('/').map(Number);
    const errs = {};
    if (f.holder.value.trim().length < 3) errs.holder = 'Enter the name on the card.';
    if (!luhn(n)) errs.number = 'Check the card number.';
    if (!(mm >= 1 && mm <= 12 && yy >= 0) || new Date(2000 + yy, mm, 1) <= new Date()) errs.exp = 'Check the expiry date.';
    if (!/^\d{3,4}$/.test(f.cvc.value)) errs.cvc = 'Check the CVC.';
    if (Object.keys(errs).length) return fieldErr(f, errs);
    const btn = f.querySelector('button'); btn.disabled = true;
    try {
      // Only the step is reported — no card data is sent anywhere until a payment provider is connected.
      const r = await api('/api/account/payment', { method: 'POST', body: {} });
      f.reset();
      S.me = await api('/api/me');
      await confirmBox({ title: 'Plan reserved', body: esc(r.message), confirm: 'Continue' });
      location.hash = '#/'; route();
    } catch (er) { toast(esc(er.message), false); btn.disabled = false; }
  };
}

// Logged-in member without an Instagram account yet
function landing() {
  const err = new URLSearchParams(location.search).get('error');
  const SC = [
    [PB, 'Show your profile, follower count and posts.'],
    [PP, 'Publish and schedule photos, carousels, reels and stories you create in the panel.'],
    [PC, 'Read comments on your posts and reply, hide or delete them; run keyword automations you set up.'],
    [PM, 'Read and answer Direct messages people send you, and send private replies to comments.'],
    [PI, 'Show reach, views, interactions and audience metrics for your account and posts.'],
  ];
  const m = S.me.member;
  const box = authShell(`<span class="icon-tile">${obj('folder', 44)}</span>
        <span class="eyebrow">Last step · Connect</span>
        <h2>Connect your<br>Instagram account.</h2>
        <p class="lead">Hi ${esc(m.name.split(' ')[0])}! Log in with the Instagram professional (Business or Creator) account you want to manage and grant access. You can disconnect at any time.</p>
        ${err ? `<div class="alert err" role="alert">${ic('info')}<span>${esc(err)}</span></div>` : ''}
        ${!S.me.appConfigured ? `<div class="alert warn">${ic('info')}<span>The server is missing META_APP_ID / META_APP_SECRET / META_LOGIN_CONFIG_ID.</span></div>` : ''}
        <a class="btn fb" href="/auth/instagram" id="connect-btn" style="background:linear-gradient(90deg,#0866FF,#3D7BFF)">${IG}Connect Instagram</a>
        <ul class="scopes" aria-label="Permissions requested">${SC.map(([p, t]) => `<li>${perm(p)}<span>${t}</span></li>`).join('')}</ul>
        <p style="font-size:11.5px;color:#9AA3B1;line-height:1.7;margin-top:18px">We only access the professional account you authorize. Tokens are encrypted on our server and never shared. See our <a href="/privacy">Privacy Policy</a>.</p>`,
    { top: `<span class="who">${esc(m.email)}</span><a href="#" id="lo" class="link">Log out</a>` });
  $('#lo', box.parentElement).onclick = (e) => { e.preventDefault(); logoutMember(); };
  caption('STEP 1 · CONNECT', 'Unified Login', 'The logged-in user clicks "Connect Instagram" to log in and authorize their Instagram professional account.');
}

// ---------------------------------------------------------------- shell
// Sidebar of an account: single links and groups (a title that opens a list of pages).
// Customers see the short menu: plan the content first, then automations and campaigns; the rest is in "More" (starts closed).
const NAV = [
  ['overview', 'Home', 'grid'], // the profile; the results (dashboard) are the second page of Home
  ['planner', 'Post schedule', 'calendar'],
  ['ideas', 'Post ideas', 'bulb'],
  ['scripts', 'Scripts', 'film'],
  ['automations', 'Automations', 'bolt'],
  ['campaigns', 'Campaigns', 'megaphone'],
  { id: 'more', label: 'More', icon: 'dots', closed: true, items: [['comments', 'Comments', 'chat'], ['lives', 'Live', 'live']] },
];
// Bottom bar of small screens; these screens are hidden from the "More" sheet (class in-tab)
const TAB_ITEMS = [['overview', 'Home', 'home'], ['planner', 'Agenda', 'calendar'], ['automations', 'Automations', 'bolt'], ['inbox', 'Direct', 'send']];
// App Review mode keeps the full menu: the Meta instructions (docs/APP_REVIEW_ROTEIRO.md) name these items.
const NAV_REVIEW = [
  ['dashboard', 'Overview', 'grid'],
  ['overview', 'Profile', 'user'],
  { id: 'camp', label: 'Campaigns', icon: 'megaphone', items: [['campaigns', 'All campaigns', 'megaphone'], ['audiences', 'Audiences', 'target'], ['contents', 'Contents', 'image']] },
  ['inbox', 'Direct', 'send'],
  { id: 'auto', label: 'Automations', icon: 'bolt', items: [['automations', 'Auto replies', 'bolt'], ['lives', 'Live', 'live'], ['comments', 'Comments', 'chat']] },
];
const NAV_ALIAS = { posts: 'overview', insights: 'dashboard', create: 'overview' };
const NAV_ALIAS_SHORT = { ...NAV_ALIAS, dashboard: 'overview', insights: 'overview', audiences: 'campaigns', contents: 'campaigns' };
const NAV_FOOT = [['settings', 'Instagram settings', 'gear']]; // App Review mode only; customers find it in the profile menu
// Header: member avatar + menu (Settings · Billing · Log out)
function profileMenu() {
  const m = S.me.member || {};
  return `<div class="pm"><button type="button" class="pm-btn" id="pm-btn" aria-haspopup="menu" aria-expanded="false"><span class="avatar pm-av">${initials(m.name)}</span><span class="pm-n"><b>${esc((m.name || '').split(' ')[0])}</b><small>${esc(m.plan?.name || 'No plan')}</small></span><svg class="i caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="currentColor" stroke="none"/></svg></button>
    <div class="pm-pop" id="pm-pop" role="menu" hidden><div class="pm-head"><span class="avatar pm-av lg">${initials(m.name)}</span><div><b>${esc(m.name || '')}</b><small>${esc(m.email || '')}</small></div></div>
      <a role="menuitem" href="#/account">${ic('gear')}Settings</a><a role="menuitem" href="#/settings">${ic('link')}Instagram settings</a><a role="menuitem" href="#/billing">${ic('money')}Billing</a><hr><button type="button" role="menuitem" id="pm-out" class="danger">${ic('logout')}Log out</button></div></div>`;
}
function bindProfileMenu() {
  const btn = $('#pm-btn'), pop = $('#pm-pop'); if (!btn) return;
  const open = (v) => { pop.hidden = !v; btn.setAttribute('aria-expanded', v); };
  btn.onclick = (e) => { e.stopPropagation(); open(pop.hidden); };
  $$('a', pop).forEach((a) => a.addEventListener('click', () => open(false)));
  $('#pm-out', pop).onclick = logoutMember;
  const outside = (e) => { if (!document.body.contains(pop)) return document.removeEventListener('click', outside); if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) open(false); };
  document.addEventListener('click', outside);
  pop.onkeydown = (e) => { if (e.key === 'Escape') { open(false); btn.focus(); } };
}
const NAV_FEATURE = { lives: 'live', automations: 'automations' };
const navLink = (active) => ([k, l, i]) => `<a href="#/${k}" class="${active === k ? 'active' : ''}${TAB_ITEMS.some(([t]) => t === k) ? ' in-tab' : ''}" ${active === k ? 'aria-current="page"' : ''}>${ic(i)}${l}${NAV_FEATURE[k] && !can(NAV_FEATURE[k]) ? `<span class="nav-lock" title="Not in your plan">${ic('lock')}</span>` : ''}</a>`;
const navOpen = (id, closed) => { try { const v = localStorage.getItem('nav-' + id); return closed ? v === '1' : v !== '0'; } catch { return !closed; } };
const navItem = (active) => (n) => {
  if (Array.isArray(n)) return navLink(active)(n);
  const here = n.items.some(([k]) => k === active), open = here || navOpen(n.id, n.closed);
  return `<div class="nav-g ${open ? 'open' : ''} ${here ? 'here' : ''}"><button type="button" class="nav-gh" data-navg="${n.id}" aria-expanded="${open}">${ic(n.icon)}<span>${n.label}</span><svg class="i nav-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
    <ul class="nav-sub">${n.items.map((x) => `<li>${navLink(active)(x)}</li>`).join('')}</ul></div>`;
};
const bindNavGroups = () => $$('[data-navg]').forEach((b) => b.onclick = () => {
  const g = b.parentElement, open = !g.classList.contains('open');
  g.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
  try { localStorage.setItem('nav-' + b.dataset.navg, open ? '1' : '0'); } catch { /* private mode */ }
});

// Small screens: floating bar at the bottom (like Instagram). The TAB_ITEMS screens are one tap away;
// "More" opens the sidebar as a sheet with the account selector and the other screens.
const tabbar = (active) => {
  const main = TAB_ITEMS, here = main.some(([k]) => k === active);
  return `<nav class="tabbar" aria-label="Main menu">${main.map(([k, l, i]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></a>`).join('')}<button type="button" id="tab-more" class="${here ? '' : 'on'}" aria-haspopup="true" aria-controls="side" aria-expanded="false">${ic('menu')}<span>More</span></button></nav>`;
};
// The bar shrinks to icons while scrolling down and comes back when scrolling up
let lastY = 0;
window.addEventListener('scroll', () => {
  const y = Math.max(0, window.scrollY);
  if (Math.abs(y - lastY) < 8) return;
  $('.tabbar')?.classList.toggle('mini', y > lastY && y > 40);
  lastY = y;
}, { passive: true });

// Small screens: opens and closes the sidebar (sheet for customers, side drawer in App Review mode)
function bindDrawer() {
  const sh = $('.shell'), tog = $('#tab-more') || $('#nav-tog'), side = $('#side');
  const open = (v) => { sh.classList.toggle('nav-open', v); tog.setAttribute('aria-expanded', v); if (v) $$('.nav a', side).find((a) => a.offsetParent)?.focus(); };
  tog.onclick = () => open(true);
  $('#nav-shade').onclick = () => { open(false); tog.focus(); };
  side.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sh.classList.contains('nav-open')) { open(false); tog.focus(); } });
  side.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
}

async function switchAccount(id, to = '#/start') {
  if (id !== S.me.user?.id) {
    await api('/api/accounts/active', { method: 'POST', body: { id } });
    S.me = await api('/api/me');
  }
  if (location.hash === to) route(); else location.hash = to;
}

// Sidebar: Home (all accounts) · list of connected accounts · menu of the selected account
function shell(active, crumb) {
  clearTimers();
  const u = S.me.user || {};
  const onHome = active === 'home';
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side" id="side">
      ${BRAND}
      <div class="acc-sel">
        <button type="button" class="acc-sel-btn" id="acc-sel" aria-haspopup="listbox" aria-expanded="false">
          ${`${avatar(u, 34)}<span class="acc-sel-b"><b>@${esc(u.username || '')}</b><small>${esc(u.name || 'Instagram account')}</small></span>`}
          <svg class="i caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="currentColor" stroke="none"/></svg>
        </button>
        <div class="acc-pop" id="acc-pop" hidden>
          <div class="acc-pop-q"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="acc-q" placeholder="Search accounts" aria-label="Search accounts"></div>
          <div class="acc-pop-l" role="listbox" id="acc-l">${S.me.accounts.map((a) => `<button type="button" role="option" aria-selected="${a.id === u.id}" class="acc-opt" data-acc="${esc(a.id)}" data-k="${esc((a.username + ' ' + (a.name || '')).toLowerCase())}"><span class="rdot"></span>${avatar(a, 32)}<span class="acc-sel-b"><b>@${esc(a.username)}</b><small>${a.tokenInvalid ? '<span style="color:var(--danger)">Reconnect needed</span>' : esc(a.name || 'Instagram account')}</small></span></button>`).join('')}</div>
          <div class="acc-pop-f"><a class="btn sm" href="#/home">${ic('plus')}Connect account</a></div>
        </div>
      </div>
      ${S.review ? `<a class="btn new-post" href="#/campaigns?new=1">${ic('plus')}New campaign</a>` : `<a class="btn new-post" href="#/automations?type=comments&new=1">${ic('plus')}New automation</a>`}
      <nav class="nav" aria-label="Account">${(S.review ? NAV_REVIEW : NAV).map(navItem((S.review ? NAV_ALIAS : NAV_ALIAS_SHORT)[active] || active)).join('')}</nav>
      ${S.review ? `<nav class="nav side-foot" aria-label="System">${NAV_FOOT.map(navLink(active)).join('')}</nav>` : ''}
    </aside>
    <div class="main">
      <header class="top">
        ${S.review ? `<button type="button" class="nav-tog" id="nav-tog" aria-label="Open menu" aria-controls="side" aria-expanded="false">${ic('menu')}</button>` : ''}
        <a class="top-logo" href="#/start" aria-label="Slace — overview"><img src="/brand/slace-logo-color.png" alt="Slace"></a>
        <span class="crumbs">${onHome ? `<a href="#/start" style="color:inherit;text-decoration:none">@${esc(u.username || '')}</a>` : `<a href="#/home" style="color:inherit;text-decoration:none">Accounts</a><span>/</span>@${esc(u.username || '')}`}<span>/</span><b>${esc(crumb)}</b></span>
        <div class="assets">${profileMenu()}</div>
      </header>
      <main class="content" id="view"></main>
    </div>
    <button type="button" class="nav-shade" id="nav-shade" aria-label="Close menu" tabindex="-1"></button>
    ${S.review ? '' : tabbar(NAV_ALIAS_SHORT[active] || active)}
  </div>`;
  $$('[data-acc]').forEach((b) => b.onclick = () => switchAccount(b.dataset.acc, onHome || !location.hash.match(/^#\/\w+/) ? '#/start' : '#/' + location.hash.replace(/^#\//, '').split('?')[0]));
  bindProfileMenu(); bindNavGroups(); bindDrawer(); if (!VW.started) videoWatch();
  // Account selector dropdown
  const selBtn = $('#acc-sel'), pop = $('#acc-pop');
  const openPop = (open) => { pop.hidden = !open; selBtn.setAttribute('aria-expanded', open); if (open) { $('#acc-q').value = ''; $$('.acc-opt', pop).forEach((o) => { o.hidden = false; }); setTimeout(() => $('#acc-q')?.focus(), 30); } };
  selBtn.onclick = (e) => { e.stopPropagation(); openPop(pop.hidden); };
  $('#acc-q').oninput = (e) => { const q = e.target.value.trim().toLowerCase().replace('@', ''); $$('.acc-opt', pop).forEach((o) => { o.hidden = q && !o.dataset.k.includes(q); }); };
  $$('a', pop).forEach((a) => a.addEventListener('click', () => openPop(false)));
  const outside = (e) => { if (!document.body.contains(pop)) return document.removeEventListener('click', outside); if (!pop.hidden && !pop.contains(e.target) && !selBtn.contains(e.target)) openPop(false); };
  document.addEventListener('click', outside);
  pop.onkeydown = (e) => { if (e.key === 'Escape') { openPop(false); selBtn.focus(); } };
  return $('#view');
}

// ---------------------------------------------------------------- home: all connected accounts
async function viewHome() {
  const el = shell('home', 'Connected accounts');
  caption('HOME', PB, 'All Instagram professional accounts connected to the panel. Click an account to manage it, or connect a new one.');
  el.innerHTML = head('Workspace', 'Connected accounts', `${S.me.accounts.length} Instagram account${S.me.accounts.length === 1 ? '' : 's'} linked to this panel`, `${perm(PB)}<button class="btn ghost sm" id="refresh">${ic('refresh')}Refresh</button><a class="btn sm" href="/auth/instagram">${ic('plus')}Connect new account</a>`)
    + `<div class="acc-grid" id="grid">${S.me.accounts.map(() => skel(220)).join('')}${skel(220)}</div>`;
  $('#refresh', el).onclick = viewHome;
  let list = [];
  try { list = await api('/api/accounts/summary'); } catch (e) { $('#grid', el).innerHTML = errBox(e); return; }
  const card = (a) => `<article class="acc-card ${a.tokenInvalid ? 'bad' : ''}">
      <div class="row" style="flex-wrap:nowrap">${avatar(a, 56)}<div style="min-width:0;flex:1"><h3>@${esc(a.username)}</h3><small class="muted">${esc(a.name || '')}</small></div>
        ${a.tokenInvalid ? '<span class="chip red"><i></i>Reconnect</span>' : a.error ? '<span class="chip amber" title="' + esc(a.error) + '"><i></i>Check</span>' : '<span class="chip green"><i></i>Connected</span>'}</div>
      <div class="acc-stats"><div><b>${a.followers_count != null ? compact(a.followers_count) : '—'}</b><small>Followers</small></div><div><b>${a.follows_count != null ? compact(a.follows_count) : '—'}</b><small>Following</small></div><div><b>${a.media_count != null ? compact(a.media_count) : '—'}</b><small>Posts</small></div></div>
      <div class="acc-meta">${a.scheduled ? `<span>${ic('clock')}${a.scheduled} scheduled</span>` : ''}${a.rules ? `<span>${ic('bolt')}${a.rules} automation${a.rules === 1 ? '' : 's'}</span>` : ''}${a.inbox ? `<span>${ic('send')}${a.inbox} conversation${a.inbox === 1 ? '' : 's'}</span>` : ''}</div>
      <div class="row">${a.tokenInvalid ? `<a class="btn sm" href="/auth/instagram" data-reconnect>${ic('refresh')}Reconnect</a>` : `<button class="btn sm" data-open="${esc(a.id)}">Manage ${ic('arrow')}</button>`}
        <button class="btn ghost sm" data-go="${esc(a.id)}" data-to="#/create" ${a.tokenInvalid ? 'disabled' : ''}>${ic('plus')}Post</button><button class="btn ghost sm" data-go="${esc(a.id)}" data-to="#/inbox" ${a.tokenInvalid ? 'disabled' : ''}>${ic('send')}Direct</button></div>
    </article>`;
  $('#grid', el).innerHTML = list.map(card).join('') + `<a class="acc-card add" href="/auth/instagram"><span class="plus">${ic('plus')}</span><h3>Connect new account</h3><small class="muted">Log in and choose another Instagram professional account</small></a>`;
  $$('[data-open]', el).forEach((b) => b.onclick = () => switchAccount(b.dataset.open, '#/start'));
  $$('[data-go]', el).forEach((b) => b.onclick = () => switchAccount(b.dataset.go, b.dataset.to));
}

const head = (eyebrow, title, sub, tools = '') => `<div class="head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${sub}</p></div><div class="tools">${tools}</div></div>`;

// ---------------------------------------------------------------- profile (instagram_basic) — laid out like the Instagram profile
// Home has two pages: the Instagram profile and the results of the account (switch at the top right)
const homeSwitch = (on) => (S.review ? '' : `<div class="hm-bar"><nav class="seg hm-seg" aria-label="Home pages">${[['overview', 'Profile', 'user'], ['dashboard', 'Dashboard', 'chart']].map(([k, l, i]) => `<a href="#/${k}" ${k === on ? 'aria-current="page"' : ''}>${ic(i)}${l}</a>`).join('')}</nav></div>`);
async function viewOverview() {
  const tab = new URLSearchParams(location.hash.split('?')[1] || '').get('tab') || 'posts';
  if (tab === 'direct' && !wideInbox()) { history.replaceState(null, '', '#/inbox'); return viewInbox(); }
  const el = shell('overview', 'Profile');
  caption('STEP 2 · PROFILE', PB, 'After authorizing, the panel shows the connected account like its Instagram profile: @username, picture, posts, followers, following, bio and the post grid.');
  el.innerHTML = `${homeSwitch('overview')}<section class="igp ${!S.review && ['direct', 'base'].includes(tab) ? 'slim' : ''}" id="igp">${skel(180)}</section><div id="igtabs"></div><section id="iggrid">${skel(420)}</section>`;
  const [pr, md] = await Promise.allSettled([api('/api/profile'), api('/api/media?limit=36')]);
  if (pr.status === 'rejected') { $('#igp', el).innerHTML = errBox(pr.reason); return; }
  const p = pr.value.profile;
  const hist = Object.entries(pr.value.followerHistory || {}).sort(([a], [b]) => a.localeCompare(b));
  const growth = hist.length > 1 ? hist[hist.length - 1][1] - hist[Math.max(0, hist.length - 8)][1] : null;
  $('#igp', el).innerHTML = `
    <div class="igp-pic">${p.profile_picture_url ? `<img src="${esc(p.profile_picture_url)}" alt="">` : `<span>${initials(p.username)}</span>`}</div>
    <div class="igp-main">
      <div class="igp-row"><h1>${esc(p.username)}</h1><span class="chip blue"><i></i>Professional</span>
        <span class="spacer"></span>
        <a class="btn sm" href="#/create">${ic('plus')}New post</a>${S.review ? `<a class="btn ghost sm" href="#/dashboard">${ic('chart')}Dashboard</a>` : `<a class="btn ghost sm" href="#/overview?tab=direct">${ic('send')}Direct</a><a class="btn ghost sm" href="#/overview?tab=base">${ic('layers')}Brand database</a>`}<a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.instagram.com/${esc(p.username)}/" aria-label="Open on Instagram">${ic('ext')}</a></div>
      <ul class="igp-stats">
        <li><b>${num(p.media_count)}</b> posts</li>
        <li><b>${num(p.followers_count)}</b> followers${growth ? ` <span class="delta ${growth > 0 ? 'up' : 'down'}">${growth > 0 ? '+' : ''}${num(growth)} 7d</span>` : ''}</li>
        <li><b>${num(p.follows_count)}</b> following</li>
      </ul>
      <div class="igp-bio"><b>${esc(p.name || '')}</b>${p.biography ? `<p>${esc(p.biography)}</p>` : ''}${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">${ic('link')}${esc(p.website.replace(/^https?:\/\//, ''))}</a>` : ''}</div>
    </div>`;
  const TABS = [['posts', 'Posts', 'grid'], ['reels', 'Reels', 'play'], ['scheduled', 'Scheduled', 'calendar'], ...(S.review ? [] : [['direct', 'Direct', 'send'], ['base', 'Brand database', 'layers']])];
  $('#igtabs', el).innerHTML = `<nav class="igp-tabs" role="tablist">${TABS.map(([k, l, i]) => `<a role="tab" href="#/overview?tab=${k}" aria-selected="${tab === k}">${ic(i)}${l}</a>`).join('')}</nav>`;
  const grid = $('#iggrid', el);
  if (tab === 'base' && !S.review) return drawBrandBase(grid);
  if (tab === 'direct' && !S.review) return drawInbox(grid, 'inside');
  if (tab === 'scheduled') {
    try {
      const jobs = (await api('/api/jobs')).filter((j) => ['scheduled', 'processing', 'queued', 'failed'].includes(j.status));
      grid.innerHTML = jobs.length ? `<div class="mgrid ig3">${jobs.map((j) => `<a class="mcell" href="#/create" title="${esc(j.caption || '')}">${j.media[0]?.kind === 'image' ? `<img src="${esc(j.media[0].url)}" alt="">` : `<span class="mc-ph">${ic('film')}</span>`}<span class="badge">${esc(j.status === 'scheduled' ? dateTime(j.scheduledAt) : titleCase(j.status))}</span></a>`).join('')}</div>`
        : `<div class="empty"><b>No scheduled posts</b>Schedule a post from “New post”.<div style="margin-top:14px"><a class="btn sm" href="#/create">${ic('plus')}New post</a></div></div>`;
    } catch (e) { grid.innerHTML = errBox(e); }
    return;
  }
  if (md.status === 'rejected') { grid.innerHTML = errBox(md.reason); return; }
  const list = md.value.data.filter((m) => tab !== 'reels' || m.media_product_type === 'REELS');
  grid.innerHTML = list.length ? mediaGrid(list).replace('class="mgrid"', 'class="mgrid ig3"') : `<div class="empty"><b>${tab === 'reels' ? 'No reels yet' : 'No posts yet'}</b>Publish from “New post”.</div>`;
  bindMediaGrid(grid, list);
}

const mediaGrid = (list) => `<div class="mgrid">${list.map((m) => `<button class="mcell" data-m="${esc(m.id)}" aria-label="Open post from ${esc(date(m.timestamp))}">${thumbOf(m) ? `<img src="${esc(thumbOf(m))}" alt="" loading="lazy">` : ''}${kindLabel(m) ? `<span class="badge">${kindLabel(m)}</span>` : ''}<span class="ov"><span>${ic('heart')}${compact(m.like_count)}</span><span>${ic('chat')}${compact(m.comments_count)}</span></span></button>`).join('')}</div>`;
const bindMediaGrid = (box, list) => $$('[data-m]', box).forEach((b) => b.onclick = () => openMedia(list.find((m) => m.id === b.dataset.m), list));

// ---------------------------------------------------------------- brand database (tab of the profile): what the customer tells about the brand; every idea, script, schedule, art and video uses it
const KB_ROWS = [
  ['about', 'The business', 'What the company does, since when, where it serves', 'e.g. We are a software house that builds custom systems for small and medium companies all over Brazil.'],
  ['offer', 'Products and services', 'What you sell, for whom and for how much', 'e.g. Custom systems from R$ 5,000&#10;Websites and landing pages&#10;Support plan: R$ 300 a month'],
  ['audience', 'Ideal customer', 'Who buys from you and what problem they have', 'e.g. Owners of companies with 5 to 50 employees who still control everything in spreadsheets.'],
  ['proof', 'Differentials and results', 'Why choose you: numbers, cases and testimonials that are real', 'e.g. 40 systems delivered&#10;Support in less than 2 hours&#10;Case: a store that cut 10 hours of manual work a week'],
  ['contact', 'Contact and links', 'Where the posts should send people', 'e.g. WhatsApp (11) 99999-9999&#10;Website: mysite.com&#10;Always invite people to call on Direct'],
  ['voice', 'Way of speaking', 'Tone, words you use and words you avoid', 'e.g. Simple and direct, without technical terms. We say “system”, never “solution”.'],
  ['look', 'Look of the brand', 'Logo, colours, style and example images'],
  ['rules', 'Rules', 'What we must always do or never do', 'e.g. Always put the logo in the corner&#10;Never use red&#10;Never promise a deadline&#10;Do not use emojis'],
  ['profiles', 'Profiles that inspire you', 'Up to 5 professional accounts of your niche'],
  ['extra', 'Other information', 'Dates, promotions, history, frequent questions', 'e.g. Frequently asked questions, founder’s story, promotion of the month…'],
];
const CHEV = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const KB_COLOR_ROWS = [['main', 'Main'], ['accent', 'Highlight'], ['background', 'Background'], ['text', 'Text']];
async function drawBrandBase(box) {
  let d;
  try { d = await api('/api/brand-base'); } catch (e) { box.innerHTML = errBox(e); return; }
  const owner = S.me.user.id, pr = d.profile;
  const st = { texts: { ...d.texts }, rules: d.rules || '', colors: { ...d.colors }, logo: d.logo, refImages: [...d.refImages], references: [...d.references] };
  let saved = JSON.stringify(st), saving = false;

  const filled = { look: () => !!(st.logo || Object.keys(st.colors).length || st.texts.visual || st.refImages.length), rules: () => !!st.rules.trim(), profiles: () => !!st.references.length };
  const isFull = (k) => (filled[k] ? filled[k]() : !!(st.texts[k] || '').trim());
  const peek = (k, hint) => (k === 'rules' ? st.rules : k === 'profiles' ? st.references.map((r) => '@' + r).join(', ') : k === 'look' ? (st.texts.visual || '') : st.texts[k] || '').replace(/\s+/g, ' ').trim().slice(0, 110) || (isFull(k) ? '' : hint);
  const area = (k, ph, max, val, rows = 5) => `<textarea data-kt="${k}" rows="${rows}" maxlength="${max}" placeholder="${ph}" aria-label="${esc((KB_ROWS.find((r) => r[0] === k) || [])[1] || 'Visual style')}">${esc(val || '')}</textarea><small class="kb-n"><span data-kn="${k}">${(val || '').length}</span>/${max}</small>`;
  const body = {
    look: () => `<div class="kb-look"><div><b class="kb-l">Logo</b><div class="kb-logo">${st.logo || pr?.logo || S.me.user.picture ? `<img src="${esc(st.logo || pr?.logo || S.me.user.picture)}" alt="">` : `<span>${ic('image')}</span>`}<div><button type="button" class="btn ghost sm" data-k-logo>${ic('image')}Change logo</button>${st.logo ? '<button type="button" class="link-btn" data-k-logo-x>Use the profile picture</button>' : '<small class="muted">Using the profile picture</small>'}</div></div></div>
      <div><b class="kb-l">Colours</b><div class="kb-cols">${KB_COLOR_ROWS.map(([k, l]) => `<div class="kb-col ${st.colors[k] ? 'on' : ''}"><label><input type="color" data-kc="${k}" value="${esc(st.colors[k] || '#808080')}" aria-label="${l}"><i style="${st.colors[k] ? `background:${esc(st.colors[k])}` : ''}">${st.colors[k] ? '' : ic('plus')}</i></label><span>${l}</span>${st.colors[k] ? `<button type="button" data-kc-x="${k}" title="Remove colour" aria-label="Remove colour"><span class="mono">${esc(st.colors[k])}</span>${ic('x')}</button>` : '<small>automatic</small>'}</div>`).join('')}</div></div></div>
      <b class="kb-l">Visual style</b>${area('visual', 'e.g. Clean, lots of white space, big titles, photos of real people. Never use drawings.', d.limits.visual, st.texts.visual, 3)}
      <b class="kb-l">Example images</b><p class="kb-p">Up to 6 images with the look you want. We follow the style, without copying.</p>
      <div class="ag-rimgs">${st.refImages.map((u) => `<span class="ag-rimg"><img src="${esc(u)}" alt=""><button type="button" data-ki-x="${esc(u)}" aria-label="Remove image">${ic('x')}</button></span>`).join('')}${st.refImages.length < 6 ? `<button type="button" class="ag-rimg add" data-ki-add>${ic('plus')}<small>Add image</small></button>` : ''}</div>`,
    profiles: () => `<div class="kw-box">${st.references.map((r) => `<span class="kw">@${esc(r)}<button type="button" data-kr-x="${esc(r)}" aria-label="Remove @${esc(r)}">${ic('x')}</button></span>`).join('')}<input id="kb-ref" placeholder="${st.references.length >= 5 ? 'Limit of 5 accounts' : '@account and Enter'}" ${st.references.length >= 5 ? 'disabled' : ''} aria-label="Add reference account"></div><p class="kb-p">We look at the posts that worked best on these profiles to have ideas for yours.</p>`,
  };
  const row = ([k, l, hint, ph]) => `<details class="kb-row" data-k="${k}"><summary><i class="kb-ok">${ic('check')}</i><span class="kb-t"><b>${l}</b><small></small></span>${CHEV}</summary><div class="kb-b">${body[k] ? body[k]() : area(k, ph, k === 'rules' ? 1500 : d.limits[k], k === 'rules' ? st.rules : st.texts[k])}</div></details>`;
  box.innerHTML = `<div class="kb"><section class="card kb-main"><header class="kb-h"><div><h2>Brand database</h2><p class="sub">Tell us about your brand. Everything we create follows what is here.</p></div><span class="kb-prog"><span id="kb-count"></span><i><u></u></i></span></header>${KB_ROWS.map(row).join('')}</section>
    <aside class="card kb-side"><h2>What we read from the profile</h2><p class="sub">Used together with the database. When they disagree, the database wins.</p>
      ${pr ? `<div class="ag-pal">${pr.palette.map((c) => `<span class="ag-sw" title="${esc(c.hex)}"><i style="background:${esc(c.hex)}"></i></span>`).join('')}</div><dl data-no-tr id="kb-pr"></dl>` : '<p class="kb-p">We have not read this profile yet. It happens on its own when you create the first content.</p>'}
      <button type="button" class="btn ghost sm" id="kb-read">${ic('refresh')}${pr ? 'Read the profile again' : 'Read the profile now'}</button></aside></div>
    <div class="kb-save" id="kb-save" hidden><span>You have unsaved changes</span><button type="button" class="btn sm" id="kb-ok">${ic('check')}Save</button></div>
    <input type="file" id="kb-file" accept="image/jpeg,image/png" hidden>`;
  if (pr) $('#kb-pr', box).innerHTML = [[S.review ? 'Niche' : 'Nicho', pr.niche], [S.review ? 'Style' : 'Estilo', pr.summary], [S.review ? 'Tone' : 'Tom de voz', pr.tone]].filter(([, v]) => v).map(([l, v]) => `<dt>${l}</dt><dd>${esc(v)}</dd>`).join('');
  const sync = () => {
    KB_ROWS.forEach(([k, , hint]) => { const r = $(`[data-k="${k}"]`, box), full = isFull(k), t = peek(k, hint), sm = $('.kb-t small', r); r.classList.toggle('ok', full); sm.toggleAttribute('data-no-tr', full); if (sm.textContent !== t) sm.textContent = t; });
    const n = KB_ROWS.filter(([k]) => isFull(k)).length;
    $('#kb-count', box).textContent = `${n} of ${KB_ROWS.length} filled in`; $('.kb-prog u', box).style.width = `${(n / KB_ROWS.length) * 100}%`;
    $('#kb-save', box).hidden = JSON.stringify(st) === saved;
  };
  const redraw = (k) => { $(`[data-k="${k}"] .kb-b`, box).innerHTML = body[k](); sync(); };
  const pickFile = (multiple, done) => {
    const f = $('#kb-file', box); f.multiple = multiple; f.value = '';
    f.onchange = async () => {
      for (const x of [...f.files].slice(0, multiple ? 6 - st.refImages.length : 1)) {
        if (!/^image\/(jpeg|png)$/.test(x.type)) { toast('Use JPEG or PNG images.', false); continue; }
        try { const r = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': x.type, 'x-slace-account': owner }, body: x }); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Upload failed'); done(j.url); } catch (e) { toast(esc(e.message), false); }
      }
      redraw('look');
    };
    f.click();
  };
  const addRef = () => {
    const i = $('#kb-ref', box), v = i.value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase();
    if (!v) return;
    if (!/^[a-z0-9._]{1,30}$/.test(v)) return toast('This profile name is not valid.', false);
    if (!st.references.includes(v)) st.references.push(v);
    redraw('profiles'); $('#kb-ref', box).focus();
  };
  // the request always carries the account that was open, even when the person changes account before it is saved
  const send = async () => {
    if ($('#kb-ref', box)?.value.trim()) addRef();
    if (saving || JSON.stringify(st) === saved) return true;
    saving = true; const now = JSON.stringify(st);
    try {
      const r = await fetch('/api/brand-base', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-slace-account': owner }, body: now, keepalive: now.length < 60000 });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || 'Request failed');
      saved = now; toast('Brand database saved.'); return true;
    } catch (e) { toast(esc(e.message), false); return false; }
    finally { saving = false; if (box.isConnected) sync(); }
  };
  box.oninput = (e) => {
    const t = e.target;
    if (t.dataset.kt) { if (t.dataset.kt === 'rules') st.rules = t.value; else if (t.value.trim()) st.texts[t.dataset.kt] = t.value; else delete st.texts[t.dataset.kt]; $(`[data-kn="${t.dataset.kt}"]`, box).textContent = t.value.length; sync(); }
  };
  box.onchange = (e) => { const k = e.target.dataset.kc; if (k) { st.colors[k] = e.target.value.toUpperCase(); redraw('look'); } };
  box.onkeydown = (e) => { if (e.target.id === 'kb-ref' && (e.key === 'Enter' || e.key === ',')) { e.preventDefault(); addRef(); } };
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const x = b.dataset;
    if ('kLogo' in x) pickFile(false, (u) => { st.logo = u; });
    else if ('kLogoX' in x) { st.logo = null; redraw('look'); }
    else if (x.kcX) { delete st.colors[x.kcX]; redraw('look'); }
    else if (x.kiX) { st.refImages = st.refImages.filter((u) => u !== x.kiX); redraw('look'); }
    else if ('kiAdd' in x) pickFile(true, (u) => { if (st.refImages.length < 6) st.refImages.push(u); });
    else if (x.krX) { st.references = st.references.filter((r) => r !== x.krX); redraw('profiles'); }
  };
  $('#kb-ok', box).onclick = async (e) => { e.currentTarget.disabled = true; const b = e.currentTarget; await send(); b.disabled = false; };
  $('#kb-read', box).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; b.innerHTML = `${ic('refresh')}Reading the profile…`;
    if (!(await send())) { b.disabled = false; return; }
    try { await api('/api/agent/brand/analyze', { method: 'POST', body: { lang: 'pt' } }); toast('Profile read.'); if (box.isConnected) drawBrandBase(box); }
    catch (er) { toast(esc(er.message), false); b.disabled = false; b.innerHTML = `${ic('refresh')}Read the profile again`; }
  };
  // leaving the page saves what was typed
  onLeave = send; window.onpagehide = () => { if (onLeave === send) send(); };
  const first = KB_ROWS.find(([k]) => !isFull(k)); if (first) $(`[data-k="${first[0]}"]`, box).open = true;
  sync();
}

// Post detail, laid out like Instagram: the media on one side; caption, comments, numbers and the comment box on the other
const richText = (t) => String(t || '').split(/([#@][\p{L}\p{N}_.]+)/u).map((x, i) => (i % 2 ? `<span class="ip-tag">${esc(x)}</span>` : esc(x))).join('');
const POST_METRIC = { reach: 'Accounts reached', views: 'Views', total_interactions: 'Interactions', shares: 'Shares', saved: 'Saves', profile_visits: 'Profile visits', follows: 'New followers', replies: 'Replies', navigation: 'Navigation', ig_reels_avg_watch_time: 'Average watch time', ig_reels_video_view_total_time: 'Total watch time' };
const CHEV_SIDE = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'}"/></svg>`;
async function openMedia(first, list = [first]) {
  const d = dialog('', 'ip-modal'), over = d.el.parentElement, me = S.me.user;
  let m = first, turn = 0, replyTo = null, data = [];
  const at = () => list.findIndex((x) => x.id === m.id);
  const who = (c) => c.username || c.from?.username || 'user';
  d.el.setAttribute('aria-label', 'Post');
  if (list.length > 1) {
    over.insertAdjacentHTML('beforeend', `<button type="button" class="ip-nav prev" data-go="-1" aria-label="Previous post">${CHEV_SIDE(-1)}</button><button type="button" class="ip-nav next" data-go="1" aria-label="Next post">${CHEV_SIDE(1)}</button>`);
    $$('.ip-nav', over).forEach((b) => b.onclick = () => go(+b.dataset.go));
  }
  const go = (n) => { const x = list[at() + n]; if (x) { m = x; draw(); } };
  const key = (e) => {
    if (!over.isConnected) return document.removeEventListener('keydown', key);
    if ($$('.overlay').pop() !== over || e.target.matches('input, textarea')) return;
    if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1);
  };
  document.addEventListener('keydown', key);

  const comment = (c, isReply = false) => `<li class="ip-c ${c.hidden ? 'off' : ''}" data-c="${esc(c.id)}">${avatar(who(c) === me.username ? me : { username: who(c) }, isReply ? 26 : 34)}<div class="ip-cb"><p><b data-no-tr>${esc(who(c))}</b> <span data-no-tr>${richText(c.text)}</span></p>
    <div class="ip-ca"><time>${esc(ago(c.timestamp))}</time>${c.like_count ? `<span>${num(c.like_count)} ${c.like_count === 1 ? 'like' : 'likes'}</span>` : ''}${c.hidden ? '<span>Hidden</span>' : ''}<button type="button" data-a="reply">Reply</button><button type="button" data-a="more" aria-label="More actions" aria-haspopup="menu">${ic('dots')}</button></div>
    ${!isReply && c.replies?.data?.length ? `<ul>${[...c.replies.data].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp))).map((r) => comment(r, true)).join('')}</ul>` : ''}</div></li>`;

  function draw() {
    const mine = ++turn; replyTo = null; data = [];
    const kind = kindLabel(m);
    d.el.innerHTML = `<div class="ip-media" id="ip-media"></div><div class="ip-side">
      <header class="ip-h">${avatar(me, 38)}<div><b data-no-tr>${esc(me.username)}</b><small>${esc(date(m.timestamp))}${kind ? ` · <span>${kind}</span>` : ''}</small></div><button type="button" class="ip-ib" id="ip-more" aria-label="More actions" aria-haspopup="menu">${ic('dots')}</button><button type="button" class="ip-ib" data-close aria-label="Close">${ic('x')}</button></header>
      <div class="ip-scroll"><ul class="ip-list"><li class="ip-c">${avatar(me, 34)}<div class="ip-cb"><p><b data-no-tr>${esc(me.username)}</b> ${m.caption ? `<span data-no-tr>${richText(m.caption)}</span>` : '<span class="muted">(No caption)</span>'}</p><div class="ip-ca"><time>${esc(ago(m.timestamp))}</time></div></div></li></ul>
        <ul class="ip-list" id="ip-comments"><li class="ip-wait">${skel(44)}</li></ul></div>
      <footer class="ip-f"><div class="ip-stats"><span title="Likes">${ic('heart')}<b>${num(m.like_count)}</b></span><button type="button" id="ip-chat" title="Comments" aria-label="Write a comment">${ic('chat')}<b id="ip-nc">${num(m.comments_count)}</b></button><span title="Shares">${ic('send')}<b id="ip-sh">–</b></span><span title="Saves">${ic('bookmark')}<b id="ip-sv">–</b></span></div>
        <details class="ip-met"><summary>View post insights ${CHEV}</summary><div id="mi">${skel(70)}</div></details>
        <form class="ip-form" id="ip-form"><div class="ip-to" id="ip-to" hidden></div><div class="ip-fr"><input type="text" name="t" maxlength="2200" autocomplete="off" placeholder="Add a comment…" aria-label="Add a comment"><button type="submit" disabled>Publish</button></div></form></footer></div>`;
    $$('.ip-nav', over).forEach((b) => { b.hidden = !list[at() + +b.dataset.go]; });
    slides([m]);
    if (m.media_type === 'CAROUSEL_ALBUM') api(`/api/media/${encodeURIComponent(m.id)}`).then((r) => { if (mine === turn && r.children?.data?.length > 1) slides(r.children.data); }).catch(() => {});
    $('#ip-more', d.el).onclick = (e) => kebab(e.currentTarget, [
      { label: 'Open on Instagram', icon: 'ext', run: () => window.open(m.permalink, '_blank', 'noopener') },
      m.caption && { label: 'Copy caption', icon: 'copy', run: () => navigator.clipboard.writeText(m.caption).then(() => toast('Copied.'), () => toast('Could not copy.', false)) },
      { label: 'Manage comments', icon: 'chat', run: () => { d.close(); location.hash = `#/comments?media=${encodeURIComponent(m.id)}`; } },
    ]);
    const f = $('#ip-form', d.el), inp = f.t, btn = $('button', f);
    $('#ip-chat', d.el).onclick = () => inp.focus();
    inp.oninput = () => { btn.disabled = !inp.value.trim(); };
    f.onsubmit = async (e) => {
      e.preventDefault(); const text = inp.value.trim(); if (!text || btn.dataset.busy) return;
      btn.disabled = true; btn.dataset.busy = 1; btn.textContent = 'Posting…';
      try {
        await api(replyTo ? `/api/comments/${encodeURIComponent(replyTo.id)}/reply` : `/api/media/${encodeURIComponent(m.id)}/comments`, { method: 'POST', body: { message: text } });
        toast(replyTo ? 'Reply posted on Instagram.' : 'Comment posted on Instagram.');
        if (mine === turn) { inp.value = ''; reply(null); load(mine); }
      } catch (er) { toast(esc(er.message), false); }
      delete btn.dataset.busy; btn.textContent = 'Publish'; btn.disabled = !inp.value.trim();
    };
    load(mine); insights(mine);
  }
  // one picture or the slides of a carousel
  function slides(items) {
    const box = $('#ip-media', d.el); let k = 0;
    const show = () => {
      const x = items[k], video = x.media_type === 'VIDEO' && x.media_url;
      box.innerHTML = `${video ? `<video src="${esc(x.media_url)}" poster="${esc(x.thumbnail_url || '')}" controls playsinline></video>` : `<img src="${esc(thumbOf(x))}" alt="">`}${items.length > 1 ? `${k ? `<button type="button" class="ip-sl prev" aria-label="Previous slide">${CHEV_SIDE(-1)}</button>` : ''}${k < items.length - 1 ? `<button type="button" class="ip-sl next" aria-label="Next slide">${CHEV_SIDE(1)}</button>` : ''}<span class="ip-dots">${items.map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</span>` : ''}`;
      const el = $('img, video', box), fit = () => { const w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight; if (w && h && !k) box.style.setProperty('--r', Math.min(1.25, Math.max(0.5625, w / h))); };
      el.addEventListener(video ? 'loadedmetadata' : 'load', fit); fit();
      if ($('.ip-sl.prev', box)) $('.ip-sl.prev', box).onclick = () => { k--; show(); };
      if ($('.ip-sl.next', box)) $('.ip-sl.next', box).onclick = () => { k++; show(); };
    };
    show();
  }
  function reply(c) {
    replyTo = c; const box = $('#ip-to', d.el), inp = $('#ip-form', d.el).t;
    box.hidden = !c; box.innerHTML = c ? `<span>Replying to</span> <b data-no-tr>@${esc(c.name)}</b><button type="button" aria-label="Cancel reply">${ic('x')}</button>` : '';
    if (c) { inp.value = `@${c.name} `; inp.focus(); $('button', box).onclick = () => { inp.value = ''; inp.oninput(); reply(null); }; }
  }
  async function load(mine) {
    const box = $('#ip-comments', d.el);
    try {
      const r = await api(`/api/media/${encodeURIComponent(m.id)}/comments`); if (mine !== turn || !box.isConnected) return;
      data = r.data; $('#ip-nc', d.el).textContent = num(Math.max(m.comments_count || 0, data.length + data.reduce((n, c) => n + (c.replies?.data?.length || 0), 0)));
      box.innerHTML = data.length ? data.map((c) => comment(c)).join('') : '<li class="ip-none"><b>No comments yet</b><span>Start the conversation.</span></li>';
      $$('[data-a]', box).forEach((b) => b.onclick = () => act(b));
    } catch (e) { if (mine === turn && box.isConnected) box.innerHTML = `<li>${errBox(e)}</li>`; }
  }
  function act(b) {
    const node = b.closest('[data-c]'), id = node.dataset.c, mine = turn;
    const top = data.find((c) => c.id === id || c.replies?.data?.some((r) => r.id === id)), c = top.id === id ? top : top.replies.data.find((r) => r.id === id);
    if (b.dataset.a === 'reply') return reply({ id: top.id, name: who(c) }); // Instagram keeps every answer under the first comment
    kebab(b, [
      { label: c.hidden ? 'Unhide' : 'Hide', icon: c.hidden ? 'eye' : 'eyeoff', run: async () => { try { await api(`/api/comments/${encodeURIComponent(id)}/hide`, { method: 'POST', body: { hide: !c.hidden } }); toast(c.hidden ? 'Comment visible again.' : 'Comment hidden on Instagram.'); load(mine); } catch (e) { toast(esc(e.message), false); } } },
      { label: 'Delete', icon: 'trash', danger: true, run: async () => {
        if (!(await confirmBox({ title: 'Delete this comment?', body: `The comment by <b>@${esc(who(c))}</b> will be deleted from Instagram. This cannot be undone.`, confirm: 'Delete comment', danger: true }))) return;
        try { await api(`/api/comments/${encodeURIComponent(id)}`, { method: 'DELETE' }); toast('Comment deleted.'); m.comments_count = Math.max(0, (m.comments_count || 0) - 1); load(mine); } catch (e) { toast(esc(e.message), false); }
      } },
    ]);
  }
  async function insights(mine) {
    const box = $('#mi', d.el);
    try {
      const r = await api(`/api/insights/media/${encodeURIComponent(m.id)}`); if (mine !== turn || !box.isConnected) return;
      const v = (k) => r.metrics[k]?.value;
      if (v('shares') !== undefined) $('#ip-sh', d.el).textContent = num(v('shares')); if (v('saved') !== undefined) $('#ip-sv', d.el).textContent = num(v('saved'));
      const rows = Object.entries(r.metrics).filter(([k]) => !['likes', 'comments', 'shares', 'saved'].includes(k));
      box.innerHTML = (rows.length ? `<dl>${rows.map(([k, x]) => `<div><dt>${esc(POST_METRIC[k] || x.title || titleCase(k))}</dt><dd>${k.includes('time') ? (Number(x.value) / 1000).toFixed(1) + 's' : num(x.value)}</dd></div>`).join('')}</dl>` : '<p>Meta returned no metrics for this post.</p>') + tech(`GET /${esc(m.id)}/insights`);
    } catch (e) { if (mine === turn && box.isConnected) box.innerHTML = errBox(e); }
  }
  draw();
}

// ---------------------------------------------------------------- posts (instagram_basic)
async function viewPosts() {
  const el = shell('posts', 'Posts');
  caption('POSTS', PB, 'All posts of the connected account with likes and comments. Click a post to see its details and insights.');
  el.innerHTML = head('Content', 'Posts', 'Photos, carousels, reels and videos of your account', `${perm(PB)}<button class="btn ghost sm" id="refresh">${ic('refresh')}Refresh</button><a class="btn sm" href="#/create">${ic('plus')}Create post</a>`)
    + `<section class="card" id="grid">${skel(400)}</section>`;
  $('#refresh', el).onclick = viewPosts;
  const box = $('#grid', el);
  let all = [];
  const load = async (after) => {
    const r = await api(`/api/media?limit=24${after ? '&after=' + encodeURIComponent(after) : ''}`);
    all = [...all, ...r.data];
    box.innerHTML = `<div class="card-head"><div><h2>All posts <span class="chip grey" style="margin-left:6px">${all.length}${r.after ? '+' : ''}</span></h2>${tech('GET /{ig-user-id}/media · media_type, media_url, permalink, like_count, comments_count')}</div></div>
      ${all.length ? mediaGrid(all) : `<div class="empty"><b>No posts yet</b>Publish your first post from “Create post”.</div>`}
      ${r.after ? `<div style="text-align:center;margin-top:18px"><button class="btn ghost" id="more">Load more</button></div>` : ''}`;
    bindMediaGrid(box, all);
    const more = $('#more', box); if (more) more.onclick = () => { more.disabled = true; load(r.after).catch((e) => toast(esc(e.message), false)); };
  };
  try { await load(); } catch (e) { box.innerHTML = errBox(e); }
}

// ---------------------------------------------------------------- create post (instagram_content_publish)
const TYPES = [['IMAGE', 'Photo', 'image'], ['CAROUSEL', 'Carousel', 'layers'], ['REELS', 'Reel', 'film'], ['STORIES', 'Story', 'circle']];
async function viewCreate() {
  const el = shell('create', 'Create post');
  caption('STEP 3 · PUBLISH', PP, 'The user selects an image, writes a caption and clicks Publish. The panel creates a media container and publishes it on Instagram.');
  const st = { type: 'IMAGE', files: [], mode: 'now' };
  el.innerHTML = head('Publishing', 'Create post', 'Publish now or schedule photos, carousels, reels and stories', `${perm(PP)}<span id="quota" class="chip grey"><i></i>Checking quota…</span>`)
    + `<div class="pub"><section class="card">
        <div class="field"><span>Format</span><div class="seg" id="types">${TYPES.map(([k, l, i]) => `<button data-t="${k}" aria-pressed="${k === st.type}">${ic(i)}${l}</button>`).join('')}</div></div>
        <div class="field"><span id="media-label">Image</span><div class="drop" id="drop" tabindex="0" role="button"><b id="drop-t">Select an image</b><span id="drop-s">JPEG or PNG · converted to JPEG automatically</span></div><input type="file" id="file" hidden><div class="files" id="files"></div></div>
        <label class="field" id="cap-field"><span>Caption</span><textarea id="cap" maxlength="2200" rows="6" placeholder="Write a caption… #hashtags @mentions"></textarea><small id="cap-n">0 / 2,200 · 0 hashtags (max 30)</small></label>
        <div class="field"><span>When</span><div class="seg" id="when"><button data-w="now" aria-pressed="true">${ic('send')}Publish now</button><button data-w="schedule" aria-pressed="false">${ic('clock')}Schedule</button></div>
          <div id="sched" hidden style="margin-top:10px"><input type="datetime-local" id="at"><small>Your time zone: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)} · up to 75 days ahead</small></div></div>
        <div class="row" style="margin-top:8px"><span class="spacer"></span><button class="btn" id="go">${ic('send')}Publish</button></div>
        <div id="result" style="margin-top:14px"></div>
      </section>
      <aside><section class="card"><div class="card-head"><h2>Preview</h2></div><div class="preview"><div class="ph">${avatar(S.me.user, 28)}@${esc(S.me.user.username)}</div><div class="pm" id="pv">No media selected</div><div class="pc" id="pvc"></div></div></section></aside></div>
      <section class="card" style="margin-top:20px" id="jobs">${skel(120)}</section>`;

  api('/api/publishing-limit').then((q) => { const used = q.quota_usage ?? 0; const total = q.config?.quota_total ?? 100; $('#quota', el).className = 'chip ' + (used < total * 0.8 ? 'green' : 'amber'); $('#quota', el).innerHTML = `<i></i>${num(used)} / ${num(total)} posts in 24h`; })
    .catch(() => { $('#quota', el).innerHTML = '<i></i>Quota unavailable'; });

  const fileIn = $('#file', el), drop = $('#drop', el);
  const accept = () => (st.type === 'REELS' ? 'video/mp4,video/quicktime' : st.type === 'IMAGE' ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime');
  const max = () => (st.type === 'CAROUSEL' ? 10 : 1);
  const renderType = () => {
    $$('[data-t]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === st.type));
    fileIn.accept = accept(); fileIn.multiple = st.type === 'CAROUSEL';
    const t = { IMAGE: ['Image', 'Select an image', 'JPEG or PNG · converted to JPEG · aspect ratio 4:5 to 1.91:1'], CAROUSEL: ['Images and videos (2 to 10)', 'Select 2 to 10 files', 'Images are converted to JPEG · videos MP4/MOV'], REELS: ['Video', 'Select a video', 'MP4 or MOV · 3 s to 15 min · 9:16 recommended'], STORIES: ['Image or video', 'Select an image or video', 'Shown for 24 hours · 9:16 recommended'] }[st.type];
    $('#media-label', el).textContent = t[0]; $('#drop-t', el).textContent = t[1]; $('#drop-s', el).textContent = t[2];
    $('#cap-field', el).hidden = st.type === 'STORIES';
    if (st.files.length > max() || (st.type === 'REELS' && st.files.some((f) => f.kind !== 'video')) || (st.type === 'IMAGE' && st.files.some((f) => f.kind !== 'image'))) st.files = [];
    renderFiles();
  };
  const renderFiles = () => {
    $('#files', el).innerHTML = st.files.map((f, i) => `<div class="f">${f.kind === 'video' ? `<video src="${esc(f.preview)}" muted></video>` : `<img src="${esc(f.preview)}" alt="">`}<span class="st">${f.url ? '✓ Uploaded' : f.error ? 'Error' : 'Uploading…'}</span><button data-rm="${i}" aria-label="Remove file">${ic('x')}</button></div>`).join('');
    $$('[data-rm]', el).forEach((b) => b.onclick = () => { st.files.splice(+b.dataset.rm, 1); renderFiles(); });
    const f = st.files[0];
    $('#pv', el).innerHTML = f ? (f.kind === 'video' ? `<video src="${esc(f.preview)}" muted autoplay loop playsinline></video>` : `<img src="${esc(f.preview)}" alt="">`) : 'No media selected';
    $('#pv', el).style.aspectRatio = st.type === 'REELS' || st.type === 'STORIES' ? '9/16' : f?.ratio ? String(Math.min(Math.max(f.ratio, 0.8), 1.91)) : '1';
  };
  $$('[data-t]', el).forEach((b) => b.onclick = () => { st.type = b.dataset.t; renderType(); });
  // art + caption sent by the content agent
  try {
    const dr = JSON.parse(sessionStorage.getItem('draftPost') || 'null');
    sessionStorage.setItem('draftPost', 'null');
    if (dr?.urls?.length) { st.type = 'CAROUSEL'; renderType(); st.files = dr.urls.map((u) => ({ kind: 'image', url: u, preview: u, ratio: 0.8 })); renderFiles(); setTimeout(() => { $('#cap', el).value = dr.caption || ''; $('#cap', el).oninput(); }, 0); }
    else if (dr?.url) { const vid = dr.type === 'REELS'; st.type = vid ? 'REELS' : dr.type === 'STORIES' ? 'STORIES' : 'IMAGE'; renderType(); st.files = [vid ? { kind: 'video', url: dr.url, preview: dr.url, ratio: 0.5625 } : { kind: 'image', url: dr.url, preview: dr.url, ratio: dr.type === 'STORIES' ? 0.67 : 1 }]; renderFiles(); setTimeout(() => { $('#cap', el).value = dr.caption || ''; $('#cap', el).oninput(); }, 0); }
  } catch { /* no draft */ }
  drop.onclick = () => fileIn.click();
  drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); };
  fileIn.onchange = () => { addFiles([...fileIn.files]); fileIn.value = ''; };

  async function addFiles(list) {
    for (const file of list) {
      if (st.files.length >= max()) { if (max() === 1) st.files = []; else { toast(`A carousel accepts up to ${max()} items.`, false); break; } }
      const isVideo = file.type.startsWith('video/');
      if (st.type === 'REELS' && !isVideo) { toast('Reels need a video file.', false); continue; }
      if (st.type === 'IMAGE' && isVideo) { toast('For videos, choose the Reel format.', false); continue; }
      const item = { kind: isVideo ? 'video' : 'image', preview: URL.createObjectURL(file) };
      st.files.push(item); renderFiles();
      try {
        let blob = file, type = file.type;
        if (!isVideo) { const j = await toJpeg(file, st.type === 'STORIES'); blob = j.blob; type = 'image/jpeg'; item.ratio = j.ratio; item.preview = URL.createObjectURL(blob); }
        const res = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': type }, body: blob });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error?.message || 'Upload failed');
        item.url = j.url;
      } catch (e) { item.error = e.message; toast(esc(e.message), false); }
      renderFiles();
    }
  }

  const cap = $('#cap', el);
  cap.oninput = () => { const n = cap.value.length, h = (cap.value.match(/#[\p{L}\p{N}_]+/gu) || []).length; $('#cap-n', el).textContent = `${num(n)} / 2,200 · ${h} hashtags (max 30)`; $('#cap-n', el).style.color = h > 30 ? 'var(--danger)' : ''; $('#pvc', el).innerHTML = n ? `<b>${esc(S.me.user.username)}</b> ${esc(cap.value)}` : ''; };
  $$('[data-w]', el).forEach((b) => b.onclick = () => {
    st.mode = b.dataset.w;
    $$('[data-w]', el).forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('#sched', el).hidden = st.mode !== 'schedule';
    $('#go', el).innerHTML = st.mode === 'schedule' ? `${ic('clock')}Schedule` : `${ic('send')}Publish`;
    if (st.mode === 'schedule' && !$('#at', el).value) { const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); $('#at', el).value = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  });

  $('#go', el).onclick = async () => {
    const btn = $('#go', el), out = $('#result', el);
    if (st.files.some((f) => !f.url && !f.error)) return toast('Wait for the upload to finish.', false);
    const media = st.files.filter((f) => f.url).map((f) => ({ url: f.url, kind: f.kind }));
    const body = { type: st.type, media, caption: st.type === 'STORIES' ? '' : cap.value };
    if (st.mode === 'schedule') { const v = $('#at', el).value; if (!v) return toast('Choose the date and time.', false); body.scheduledAt = new Date(v).toISOString(); }
    btn.disabled = true;
    out.innerHTML = `<div class="alert info">${ic('clock')}<span>${st.mode === 'schedule' ? 'Saving schedule…' : 'Publishing on Instagram…'}</span></div>`;
    try {
      const j = await api('/api/publish', { method: 'POST', body });
      if (j.status === 'published') {
        out.innerHTML = `<div class="alert info" style="background:var(--green-bg);border-color:var(--green-line);color:var(--green)">${ic('check')}<span><b>Published on Instagram.</b> Media ID ${esc(j.mediaId)}. ${j.permalink ? `<a href="${esc(j.permalink)}" target="_blank" rel="noopener">Open on Instagram ↗</a>` : ''}</span></div>`;
        caption('STEP 3 · RESULT', PP, 'Done. The post is live on Instagram. Click "Open on Instagram" to see the same post on the account.');
        st.files = []; cap.value = ''; cap.oninput(); renderFiles();
      } else if (j.status === 'scheduled') {
        out.innerHTML = `<div class="alert info">${ic('clock')}<span><b>Scheduled</b> for ${esc(dateTime(j.scheduledAt))}. The panel publishes it automatically at that time.</span></div>`;
        st.files = []; cap.value = ''; cap.oninput(); renderFiles();
      } else if (j.status === 'failed') out.innerHTML = `<div class="err-box"><b>Publication failed.</b> ${esc(j.error)}</div>`;
      else out.innerHTML = `<div class="alert info">${ic('clock')}<span>Still processing on Meta. The status updates below automatically.</span></div>`;
    } catch (e) { out.innerHTML = errBox(e); }
    btn.disabled = false;
    loadJobs();
  };

  async function loadJobs() {
    const box = $('#jobs', el);
    try {
      const jobs = await api('/api/jobs');
      const chip = { published: 'green', scheduled: 'blue', processing: 'amber', queued: 'amber', failed: 'red' };
      box.innerHTML = `<div class="card-head"><div><h2>Publications <span class="chip grey" style="margin-left:6px">${jobs.length}</span></h2><p class="sub">Posts published or scheduled from this panel · status updates automatically</p></div></div>
        ${jobs.length ? jobs.map((j) => `<div class="job"><span class="th" style="${j.media[0]?.kind === 'image' ? `background-image:url('${esc(j.media[0].url)}')` : ''}">${j.media[0]?.kind === 'video' ? `<span style="display:grid;place-items:center;height:100%;color:#8A95A6">${ic('film')}</span>` : ''}</span>
          <div class="meta"><div class="row"><b>${esc(titleCase(j.type === 'IMAGE' ? 'Photo' : j.type === 'REELS' ? 'Reel' : j.type === 'STORIES' ? 'Story' : 'Carousel'))}</b><span class="chip ${chip[j.status]}"><i></i>${esc(titleCase(j.status))}</span>
            <small class="muted">${j.status === 'scheduled' ? 'Publishes ' + esc(dateTime(j.scheduledAt)) : j.publishedAt ? 'Published ' + esc(dateTime(j.publishedAt)) : 'Created ' + esc(dateTime(j.createdAt))}</small></div>
            <div class="cap">${esc(j.caption || (j.type === 'STORIES' ? 'Story' : '(No caption)'))}</div>
            ${j.error ? `<div class="err-box" style="margin-top:6px;padding:8px 10px">${esc(j.error)}</div>` : ''}
            ${j.steps?.length ? `<details><summary>API steps (${j.steps.length})</summary><ul>${j.steps.map((s) => `<li><span class="mono">${esc(dateTime(s.at))}</span> · ${esc(s.text)}</li>`).join('')}</ul></details>` : ''}</div>
          <div class="row-actions">${j.permalink ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(j.permalink)}">Open ${ic('ext')}</a>` : ''}${j.status === 'failed' ? `<button class="btn ghost sm" data-retry="${esc(j.id)}">${ic('refresh')}Retry</button>` : ''}${['scheduled', 'failed'].includes(j.status) ? `<button class="btn ghost sm" data-del="${esc(j.id)}" aria-label="Remove">${ic('trash')}${j.status === 'scheduled' ? 'Cancel' : ''}</button>` : ''}</div></div>`).join('')
          : `<div class="empty"><b>Nothing published yet</b>Posts you publish or schedule here appear in this list with their status.</div>`}`;
      $$('[data-del]', box).forEach((b) => b.onclick = async () => { if (!(await confirmBox({ title: 'Remove this publication?', body: 'Scheduled posts are cancelled and will not be published.', confirm: 'Remove', danger: true }))) return; await api(`/api/jobs/${b.dataset.del}`, { method: 'DELETE' }).catch((e) => toast(esc(e.message), false)); loadJobs(); });
      $$('[data-retry]', box).forEach((b) => b.onclick = async () => { b.disabled = true; await api(`/api/jobs/${b.dataset.retry}/retry`, { method: 'POST' }).catch((e) => toast(esc(e.message), false)); loadJobs(); });
    } catch (e) { box.innerHTML = errBox(e); }
  }
  renderType();
  loadJobs();
  every(() => { if ($('#jobs') && $('#jobs .chip.amber, #jobs .chip.blue')) loadJobs(); }, 8000);
}

// Converts any image to JPEG (Instagram only accepts JPEG) and pads it into the allowed aspect ratio.
async function toJpeg(file, story = false) {
  const img = await createImageBitmap(file);
  let w = img.width, h = img.height;
  const r = w / h;
  const [minR, maxR] = story ? [0.5, 0.5625 * 1.0001] : [0.8, 1.91];
  let cw = w, ch = h;
  if (!story) { if (r < minR) cw = Math.round(h * minR); if (r > maxR) ch = Math.round(w / maxR); }
  const scale = Math.min(1, 1440 / cw);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cw * scale); canvas.height = Math.round(ch * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, ((cw - w) / 2) * scale, ((ch - h) / 2) * scale, w * scale, h * scale);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
  return { blob, ratio: canvas.width / canvas.height };
}

// ---------------------------------------------------------------- comments (instagram_manage_comments)
async function viewComments() {
  const el = shell('comments', 'Comments');
  caption('STEP 4 · COMMENTS', PC, 'Comments on the selected post are listed from the API. The user replies from the panel and the reply appears on Instagram.');
  const want = new URLSearchParams(location.hash.split('?')[1] || '').get('media');
  el.innerHTML = head('Community', 'Comments', 'Read and answer comments on your posts', `${perm(PC)}<button class="btn ghost sm" id="refresh">${ic('refresh')}Refresh</button>`)
    + `<div class="split"><section class="card"><div class="card-head"><div><h2>Posts</h2>${tech('GET /{ig-user-id}/media')}</div></div><div class="mlist" id="ml">${skel(300)}</div></section><section class="card" id="cbox"><div class="empty"><b>Select a post</b>Choose a post on the left to load its comments.</div></section></div>`;
  $('#refresh', el).onclick = viewComments;
  let media;
  try { media = (await api('/api/media?limit=40')).data; } catch (e) { $('#ml', el).innerHTML = errBox(e); return; }
  if (!media.length) { $('#ml', el).innerHTML = '<div class="empty"><b>No posts</b></div>'; return; }
  let current = media.find((m) => m.id === want)?.id || [...media].sort((a, b) => (b.comments_count || 0) - (a.comments_count || 0))[0].id;
  $('#ml', el).innerHTML = media.map((m) => `<button class="mrow" data-m="${esc(m.id)}" aria-pressed="${m.id === current}"><span class="th" style="background-image:url('${esc(thumbOf(m))}')"></span><span style="min-width:0"><b>${esc(m.caption || '(No caption)')}</b><small>${esc(date(m.timestamp))} · ${num(m.comments_count)} comments</small></span></button>`).join('');
  $$('.mrow', el).forEach((b) => b.onclick = () => { current = b.dataset.m; $$('.mrow', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); load(); });

  async function load() {
    const box = $('#cbox', el);
    const m = media.find((x) => x.id === current);
    box.innerHTML = skel(300);
    try {
      const { data } = await api(`/api/media/${encodeURIComponent(current)}/comments`);
      const one = (c, isReply = false) => `<div class="cmt ${c.hidden ? 'hidden' : ''}" data-c="${esc(c.id)}"><span class="av">${initials(c.username || c.from?.username)}</span><div class="body">
        <div class="who"><b>@${esc(c.username || c.from?.username || 'user')}</b><time datetime="${esc(c.timestamp)}">${esc(ago(c.timestamp))}</time>${c.hidden ? ' <span class="chip grey"><i></i>Hidden</span>' : ''}${(c.username || c.from?.username) === S.me.user.username ? ' <span class="chip blue"><i></i>You</span>' : ''}</div>
        <div class="txt">${esc(c.text)}</div>
        <div class="acts">${!isReply ? `<button data-a="reply">${ic('reply')}Reply</button>` : ''}${S.review ? '' : `<button data-a="more" aria-label="More actions" aria-haspopup="menu">${ic('dots')}</button>`}${!S.review ? '' : `<button data-a="hide">${ic(c.hidden ? 'eye' : 'eyeoff')}${c.hidden ? 'Unhide' : 'Hide'}</button>${!isReply && (c.username || c.from?.username) !== S.me.user.username ? `<button data-a="private">${ic('send')}Private reply</button>` : ''}<button data-a="delete">${ic('trash')}Delete</button>`}</div>
        ${!isReply && c.replies?.data?.length ? `<div class="replies">${c.replies.data.map((r) => one(r, true)).join('')}</div>` : ''}</div></div>`;
      box.innerHTML = `<div class="card-head"><div class="row" style="flex-wrap:nowrap"><span class="mrow" style="padding:0;width:auto"><span class="th" style="background-image:url('${esc(thumbOf(m))}')"></span></span><div style="min-width:0"><h2>${num(data.length)} comment${data.length === 1 ? '' : 's'}</h2>${tech(`GET /${esc(current)}/comments · replies with POST /{comment-id}/replies`)}</div></div><a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(m.permalink)}">Open post ${ic('ext')}</a></div>
        ${data.length ? data.map((c) => one(c)).join('') : `<div class="empty"><b>No comments yet</b>Comments people leave on this post appear here.</div>`}`;
      const find = (id) => data.flatMap((c) => [c, ...(c.replies?.data || [])]).find((c) => c.id === id);
      const act = async (b, a) => {
        const node = b.closest('[data-c]'), c = find(node.dataset.c);
        if (a === 'more') {
          const mine = (c.username || c.from?.username) === S.me.user.username, isReply = !!node.parentElement.closest('[data-c]');
          return kebab(b, [
            !isReply && !mine && { label: 'Private reply', icon: 'send', run: () => act(b, 'private') },
            { label: c.hidden ? 'Unhide' : 'Hide', icon: c.hidden ? 'eye' : 'eyeoff', run: () => act(b, 'hide') },
            { label: 'Delete', icon: 'trash', danger: true, run: () => act(b, 'delete') },
          ]);
        }
        if (a === 'reply') {
          if ($('.reply-box', node)) return $('.reply-box input', node).focus();
          const rb = document.createElement('div');
          rb.className = 'reply-box';
          rb.innerHTML = `<input type="text" maxlength="2200" placeholder="Reply to @${esc(c.username)}…" aria-label="Reply"><button class="btn sm">${ic('send')}Reply</button>`;
          $('.acts', node).after(rb);
          const inp = $('input', rb);
          inp.value = `@${c.username} `; inp.focus();
          const send = async () => {
            if (!inp.value.trim()) return;
            $('button', rb).disabled = true;
            try {
              await api(`/api/comments/${encodeURIComponent(c.id)}/reply`, { method: 'POST', body: { message: inp.value } });
              toast('Reply posted on Instagram.');
              caption('STEP 4 · RESULT', PC, 'The reply was posted on Instagram. Open the post to see it under the original comment.');
              load();
            } catch (e) { toast(esc(e.message), false); $('button', rb).disabled = false; }
          };
          $('button', rb).onclick = send;
          inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
        }
        if (a === 'hide') {
          try { await api(`/api/comments/${encodeURIComponent(c.id)}/hide`, { method: 'POST', body: { hide: !c.hidden } }); toast(c.hidden ? 'Comment visible again.' : 'Comment hidden on Instagram.'); load(); } catch (e) { toast(esc(e.message), false); }
        }
        if (a === 'delete') {
          if (!(await confirmBox({ title: 'Delete this comment?', body: `The comment by <b>@${esc(c.username)}</b> will be deleted from Instagram. This cannot be undone.`, confirm: 'Delete comment', danger: true }))) return;
          try { await api(`/api/comments/${encodeURIComponent(c.id)}`, { method: 'DELETE' }); toast('Comment deleted.'); load(); } catch (e) { toast(esc(e.message), false); }
        }
        if (a === 'private') {
          const text = await confirmBox({ title: `Private reply to @${esc(c.username)}`, body: `Sends a Direct message to the person who wrote “${esc(String(c.text).slice(0, 80))}”. Instagram allows one private reply per comment, within 7 days.`, confirm: 'Send in Direct', textarea: { label: 'Message', placeholder: 'Hi! Thanks for your comment…' } });
          if (!text) return;
          try { await api(`/api/comments/${encodeURIComponent(c.id)}/private-reply`, { method: 'POST', body: { message: text } }); toast('Private reply sent in Direct.'); caption('COMMENT → DIRECT', PM, 'A private reply linked to the comment was sent. It appears in the Direct inbox of the person who commented.'); } catch (e) { toast(esc(e.message), false); }
        }
      };
      $$('[data-a]', box).forEach((b) => b.onclick = () => act(b, b.dataset.a));
    } catch (e) { box.innerHTML = errBox(e); }
  }
  load();
}

// ---------------------------------------------------------------- Direct helpers
const personAvatar = (p, size) => `<span class="avatar" style="width:${size}px;height:${size}px;flex-shrink:0">${p.picture ? `<img src="${esc(p.picture)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode('${esc(initials(p.username || p.name || '?'))}'))">` : initials(p.username || p.name || p.userId)}</span>`;
const timeOnly = (d) => new Date(d).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
function groupByDay(msgs) {
  const out = [];
  for (const m of msgs) {
    const day = new Date(m.at).toLocaleDateString(loc(), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    if (!out.length || out[out.length - 1][0] !== day) out.push([day, []]);
    out[out.length - 1][1].push(m);
  }
  return out;
}
function bubble(m) {
  const meta = `<small>${esc(timeOnly(m.at))}${m.via === 'private_reply' ? ' · private reply to comment' : m.via === 'auto_reply' ? ' · automation' : ''}</small>`;
  const story = m.story ? `<span class="b-tag">${ic('circle')}${m.story === 'mention' ? 'Mentioned you in a story' : 'Replied to your story'}${m.storyUrl ? ` · <a href="${esc(m.storyUrl)}" target="_blank" rel="noopener">view</a>` : ''}</span>` : '';
  let body = '';
  if (m.kind === 'image' && m.url) body = `<a href="${esc(m.url)}" target="_blank" rel="noopener"><img class="b-media" src="${esc(m.url)}" alt="Photo" loading="lazy" referrerpolicy="no-referrer"></a>`;
  else if (m.kind === 'video' && m.url) body = `<video class="b-media" src="${esc(m.url)}" ${m.preview ? `poster="${esc(m.preview)}"` : ''} controls preload="none"></video>`;
  else if (m.kind === 'share') body = `<a class="b-link" href="${esc(m.url || '#')}" target="_blank" rel="noopener">${ic('share')}${esc(m.name || 'Shared post')}</a>`;
  else if (m.kind === 'file') body = `<a class="b-link" href="${esc(m.url || '#')}" target="_blank" rel="noopener">${ic('link')}${esc(m.name || 'Attachment')}</a>`;
  else if (m.kind === 'unsupported') return `<div class="bubble unsup ${m.from === 'me' ? 'me' : ''}">${ic('info')}<span>Reel, post, audio or sticker — not shown by the API · <a href="https://www.instagram.com/direct/inbox/" target="_blank" rel="noopener">open on Instagram</a></span>${meta}</div>`;
  return `<div class="bubble ${m.from === 'me' ? 'me' : ''} ${body && !m.text ? 'media' : ''}">${story}${body}${m.text ? `<span class="b-text">${esc(m.text)}</span>` : ''}${meta}</div>`;
}

// ---------------------------------------------------------------- Direct inbox (instagram_manage_messages)
// In large screens Direct lives inside the profile; phones keep it on the whole screen
const wideInbox = () => !S.review && matchMedia('(min-width:901px)').matches;
async function viewInbox() {
  if (wideInbox()) { history.replaceState(null, '', '#/overview?tab=direct'); return viewOverview(); }
  const el = shell('inbox', 'Direct');
  caption('STEP 5 · DIRECT', PM, 'Messages sent to the professional account arrive in the panel (webhook + Conversations API). The user answers from the panel.');
  el.classList.add('full'); // Direct uses the whole content area, like Instagram's inbox
  return drawInbox(el);
}
async function drawInbox(el, cls = '') {
  el.innerHTML = `<div class="inbox full ${cls}"><aside class="convs-col"><div class="convs-h"><b>@${esc(S.me.user.username)}</b><span class="spacer"></span><button class="btn ghost sm" id="refresh" aria-label="Refresh conversations" title="Refresh">${ic('refresh')}</button></div><div id="note"></div><div class="convs" id="convs">${skel(400)}</div></aside>
    <div class="thread" id="thread"><div class="thread-empty">${ic('send')}<b>Your messages</b><span>Select a conversation to read and reply.</span></div></div></div>`;
  $('#refresh', el).onclick = () => loadConvs(true);
  let convs = [], current = null;

  async function loadConvs(reloadThread = false) {
    try {
      const r = await api('/api/conversations');
      convs = r.data;
      $('#note', el).innerHTML = r.remoteError ? `<div class="alert warn">${ic('info')}<span>Conversation list from the API is not available (${esc(r.remoteError.message)}). Showing messages received by webhook.</span></div>` : '';
      $('#convs', el).innerHTML = convs.length ? convs.map((c) => `<button class="conv" data-u="${esc(c.userId)}" aria-pressed="${c.userId === current?.userId}">${personAvatar(c, 40)}<span class="meta"><b>${c.username ? '@' + esc(c.username) : esc(c.name || 'Instagram user ' + String(c.userId).slice(-6))}</b><small>${c.last ? (c.last.fromMe ? 'You: ' : '') + esc(c.last.text || '') : ''}</small></span><time>${esc(ago(c.updatedAt))}</time></button>`).join('')
        : `<div class="empty"><b>No conversations yet</b>When someone sends a Direct message to @${esc(S.me.user.username)}, it appears here.</div>`;
      $$('.conv', el).forEach((b) => b.onclick = () => { current = convs.find((c) => c.userId === b.dataset.u); $$('.conv', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('.inbox', el).classList.add('has-thread'); loadThread(); });
      if (reloadThread && current) loadThread();
    } catch (e) { $('#convs', el).innerHTML = errBox(e); }
  }

  async function loadThread(silent = false) {
    if (!current) return;
    const box = $('#thread', el);
    if (!silent) box.innerHTML = skel(400);
    try {
      const r = await api(`/api/conversations/${encodeURIComponent(current.userId)}/messages${current.id ? '?conversationId=' + encodeURIComponent(current.id) : ''}`);
      const keep = $('#reply', box)?.value || '';
      box.innerHTML = `<div class="th-head"><button type="button" class="btn ghost sm th-back" id="th-back" aria-label="Back to conversations">${ic('arrow')}</button>${personAvatar({ ...current, ...(r.profile || {}), username: current.username || r.profile?.username }, 36)}<div style="flex:1;min-width:0"><b>${current.username ? '@' + esc(current.username) : 'Instagram user'}</b><div class="muted" style="font-size:11.5px">${esc(r.profile?.name || '')}${r.profile?.name ? ' · ' : ''}<a href="https://ig.me/m/${esc(current.username || '')}" target="_blank" rel="noopener" ${current.username ? '' : 'hidden'}>Open on Instagram ↗</a></div></div>
          ${r.windowOpen ? `<span class="chip green"><i></i>Reply window open</span>` : `<span class="chip amber" title="Instagram only allows replies within 24 hours of the person's last message"><i></i>24h window closed</span>`}</div>
        <div class="msgs" id="msgs">${r.data.length ? groupByDay(r.data).map(([day, list]) => `<div class="day-sep"><span>${esc(day)}</span></div>` + list.map(bubble).join('')).join('') : '<div class="empty" style="margin:auto"><b>No messages</b></div>'}
          ${r.remoteError ? `<div class="alert warn" style="margin-top:8px">${ic('info')}<span>${esc(r.remoteError)}</span></div>` : ''}</div>
        <div class="composer"><label for="reply" class="sr">Message</label><textarea id="reply" maxlength="1000" placeholder="${r.windowOpen ? 'Write a reply…' : 'The 24-hour reply window is closed. You can reply when the person writes again.'}" ${r.windowOpen ? '' : 'disabled'}></textarea><button class="btn" id="send" ${r.windowOpen ? '' : 'disabled'}>${ic('send')}Send</button></div>`;
      $('#th-back', box).onclick = () => { $('.inbox', el).classList.remove('has-thread'); current = null; $$('.conv', el).forEach((x) => x.setAttribute('aria-pressed', false)); };
      const ms = $('#msgs', box); ms.scrollTop = ms.scrollHeight;
      const ta = $('#reply', box); ta.value = keep;
      const send = async () => {
        const text = ta.value.trim(); if (!text) return;
        $('#send', box).disabled = true;
        try {
          await api('/api/messages', { method: 'POST', body: { recipientId: current.userId, text } });
          ta.value = '';
          toast('Message sent in Direct.');
          caption('STEP 5 · RESULT', PM, 'The reply was sent through the Instagram API and appears in the Direct inbox of the other account.');
          loadThread(true); loadConvs();
        } catch (e) { toast(esc(e.message), false); $('#send', box).disabled = false; }
      };
      $('#send', box).onclick = send;
      ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
      if (!silent && !matchMedia('(max-width:1024px),(max-width:1400px) and (hover:none) and (pointer:coarse)').matches) ta.focus(); // on phones and tablets this would open the keyboard over the conversation
    } catch (e) { box.innerHTML = errBox(e); }
  }
  await loadConvs();
  every(() => { if (!document.hidden && $('#convs')) { loadConvs(); if (current && !$('#reply')?.value) loadThread(true); } }, 15000);
}

// ---------------------------------------------------------------- automations (comments + messages)
// ---------------------------------------------------------------- automations
// Home: one card per automation type. Comments is the first one (per post, keyword → reply + Direct).
const AUTO_TYPES = [
  { id: 'comments', icon: 'chat', title: 'Comments', desc: 'Someone comments a word on your post: reply in the comments and send a message in Direct.' },
  { id: 'direct', icon: 'send', title: 'Direct messages', desc: 'Someone sends a word in Direct: answer automatically.', soon: true },
  { id: 'story', icon: 'image', title: 'Story replies', desc: 'Someone replies to your story: send an automatic message.', soon: true },
];
async function viewAutomations() {
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  const type = qs.get('type');
  const el = shell('automations', type === 'comments' && S.review ? 'Comments' : 'Automations');
  if (!can('automations')) return lockedView(el, 'Automations start on the Growth plan', 'Answer comments automatically and send the person a message in Direct. Upgrade to Growth to use automations.', 'growth');
  if (type === 'comments' || !S.review) return commentAutomations(el, qs); // one type today, so no extra screen to choose it
  caption('AUTOMATIONS', `${PC} · ${PM}`, 'Automations answer people who interacted first: a comment on a post gets a public reply and/or a private reply in Direct.');
  el.innerHTML = head('Automatic', 'Automations', 'Answer people automatically, even when you are offline')
    + `<div class="auto-types" id="at">${AUTO_TYPES.map(() => skel(180)).join('')}</div>`;
  let rules = [];
  try { rules = (await api('/api/rules')).rules.filter((r) => r.trigger === 'comment'); } catch (e) { $('#at', el).innerHTML = errBox(e); return; }
  const on = rules.filter((r) => r.active).length;
  $('#at', el).innerHTML = AUTO_TYPES.map((t) => `<${t.soon ? 'div' : `a href="#/automations?type=${t.id}"`} class="auto-type ${t.soon ? 'soon' : ''}">
      <span class="at-ic">${ic(t.icon)}</span><b>${t.title}</b><small>${t.desc}</small>
      <span class="at-foot">${t.soon ? '<span class="chip grey"><i></i>Coming soon</span>' : `<span><b>${num(rules.length)}</b> automation${rules.length === 1 ? '' : 's'} · <b>${num(on)}</b> active</span><span class="at-go">${ic('arrow')}</span>`}</span></${t.soon ? 'div' : 'a'}>`).join('');
}

const auCover = (r, media) => {
  const first = r.mediaIds?.length ? media.get(r.mediaIds[0]) || r.posts?.find((p) => p.id === r.mediaIds[0]) : null;
  const src = first ? (first.thumb || thumbOf(first)) : '';
  return `<span class="au-cover ${r.mediaIds?.length ? '' : 'all'}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : ic(r.mediaIds?.length ? 'image' : 'grid')}${r.mediaIds?.length > 1 ? `<i>+${r.mediaIds.length - 1}</i>` : ''}</span>`;
};
const auWords = (r) => (r.anyComment && !r.keywords.length ? '<span class="kw any">Any comment</span>' : r.keywords.slice(0, 3).map((k) => `<span class="kw">${esc(k)}</span>`).join('') + (r.keywords.length > 3 ? `<span class="kw more">+${r.keywords.length - 3}</span>` : ''));
const auDoes = (r) => [r.publicReplies?.length || r.publicReply ? `<span class="au-do">${ic('reply')}Reply</span>` : '', r.privateReply ? `<span class="au-do dm">${ic('send')}Direct</span>` : ''].join('');
// Preview: the post, the comment, the reply under it and the message in Direct
function auPreview(w, thumb) {
  const kw = w.anyComment && !w.keywords.length ? 'Love it! 😍' : w.keywords[0] || 'I want';
  const fillU = (t) => esc(t).replace(/\{username\}/g, '<i class="var">maria.silva</i>').replace(/\{comment\}/g, esc(kw));
  const reply = (w.replyOn ? w.replies.find((x) => x.trim()) : '') || '';
  return `<div class="device au-dev"><div class="device-top"><span class="notch"></span></div>
    <div class="device-h">${avatar(S.me.user, 26)}<div><b>${esc(S.me.user.username)}</b><small>Post</small></div></div>
    <div class="device-c">
      <div class="au-post">${thumb ? `<img src="${esc(thumb)}" alt="">` : `<span>${ic(w.allPosts ? 'grid' : 'image')}${w.allPosts ? 'Any of your posts' : 'Your post'}</span>`}</div>
      <div class="au-cm"><span class="avatar" style="width:24px;height:24px;font-size:9px">MS</span><div><b>maria.silva</b> ${esc(kw)}<small>now · Reply</small></div></div>
      ${reply ? `<div class="au-cm rep">${avatar(S.me.user, 22)}<div><b>${esc(S.me.user.username)}</b> ${fillU(reply)}<small>now · Author</small></div></div>` : ''}
      ${w.dmOn && w.dm.trim() ? `<div class="au-dm-h">${ic('send')}Direct · maria.silva</div><div class="pb">${fillU(w.dm)}</div>` : ''}
      ${!reply && !(w.dmOn && w.dm.trim()) ? `<div class="device-empty" style="margin-top:14px">${ic('bolt')}<span>The automatic answers appear here</span></div>` : ''}
    </div></div>`;
}

async function commentAutomations(el, qs) {
  caption('AUTOMATIONS · COMMENTS', `${PC} · ${PM}`, 'When someone comments one of the words on the chosen posts, the app replies publicly to the comment (instagram_manage_comments) and/or sends a private reply in Direct (instagram_manage_messages).');
  const add = `<button class="btn sm" id="new">${ic('plus')}New automation</button>`;
  el.innerHTML = (S.review ? head('Automations', 'Comments', 'When someone comments a word on your post, reply and send a Direct message automatically', `<a class="btn ghost sm" href="#/automations">${ic('reply')}All automations</a>${add}`)
    : head('Automatic', 'Automations', 'Answer whoever comments on your posts', add))
    + `
      <section class="card flush" id="alist">${skel(220)}</section>`;
  $('#new', el).onclick = () => editRule();
  let media = null, mediaAfter = null;
  const mediaMap = new Map();
  const loadMedia = async (more = false) => {
    if (media && !more) return media;
    const r = await api(`/api/media?limit=50${more && mediaAfter ? '&after=' + encodeURIComponent(mediaAfter) : ''}`).catch(() => ({ data: [], after: null }));
    media = [...(more ? media || [] : []), ...r.data]; mediaAfter = r.after;
    r.data.forEach((m) => mediaMap.set(m.id, m));
    return media;
  };
  let rules = [];

  async function load() {
    try { [{ rules }] = await Promise.all([api('/api/rules'), loadMedia()]); } catch (e) { $('#alist', el).innerHTML = errBox(e); return; }
    rules = rules.filter((r) => r.trigger === 'comment');
    if (!rules.length) {
      $('#alist', el).innerHTML = `<div class="empty au-empty"><span class="up-ic" style="background:var(--blue-soft);color:var(--blue)">${ic('bolt')}</span><b>No comment automations yet</b>Example: someone comments “I want” on your post → you reply “Sent you a DM!” and the price list arrives in Direct.<div style="margin-top:16px"><button class="btn" id="new2">${ic('plus')}Create automation</button></div></div>`;
      $('#new2', el).onclick = () => editRule();
      return;
    }
    const words = (r) => (r.anyComment && !r.keywords.length ? 'Any comment' : `<span data-no-tr>${esc(r.keywords.join(', '))}</span>`);
    $('#alist', el).innerHTML = simpleList(['Automation', 'People', 'Active'], rules.map((r) => ({
      id: r.id, name: r.name, media: auCover(r, mediaMap), sub: words(r), info: people(r.stats.people),
      on: !!r.active, toggle: true,
    })));
    const find = (id) => rules.find((r) => r.id === id);
    $$('[data-open]', el).forEach((tr) => {
      tr.onclick = (e) => { if (!e.target.closest('button')) report(tr.dataset.open); };
      tr.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('button')) report(tr.dataset.open); };
    });
    $$('[data-toggle]', el).forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const r = find(b.dataset.toggle);
      try { await api(`/api/rules/${r.id}`, { method: 'PUT', body: { active: !r.active } }); toast(r.active ? 'Automation turned off.' : 'Automation on — it answers new comments now.'); } catch (er) { toast(esc(er.message), false); }
      load();
    });
    $$('[data-menu]', el).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const r = find(b.dataset.menu);
      kebab(b, [
        { label: 'View report', icon: 'chart', run: () => report(r.id) },
        { label: 'Edit', icon: 'pencil', run: () => editRule(r) },
        { label: 'Duplicate', icon: 'layers', run: () => editRule({ ...r, id: null, name: r.name + ' (copy)' }) },
        { label: 'Delete', icon: 'trash', danger: true, run: () => remove(r) },
      ]);
    });
  }
  async function remove(r) {
    if (!(await confirmBox({ title: 'Delete automation?', body: `<b>${esc(r.name)}</b> stops answering comments immediately.`, confirm: 'Delete', danger: true }))) return;
    try { await api(`/api/rules/${r.id}`, { method: 'DELETE' }); toast('Automation deleted.'); } catch (e) { toast(esc(e.message), false); }
    load();
  }

  async function report(id) {
    const d = dialog(`<div class="row" style="margin-bottom:6px"><h3 style="margin:0;flex:1" id="rp-t">Automation</h3><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div><div id="rp">${skel(260)}</div>`, 'big-modal wide');
    try {
      const r = await api(`/api/rules/${id}`);
      const st = r.stats;
      const posts = (r.mediaIds || []).map((x) => mediaMap.get(x) || r.posts?.find((p) => p.id === x)).filter(Boolean);
      const thumb = posts[0] ? posts[0].thumb || thumbOf(posts[0]) : '';
      $('#rp-t', d.el).textContent = r.name;
      $('#rp', d.el).innerHTML = `<p class="sub" style="margin:0 0 16px"><span class="chip ${r.active ? 'green' : 'grey'}"><i></i>${r.active ? 'On' : 'Off'}</span> · ${r.mediaIds?.length ? `${r.mediaIds.length} post${r.mediaIds.length === 1 ? '' : 's'}` : 'All posts'} · <span class="kws inline">${auWords(r)}</span></p>
        <div class="rp-grid">
          ${auPreview({ keywords: r.keywords, anyComment: r.anyComment, replyOn: true, replies: r.publicReplies?.length ? r.publicReplies : [r.publicReply || ''], dmOn: true, dm: r.privateReply || '', allPosts: !r.mediaIds?.length }, thumb)}
          <div>
            <div class="camp-stats"><div><b>${num(st.people)}</b><small>People</small></div><div><b>${num(st.replied)}</b><small>Replies</small></div><div><b>${num(st.dm)}</b><small>In Direct</small></div><div><b>${num(st.failed)}</b><small>Failed</small></div></div>
            ${posts.length > 1 ? `<h4 class="rp-h">Posts</h4><div class="au-posts">${posts.map((p) => `<span>${(p.thumb || thumbOf(p)) ? `<img src="${esc(p.thumb || thumbOf(p))}" alt="" onerror="this.remove()">` : ''}</span>`).join('')}</div>` : ''}
            <h4 class="rp-h">Latest comments answered</h4>
            ${r.log.length ? `<ul class="plain au-log">${r.log.map((l) => `<li><div><b>@${esc(l.username || '?')}</b> <span class="muted">“${esc(l.comment || '')}”</span><small>${esc(dateTime(l.at))}</small></div><div>${l.actions.map((a) => `<span class="chip ${a.ok ? 'green' : 'red'}" title="${esc(a.error || '')}"><i></i>${a.dm ? 'Direct' : 'Reply'}${a.ok ? '' : ' failed'}</span>`).join('')}</div></li>`).join('')}</ul>` : `<p class="sub">No comments answered yet. When someone comments ${r.keywords.length ? `“${esc(r.keywords[0])}”` : 'on the post'}, it shows up here.</p>`}
          </div>
        </div>`;
    } catch (e) { $('#rp', d.el).innerHTML = errBox(e); }
  }

  // New / edit — one question per step: 1 post · 2 word · 3 reply in the comment · 4 message in Direct
  async function editRule(r = null) {
    const pt = getLang() === 'pt'; // default reply is real content sent to people, so it follows the panel language
    const w = {
      name: r?.name || '',
      allPosts: r ? !r.mediaIds?.length && !r.mediaId : false,
      mediaIds: new Set(r?.mediaIds?.length ? r.mediaIds : r?.mediaId ? [r.mediaId] : qs.get('post') ? [qs.get('post')] : []),
      keywords: [...(r?.keywords || [])], anyComment: !!r?.anyComment,
      replyOn: r ? !!(r.publicReplies?.length || r.publicReply) : true,
      replies: r?.publicReplies?.length ? [...r.publicReplies] : [r ? r.publicReply || '' : pt ? '@{username} te mandei uma mensagem no Direct! 📩' : '@{username} I sent you a message in Direct! 📩'],
      dm: r?.privateReply || '',
      once: r ? r.oncePerPerson !== false : true, active: r ? r.active !== false : true,
    };
    const STEPS = [
      ['Post', 'Which post?', 'Where people are going to comment.'],
      ['Word', 'Which word will people comment?', 'When someone comments this word, the automation answers.'],
      ['Comment', 'What do you reply in the comment?', 'Everyone can see this reply.'],
      ['Direct', 'What do you send in Direct?', 'Only the person who commented gets this message.'],
    ];
    let step = 1, reached = r?.id ? STEPS.length : 1, more = false;
    const d = dialog(`<div class="wz"><div class="wz-main">
        <div class="au-bar"><ol class="au-steps" id="au-steps"></ol><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div>
        <div class="au-q"><span class="eyebrow" id="au-n"></span><h3 id="au-t"></h3><p id="au-s"></p></div>
        <div class="wz-body" id="au"></div><div class="wz-foot" id="au-act"></div>
      </div><aside class="wz-side" id="au-side"></aside></div>`, 'wz-modal simple');
    const box = $('#au', d.el), act = $('#au-act', d.el);
    const thumbSel = () => { const id = [...w.mediaIds][0]; const m = id && (mediaMap.get(id) || r?.posts?.find((p) => p.id === id)); return m ? m.thumb || thumbOf(m) : ''; };
    // The phone only shows what was already decided, so it grows with each step
    const side = () => { $('#au-side', d.el).innerHTML = auPreview({ ...w, replyOn: w.replyOn && step >= 3, dmOn: step >= 4 }, w.allPosts ? '' : thumbSel()); const c = $('#au-side .device-c', d.el); if (c) c.scrollTop = c.scrollHeight; };
    const valid = (n) => (n === 1 ? w.allPosts || w.mediaIds.size > 0 : n === 2 ? w.anyComment || w.keywords.length > 0 : true);
    const go = (n) => { step = n; reached = Math.max(reached, n); paint(); };
    const bar = () => {
      $('#au-steps', d.el).innerHTML = STEPS.map(([l], i) => { const n = i + 1, done = n !== step && n <= reached; return `<li class="${n === step ? 'on' : done ? 'done' : ''}"><button type="button" data-step="${n}" ${n === step ? 'aria-current="step"' : ''} ${n <= reached ? '' : 'disabled'}><i>${done ? ic('check') : n}</i><span>${l}</span></button></li>`; }).join('');
      $$('[data-step]', d.el).forEach((b) => b.onclick = () => { leave(); const n = +b.dataset.step; const bad = [1, 2].find((x) => x < n && !valid(x)); go(bad || n); });
    };
    let leave = () => {}; // saves what is typed in the current step before moving
    const foot = ({ next, ok, skip = null, label = `Next ${ic('arrow')}`, cls = '' }) => {
      act.innerHTML = `${step > 1 ? `<button class="btn ghost" id="au-back">Back</button>` : ''}<span class="spacer"></span>${skip ? '<button class="link au-skip" type="button" id="au-skip">Skip</button>' : ''}<button class="btn big ${cls}" id="au-next" ${ok ? '' : 'disabled'}>${label}</button>`;
      const back = $('#au-back', act); if (back) back.onclick = () => { leave(); go(step - 1); };
      if (skip) $('#au-skip', act).onclick = skip;
      $('#au-next', act).onclick = next;
    };
    const setOk = (v) => { const b = $('#au-next', act); if (b) b.disabled = !v; };
    const nameBtn = (id) => `<button type="button" class="chip au-ins" data-ins="${id}">${ic('user')}Add the person's name</button>`;
    const bindInsert = () => $$('[data-ins]', box).forEach((b) => b.onclick = () => { const t = $('#' + b.dataset.ins, box); const at = t.selectionStart ?? t.value.length; t.setRangeText('{username}', at, t.selectionEnd ?? at, 'end'); t.dispatchEvent(new Event('input')); t.focus(); });

    async function paint() {
      const [, title, sub] = STEPS[step - 1];
      leave = () => {};
      $('#au-n', d.el).textContent = `Step ${step} of ${STEPS.length}`;
      $('#au-t', d.el).textContent = title;
      $('#au-s', d.el).textContent = sub;
      bar();
      if (step === 1) paintPosts();
      if (step === 2) paintWords();
      if (step === 3) paintReply();
      if (step === 4) paintDirect();
      side();
    }

    async function paintPosts() {
      box.innerHTML = `<button type="button" class="post-all ${w.allPosts ? 'on' : ''}" id="au-all" aria-pressed="${w.allPosts}"><span class="ac-ic">${ic('grid')}</span><span><b>Any post</b><small>Including the ones you publish later</small></span><i class="ac-check">${ic('check')}</i></button>
        <div class="pick-posts au-pp" id="au-pp">${skel(160)}</div>`;
      const mark = () => { // updates the selection without redrawing the photos
        $('#au-all', box)?.classList.toggle('on', w.allPosts); $('#au-all', box)?.setAttribute('aria-pressed', w.allPosts);
        $$('[data-m]', box).forEach((b) => { const on = w.mediaIds.has(b.dataset.m); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        setOk(valid(1)); side();
      };
      $('#au-all', box).onclick = () => { w.allPosts = !w.allPosts; if (w.allPosts) w.mediaIds.clear(); mark(); };
      foot({ ok: valid(1), next: () => go(2) });
      const list = await loadMedia();
      const grid = $('#au-pp', box); if (!grid) return; // the user already moved on
      grid.innerHTML = list.length ? list.map((m) => `<button type="button" class="pp" data-m="${esc(m.id)}" aria-label="${esc(String(m.caption || 'Post').slice(0, 120))}" title="${esc(String(m.caption || '').slice(0, 120))}">${thumbOf(m) ? `<img src="${esc(thumbOf(m))}" alt="" loading="lazy">` : `<span class="pp-x">${ic('image')}</span>`}${m.media_type === 'VIDEO' ? `<span class="pp-t">${ic('play')}</span>` : ''}<i class="pp-check">${ic('check')}</i></button>`).join('') + (mediaAfter ? '<button type="button" class="pp more" id="au-more">Load more</button>' : '') : '<p class="sub">No posts on this account yet.</p>';
      $$('[data-m]', grid).forEach((b) => b.onclick = () => { const id = b.dataset.m; w.allPosts = false; w.mediaIds.has(id) ? w.mediaIds.delete(id) : w.mediaIds.add(id); mark(); });
      const moreBtn = $('#au-more', grid); if (moreBtn) moreBtn.onclick = async () => { moreBtn.disabled = true; await loadMedia(true); if (step === 1) paintPosts(); };
      mark();
    }

    function paintWords() {
      box.innerHTML = `${w.anyComment ? '' : `<div class="kw-box" id="au-kb">${w.keywords.map((k, i) => `<span class="kw"><span data-no-tr>${esc(k)}</span><button type="button" data-rm="${i}" aria-label="Remove ${esc(k)}">${ic('x')}</button></span>`).join('')}<input id="au-kw" aria-label="Word" placeholder="${w.keywords.length ? 'Add another word…' : 'Type a word'}" maxlength="60"></div>
        <div class="kw-sug">${['I want', 'Price', 'Link', 'Info'].map((k) => `<button type="button" class="chip" data-sug>${k}</button>`).join('')}</div>`}
        <label class="check-line"><input type="checkbox" id="au-any" ${w.anyComment ? 'checked' : ''}><span><b>Answer any comment</b><small>No word needed</small></span></label>`;
      const inp = $('#au-kw', box);
      const add = (v) => { v = String(v || '').trim().replace(/,+$/, ''); if (v && !w.keywords.some((k) => k.toLowerCase() === v.toLowerCase()) && w.keywords.length < 20) w.keywords.push(v); };
      leave = () => { if (inp) { add(inp.value); inp.value = ''; } }; // a typed word counts even without Enter
      const next = () => { leave(); go(3); };
      const redo = () => { leave(); paintWords(); side(); };
      if (inp) {
        inp.oninput = () => { setOk(valid(2) || !!inp.value.trim()); if (!w.keywords.length) { w.keywords = [inp.value.trim()].filter(Boolean); side(); w.keywords = []; } }; // live preview of the word being typed
        inp.onkeydown = (e) => {
          if (e.isComposing) return;
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (inp.value.trim()) redo(); else if (e.key === 'Enter' && valid(2)) next(); }
          else if (e.key === 'Backspace' && !inp.value && w.keywords.length) { w.keywords.pop(); redo(); }
        };
        setTimeout(() => inp.focus(), 30);
      }
      $$('[data-rm]', box).forEach((b) => b.onclick = () => { w.keywords.splice(+b.dataset.rm, 1); redo(); });
      $$('[data-sug]', box).forEach((b) => b.onclick = () => { add(b.textContent); redo(); });
      $('#au-any', box).onchange = (e) => { leave(); w.anyComment = e.target.checked; paintWords(); side(); };
      foot({ ok: valid(2), next });
    }

    function paintReply() {
      const has = () => w.replies.some((x) => x.trim());
      box.innerHTML = `<div class="au-write">${w.replies.map((t, i) => `<div class="au-var"><textarea id="au-rep${i}" data-rep="${i}" rows="3" maxlength="2200" aria-label="Reply" placeholder="Write the reply…">${esc(t)}</textarea>${w.replies.length > 1 ? `<button type="button" class="btn ghost sm" data-delrep="${i}" aria-label="Remove this version">${ic('trash')}</button>` : ''}</div>`).join('')}
        <div class="au-tools">${w.replies.length === 1 ? nameBtn('au-rep0') : ''}${w.replies.length < 3 ? `<button type="button" class="chip au-ins" id="au-addrep">${ic('plus')}Add another version</button>` : ''}</div>
        ${w.replies.length > 1 ? '<small class="sub">One of them is picked at random for each person.</small>' : ''}</div>`;
      $$('[data-rep]', box).forEach((t) => t.oninput = () => { w.replies[+t.dataset.rep] = t.value; w.replyOn = has(); setOk(has()); side(); });
      $$('[data-delrep]', box).forEach((b) => b.onclick = () => { w.replies.splice(+b.dataset.delrep, 1); w.replyOn = has(); paintReply(); side(); });
      const addRep = $('#au-addrep', box); if (addRep) addRep.onclick = () => { w.replies.push(''); paintReply(); $$('[data-rep]', box).pop()?.focus(); };
      bindInsert();
      foot({ ok: has(), next: () => { w.replyOn = true; go(4); }, skip: () => { w.replyOn = false; go(4); } });
    }

    function paintDirect() {
      const ok = () => !!w.dm.trim() || w.replyOn;
      box.innerHTML = `<div class="au-write"><textarea id="au-dm" rows="5" maxlength="1000" aria-label="Message" placeholder="Hi {username}! Here is the link you asked for: …">${esc(w.dm)}</textarea>
          <div class="au-tools">${nameBtn('au-dm')}</div></div>
        <details class="au-more" ${more ? 'open' : ''}><summary>More options</summary>
          <label class="check-line"><input type="checkbox" id="au-once" ${w.once ? 'checked' : ''}><span><b>Only once per person</b><small>If they comment again, they are not answered twice</small></span></label>
          <label class="field"><span>Name of the automation</span><input type="text" id="au-name" maxlength="80" value="${esc(w.name)}" placeholder="Optional"></label></details>`;
      const dm = $('#au-dm', box);
      dm.oninput = () => { w.dm = dm.value; setOk(ok()); side(); };
      $('.au-more', box).ontoggle = (e) => { more = e.target.open; };
      $('#au-once', box).onchange = (e) => { w.once = e.target.checked; };
      $('#au-name', box).oninput = (e) => { w.name = e.target.value; };
      bindInsert();
      foot({ ok: ok(), next: save, cls: 'send', label: r?.id ? `${ic('check')}Save changes` : `${ic('bolt')}Turn on automation` });
      setTimeout(() => dm.focus(), 30);
    }

    async function save() {
      const replies = w.replyOn ? w.replies.map((x) => x.trim()).filter(Boolean) : [];
      const dmText = w.dm.trim();
      if (!replies.length && !dmText) return toast('Write the reply in the comments, the Direct message, or both.', false);
      const ids = w.allPosts ? [] : [...w.mediaIds];
      const posts = ids.map((x) => mediaMap.get(x) || r?.posts?.find((p) => p.id === x)).filter(Boolean).map((m) => ({ id: m.id, thumb: m.thumb || thumbOf(m) || null, caption: String(m.caption || '').slice(0, 120), permalink: m.permalink || null, type: m.media_type || m.type || '' }));
      const first = posts[0];
      const word = w.anyComment ? '' : w.keywords[0];
      const name = w.name.trim() || (word ? `“${word}”${first?.caption ? ' · ' + first.caption.slice(0, 30) : w.allPosts ? (pt ? ' · todos os posts' : ' · all posts') : ''}` : first?.caption?.slice(0, 40) || (pt ? 'Automação de comentários' : 'Comment automation'));
      const body = { name, trigger: 'comment', match: 'contains', keywords: w.anyComment ? [] : w.keywords, anyComment: w.anyComment, mediaIds: ids, posts, publicReplies: replies, privateReply: dmText, oncePerPerson: w.once, active: w.active };
      const btn = $('#au-next', act); btn.disabled = true; btn.innerHTML = `<span class="spin light"></span>Saving…`;
      try {
        await api(r?.id ? `/api/rules/${r.id}` : '/api/rules', { method: r?.id ? 'PUT' : 'POST', body });
        d.close(); toast(r?.id ? 'Automation saved.' : 'Automation on — it answers new comments now.');
        load();
      } catch (err) { toast(esc(err.message), false); if (step === 4) paintDirect(); }
    }
    paint();
  }
  load();
  if (qs.get('new') || qs.get('post')) { editRule(); history.replaceState(null, '', '#/automations?type=comments'); } // so the sidebar button works again
  every(() => { if (!document.hidden && $('#alist') && !$('.overlay')) load(); }, 20000);
}

// ---------------------------------------------------------------- simple list, shared by every listing
// One line per item: name + one detail, one result, on/off and the actions menu. Everything else opens on click.
const ALL_DM = 'Everyone who messaged me'; // name the server gives to the built-in audience
const audName = (a) => ((a.type === 'all_dm' || a.name === ALL_DM) && getLang() === 'pt' ? 'Todos que me mandaram mensagem' : a.name);
const people = (n) => (Number(n) === 1 ? '1 person' : `${num(n)} people`);
const simpleList = (cols, rows) => `<table class="tbl clist slist"><thead><tr><th>${cols[0]}</th><th>${cols[1] || ''}</th>${cols[2] ? `<th class="act-h">${cols[2]}</th>` : ''}<th><span class="sr">Actions</span></th></tr></thead><tbody>${rows.map((x) => `<tr data-open="${esc(x.id)}" tabindex="0" aria-label="Open ${esc(x.name)}">
    <td class="sl-main"><div class="sl-id">${x.media}<span class="nm"><b data-no-tr>${esc(x.name)}</b><small class="sl-sub">${x.sub || ''}</small><small class="sl-m">${x.info || x.sub || ''}</small></span></div></td>
    <td class="sl-info">${x.info || ''}</td>
    ${cols[2] ? `<td class="act-c">${x.toggle ? `<button class="switch" role="switch" aria-checked="${x.on}" aria-label="${x.on ? 'Turn off' : 'Turn on'} ${esc(x.name)}" data-toggle="${esc(x.id)}"><span></span></button>` : ''}</td>` : ''}
    <td class="act-c"><button class="btn ghost sm kebab" data-menu="${esc(x.id)}" aria-label="More actions for ${esc(x.name)}" aria-haspopup="menu">${ic('dots')}</button></td></tr>`).join('')}</tbody></table>`;

// ---------------------------------------------------------------- dashboard (instagram_manage_insights + local Direct data)
const METRIC_LABEL = { reach: 'Accounts reached', views: 'Views', accounts_engaged: 'Accounts engaged', total_interactions: 'Interactions', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves', profile_links_taps: 'Link taps', follows_and_unfollows: 'Follows' };
const pctChange = (a, b) => (b ? ((a - b) / b) * 100 : null);
const deltaChip = (cur, prev) => { const d = pctChange(Number(cur || 0), Number(prev || 0)); if (d === null || !Number.isFinite(d)) return '<span class="delta flat">—</span>'; const r = Math.round(d); return `<span class="delta ${r > 0 ? 'up' : r < 0 ? 'down' : 'flat'}" title="vs previous period">${r > 0 ? '▲' : r < 0 ? '▼' : ''} ${Math.abs(r)}%</span>`; };
const hbars = (rows, fmt = num) => { const max = Math.max(...rows.map((r) => r.value), 1); return `<div class="hb">${rows.map((r) => `<div class="hb-r" title="${esc(r.label)}: ${esc(fmt(r.value))}"><span class="hb-l">${esc(r.label)}</span><span class="hb-t"><i style="width:${(r.value / max) * 100}%"></i></span><span class="hb-v">${esc(fmt(r.value))}</span></div>`).join('')}</div>`; };

// Overview visuals: values appear on hover, tap or focus; the full numbers are in the report
const miniBars = (rows, { top = -1, labels = false } = {}) => { const max = Math.max(...rows.map((x) => x.value), 1); return `<div class="mb-v ${labels ? 'wide' : ''}">${rows.map((x, i) => `<span class="${i === top ? 'best' : ''}" tabindex="${labels ? 0 : -1}" data-tip="${esc(x.label)} · ${num(x.value)}"><i style="--h:${Math.max(x.value / max, x.value ? 0.04 : 0.015).toFixed(3)}"></i>${labels ? `<em>${esc(x.short)}</em>` : ''}</span>`).join('')}</div>`; };
const DONUT = ['#0866FF', '#1BAF7A', '#EDA100', '#EE7FAC']; // checked for color blindness; each kind always keeps its color
function donut(rows) {
  const total = rows.reduce((a, x) => a + x.value, 0); if (!total) return '';
  const C = 2 * Math.PI * 42, best = rows.reduce((a, x) => (x.value > a.value ? x : a)); let at = 0;
  const arcs = rows.map((x, i) => { const len = (x.value / total) * C, a = `<circle cx="50" cy="50" r="42" fill="none" stroke="${DONUT[i]}" stroke-width="13" stroke-dasharray="${Math.max(len - 1.6, x.value ? 0.6 : 0)} ${C}" stroke-dashoffset="${-at}"><title>${esc(x.label)}: ${num(x.value)}</title></circle>`; at += len; return a; }).join('');
  return `<div class="dn"><div class="dn-g"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(rows.map((x) => `${x.label} ${Math.round((x.value / total) * 100)}%`).join(', '))}"><g transform="rotate(-90 50 50)">${arcs}</g></svg><div class="dn-c"><b>${Math.round((best.value / total) * 100)}%</b><small>${esc(best.label)}</small></div></div>
    <ul>${rows.map((x, i) => `<li><i style="background:${DONUT[i]}"></i><span>${esc(x.label)}</span></li>`).join('')}</ul></div>`;
}

async function viewDashboard() {
  const el = shell('dashboard', 'Overview');
  caption('STEP 6 · INSIGHTS', PI, `Results of @${S.me.user.username} in the selected period: account insights from GET /{ig-user-id}/insights, post metrics and Direct activity.`);
  el.innerHTML = homeSwitch('dashboard') + head('Report', 'Overview', `@${esc(S.me.user.username)} · last ${S.days} days`, `${perm(PI)}<div class="seg" role="tablist">${[7, 14, 28, 30].map((d) => `<button data-d="${d}" aria-pressed="${d === S.days}">${d}d</button>`).join('')}</div><button class="btn ghost sm" id="refresh" aria-label="Refresh" title="Refresh">${ic('refresh')}${S.review ? 'Refresh' : ''}</button>`)
    + `<div id="dash">${skel(130)}<div class="grid g2" style="margin-top:18px">${skel(280)}${skel(280)}</div></div>`;
  $$('[data-d]', el).forEach((b) => b.onclick = () => { S.days = Number(b.dataset.d); ls.set('days', S.days); viewDashboard(); });
  $('#refresh', el).onclick = () => load(true);
  load(false);
  async function load(fresh) {
    const box = $('#dash', el);
    let d;
    try { d = await api(`/api/dashboard?days=${S.days}${fresh ? '&refresh=1' : ''}`); } catch (e) { box.innerHTML = errBox(e); return; }
    const t = d.totals, pv = d.previous;
    const kpi = (k, icon) => t[k] === undefined ? '' : `<div class="kpi"><div class="k">${METRIC_LABEL[k]}${ic(icon)}</div><strong>${compact(t[k])}</strong><small>${deltaChip(t[k], pv[k])} <span>vs previous ${d.days}d</span></small></div>`;
    const eng = t.reach ? ((t.total_interactions || 0) / t.reach) * 100 : null;
    const fol = d.followersDaily.length ? d.followersDaily.map((v) => ({ label: dayLabel(v.end_time), value: v.value })) : [];
    const fh = Object.entries(d.followerHistory).sort(([a], [b]) => a.localeCompare(b)).slice(-d.days).map(([k, v]) => ({ label: dayLabel(k), value: v }));
    const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const kpis = `<div class="kpis">${kpi('views', 'eye')}${kpi('accounts_engaged', 'users')}${kpi('total_interactions', 'chart')}${kpi('likes', 'heart')}${kpi('comments', 'chat')}${kpi('shares', 'share')}${kpi('saves', 'bookmark')}${kpi('profile_links_taps', 'link')}</div>
      ${d.unavailable.length ? `<div class="alert info">${ic('info')}<span>Some metrics are not available for this account or period (Meta requires 100+ followers for part of them).</span></div>` : ''}`;
    const reachCard = `<section class="card"><div class="card-head"><div><h2>Daily reach</h2><p class="sub">Accounts reached per day</p></div></div><div class="chart" id="c-reach"></div></section>`;
    const folCard = `<section class="card"><div class="card-head"><div><h2>${fol.length ? 'New followers per day' : 'Followers over time'}</h2><p class="sub">${fol.length ? 'follower_count' : 'Daily snapshot recorded by the panel'}</p></div></div><div class="chart" id="c-fol"></div></section>`;
    const mid = `<div class="grid g3" style="margin-top:18px">
        <section class="card"><div class="card-head"><div><h2>Interactions</h2><p class="sub">By type · last ${d.days} days</p></div></div>
          ${hbars(['likes', 'comments', 'shares', 'saves'].filter((k) => t[k] !== undefined).map((k) => ({ label: METRIC_LABEL[k], value: t[k] })))}</section>
        <section class="card"><div class="card-head"><div><h2>By format</h2><p class="sub">Avg. likes + comments per post</p></div></div>
          ${d.byFormat.length ? hbars(d.byFormat.map((f) => ({ label: `${f.format} (${f.posts})`, value: Math.round((f.likes + f.comments) / f.posts) }))) : '<div class="empty" style="padding:24px"><b>No posts in this period</b></div>'}</section>
        <section class="card"><div class="card-head"><div><h2>Best days</h2><p class="sub">Avg. engagement by weekday (last 50 posts)</p></div></div>
          ${hbars(d.weekday.map((w) => ({ label: WD[w.day], value: w.posts ? Math.round(w.engagement / w.posts) : 0 })))}</section>
      </div>`;
    const last = `<div class="grid g3" style="margin-top:18px">
        <section class="card"><div class="card-head"><div><h2>Direct</h2><p class="sub">Last ${d.days} days</p></div><a class="btn ghost sm" href="#/inbox">Open</a></div>
          <div class="kv-grid"><div><small>Received</small><b>${num(d.direct.received)}</b></div><div><small>Sent</small><b>${num(d.direct.sent)}</b></div><div><small>Conversations</small><b>${num(d.direct.conversations)}</b></div><div><small>Reply window open</small><b>${num(d.direct.windowOpen)}</b></div></div></section>
        <section class="card no-review"><div class="card-head"><div><h2>Campaigns & automations</h2><p class="sub">Last ${d.days} days</p></div><a class="btn ghost sm" href="#/campaigns">Open</a></div>
          <div class="kv-grid"><div><small>Active campaigns</small><b>${num(d.automation.activeCampaigns)}</b></div><div><small>Runs</small><b>${num(d.automation.runs)}</b></div><div><small>DMs sent by campaigns</small><b>${num(d.automation.dmsSent)}</b></div><div><small>Broadcasts</small><b>${num(d.automation.broadcastsSent)}</b></div></div></section>
        <section class="card"><div class="card-head"><div><h2>Audience & publishing</h2><p class="sub">Contacts and posts from the panel</p></div><a class="btn ghost sm" href="#/audiences">Open</a></div>
          <div class="kv-grid"><div><small>Contacts</small><b>${num(d.direct.contacts)}</b></div><div><small>New contacts</small><b>${num(d.direct.newContacts)}</b></div><div><small>Published</small><b>${num(d.publishing.published)}</b></div><div><small>Scheduled</small><b>${num(d.publishing.scheduled)}</b></div></div></section>
      </div>`;
    const topN = S.review ? d.topPosts : d.topPosts.slice(0, 3);
    const heroes = `<div class="hero-kpis">
        <div class="hero"><small>Followers</small><strong>${num(d.profile.followers_count)}</strong><span class="muted">${fol.length ? `${num(fol.reduce((a, x) => a + x.value, 0))} new in ${d.days}d` : 'Total followers'}</span></div>
        <div class="hero"><small>Accounts reached</small><strong>${t.reach !== undefined ? compact(t.reach) : '—'}</strong>${deltaChip(t.reach, pv.reach)}</div>
        <div class="hero"><small>Engagement rate</small><strong>${eng !== null ? eng.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : '—'}</strong><span class="muted">interactions ÷ reach</span></div>
        <div class="hero"><small>Posts in period</small><strong>${num(d.posts.count)}</strong><span class="muted">${num(d.posts.likes)} likes · ${num(d.posts.comments)} comments</span></div>
      </div>`;
    const topCard = `<section class="card" style="margin-top:18px"><div class="card-head"><div><h2>Top posts</h2><p class="sub">Most likes + comments in the period · click for full insights</p></div><a href="#/overview" style="font-size:12px;text-decoration:none">All posts ↗</a></div>
        ${topN.length ? `<div class="top-posts">${topN.map((m, i) => `<button class="tp" data-mi="${esc(m.id)}"><span class="tp-rank">${i + 1}</span><span class="tp-th" style="background-image:url('${esc(thumbOf(m))}')"></span><span class="tp-b"><b>${esc(String(m.caption || '(No caption)').slice(0, 60))}</b><small>${esc(date(m.timestamp))}${kindLabel(m) ? ' · ' + kindLabel(m) : ''}</small>
          <span class="tp-m"><span>${ic('heart')}${compact(m.like_count)}</span><span>${ic('chat')}${compact(m.comments_count)}</span>${m.insights.reach !== undefined ? `<span>${ic('users')}${compact(m.insights.reach)}</span>` : ''}${m.insights.saved !== undefined ? `<span>${ic('bookmark')}${compact(m.insights.saved)}</span>` : ''}</span></span></button>`).join('')}</div>` : '<div class="empty"><b>No posts in this period</b>Publish to start seeing results here.</div>'}</section>`;
    // Customers: one big chart, three small visuals and the best posts as pictures
    const newFol = fol.reduce((a, x) => a + x.value, 0);
    const days = d.weekday.map((w) => { const on = new Date(2023, 0, 1 + w.day); return { value: w.posts ? Math.round(w.engagement / w.posts) : 0, label: on.toLocaleDateString(loc(), { weekday: 'long' }), short: on.toLocaleDateString(loc(), { weekday: 'narrow' }) }; });
    const bestDay = days.reduce((a, x, i) => (x.value > (days[a]?.value || 0) ? i : a), -1);
    const ring = donut(['likes', 'comments', 'shares', 'saves'].map((k) => ({ label: METRIC_LABEL[k], value: Number(t[k] || 0) })));
    const none = '<p class="dv-none">No data yet</p>';
    const simple = S.review ? '' : `<section class="card dv-main"><div class="dv-h"><div><h2>Accounts reached</h2><p class="dv-big">${t.reach !== undefined ? compact(t.reach) : '—'} ${deltaChip(t.reach, pv.reach)}</p></div></div><div class="chart" id="c-reach"></div></section>
      <div class="dv-3">
        <section class="card"><h2>Followers</h2><p class="dv-big">${num(d.profile.followers_count)}${newFol > 0 ? ` <span class="delta up">+${num(newFol)}</span>` : ''}</p>${newFol > 0 ? miniBars(fol, { top: fol.length - 1 }) : fol.length ? '<p class="dv-none">No new followers in this period</p>' : fh.length > 1 ? '<div class="chart sm" id="c-fol"></div>' : none}</section>
        <section class="card"><h2>Interactions</h2>${ring || none}</section>
        <section class="card"><h2>Best day to post</h2>${bestDay >= 0 ? `<p class="dv-big" data-no-tr>${esc(days[bestDay].label[0].toUpperCase() + days[bestDay].label.slice(1))}</p>${miniBars(days, { top: bestDay, labels: true })}` : none}</section>
      </div>
      <section class="card dv-posts"><div class="card-head"><h2>Top posts</h2><a href="#/overview">All posts ↗</a></div>
        ${topN.length ? `<div class="dv-p">${topN.map((m) => `<button type="button" data-mi="${esc(m.id)}" aria-label="${esc(String(m.caption || '(No caption)').slice(0, 60))}"><span class="dv-img" style="background-image:url('${esc(thumbOf(m))}')"></span><span class="dv-like">${ic('heart')}${compact(m.like_count)}</span></button>`).join('')}</div>` : '<div class="empty"><b>No posts in this period</b>Publish to start seeing results here.</div>'}</section>`;
    box.innerHTML = `
      ${S.review ? `${heroes}${kpis}<div class="grid g2">${reachCard}${folCard}</div>${mid}${topCard}` : simple}
      ${S.review ? last : `<details class="dash-more" id="dash-more"><summary>See full report</summary><div>${heroes}${kpis}${mid}${last}</div></details>`}
      <p class="sub" style="margin-top:14px">${S.review ? `Data from Meta updated ${esc(dateTime(d.fetchedAt))} · refreshed at most every 15 minutes to protect the API quota.` : `Updated ${esc(dateTime(d.fetchedAt))}`}</p>`;
    drawChart($('#c-reach', box), d.reachDaily.map((v) => ({ label: dayLabel(v.end_time), value: v.value })), { line: true, area: true, soft: !S.review });
    if ($('#c-fol', box)) drawChart($('#c-fol', box), fol.length ? fol : fh, { line: !fol.length, area: !fol.length, soft: !S.review });
    $$('[data-mi]', box).forEach((b) => b.onclick = () => openMedia(d.topPosts.find((m) => m.id === b.dataset.mi), d.topPosts));
  }
}

// ---------------------------------------------------------------- spreadsheet reading (CSV / XLSX, no library)
async function readSheet(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) return readXlsx(await file.arrayBuffer());
  const text = await file.text();
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : text.includes('\t') ? '\t' : ',';
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(sep).map((c) => c.replace(/^"|"$/g, '').trim()));
}
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}
async function readXlsx(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf), files = {};
  let eocd = b.length - 22; while (eocd > 0 && dv.getUint32(eocd, true) !== 0x06054b50) eocd--;
  let p = dv.getUint32(eocd + 16, true);
  const n = dv.getUint16(eocd + 10, true);
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), fl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const fname = new TextDecoder().decode(b.subarray(p + 46, p + 46 + fl));
    files[fname] = { method, csize, off };
    p += 46 + fl + el + cl;
  }
  const get = async (f) => { const e = files[f]; if (!e) return ''; const lh = e.off, data = b.subarray(lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true)).subarray(0, e.csize); return new TextDecoder().decode(e.method === 8 ? await inflate(data) : data); };
  const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
  const shared = [...xml(await get('xl/sharedStrings.xml')).getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
  const sheetName = Object.keys(files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort()[0];
  const doc = xml(await get(sheetName));
  const col = (ref) => ref.replace(/\d+/g, '').split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  return [...doc.getElementsByTagName('row')].map((row) => {
    const cells = [];
    for (const c of row.getElementsByTagName('c')) {
      const v = c.getElementsByTagName('v')[0]?.textContent ?? c.getElementsByTagName('t')[0]?.textContent ?? '';
      cells[col(c.getAttribute('r') || 'A1')] = c.getAttribute('t') === 's' ? shared[Number(v)] ?? '' : v;
    }
    return Array.from(cells, (x) => x ?? '');
  }).filter((r) => r.some((x) => String(x).trim()));
}
const normUser = (v) => { let s = String(v || '').trim().toLowerCase(); const m = s.match(/instagram\.com\/([a-z0-9._]+)/); if (m) s = m[1]; s = s.replace(/^@/, '').replace(/[/?#].*$/, ''); return /^[a-z0-9._]{1,30}$/.test(s) ? s : null; };
function pickUsernames(rows) {
  if (!rows.length) return { usernames: [], column: null };
  const header = rows[0].map((h) => String(h).toLowerCase());
  let ci = header.findIndex((h) => /(user|usu[aá]rio|instagram|conta|perfil|@|handle|arroba)/.test(h));
  const body = ci >= 0 ? rows.slice(1) : rows;
  if (ci < 0) { // no header: the column with most @handles or instagram links, else the first one
    const score = (i) => body.filter((r) => /^@|instagram\.com/.test(String(r[i] || '').trim())).length;
    const cols = Math.max(...rows.map((r) => r.length));
    ci = 0; for (let i = 1; i < cols; i++) if (score(i) > score(ci)) ci = i;
  }
  return { usernames: [...new Set(body.map((r) => normUser(r[ci])).filter(Boolean))], column: ci >= 0 && rows[0][ci] && body !== rows ? rows[0][ci] : `column ${ci + 1}`, rows: body.length };
}

// ---------------------------------------------------------------- audiences
const contactName = (c) => (c.username ? '@' + c.username : c.name || 'Instagram user ' + String(c.id).slice(-4));
const hoursLeft = (iso) => { const h = Math.max(0, (Date.parse(iso) - Date.now()) / 3600e3); return h >= 1 ? Math.floor(h) + 'h left' : Math.max(1, Math.round(h * 60)) + 'm left'; };
const windowChip = (c) => (c.windowOpen ? `<span class="chip green" title="Can receive until ${esc(dateTime(c.windowEndsAt))}"><i></i>Can receive · ${esc(hoursLeft(c.windowEndsAt))}</span>` : '<span class="chip grey" title="Instagram only allows messages within 24 hours of the person\'s last message"><i></i>Outside 24h</span>');
async function viewAudiences() {
  const el = shell('audiences', 'Audiences');
  caption('AUDIENCES', PM, 'Audiences are lists of people who already have a Direct conversation with the account. Campaigns send only to those whose 24-hour reply window is open.');
  el.innerHTML = head('People', 'Audiences', 'Who your campaigns can reach', `<button class="btn" id="new-aud">${ic('plus')}New audience</button>`)
    + `
      <section class="card flush" id="alist">${skel(200)}</section>`;
  const TYPE = { all_dm: ['send', 'Everyone in your Direct'], list: ['grid', 'Spreadsheet'], filter: ['target', 'Filter'] };

  async function load() {
    const box = $('#alist', el);
    let list;
    try { list = await api('/api/audiences'); } catch (e) { box.innerHTML = errBox(e); return; }
    box.innerHTML = simpleList(['Audience', 'Can receive now'], list.map((a) => { const [icon, sub] = TYPE[a.type] || TYPE.filter; return {
      id: a.id, name: audName(a),
      media: `<span class="aud-ic">${ic(icon)}</span>`, sub, info: `${num(a.windowOpen)} of ${num(a.size)} people`,
    }; }));
    const find = (id) => list.find((a) => a.id === id);
    $$('[data-open]', box).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('button')) people(tr.dataset.open); }; tr.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('button')) people(tr.dataset.open); }; });
    $$('[data-menu]', box).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const a = find(b.dataset.menu);
      kebab(b, [
        { label: 'View people', icon: 'users', run: () => people(a.id) },
        { label: 'New campaign', icon: 'megaphone', run: () => { location.hash = `#/campaigns?new=1&audience=${encodeURIComponent(a.id)}`; } },
        !a.builtIn && { label: 'Delete', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox({ title: 'Delete audience?', body: `<b>${esc(a.name)}</b> will be removed. Campaigns that use it can no longer send.`, confirm: 'Delete', danger: true }))) return; await api(`/api/audiences/${a.id}`, { method: 'DELETE' }); toast('Audience deleted.'); load(); } },
      ]);
    });
  }

  // People of an audience, with search and the 24h status of each person
  async function people(id) {
    const d = dialog(`<div class="row" style="margin-bottom:4px"><h3 style="margin:0;flex:1" id="pp-t">Audience</h3><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div><div id="pp">${skel(260)}</div>`, 'big-modal');
    try {
      const r = await api(`/api/audiences/${encodeURIComponent(id)}/members`);
      $('#pp-t', d.el).textContent = r.audience.name;
      const draw = (q = '') => {
        const m = r.members.filter((c) => !q || contactName(c).toLowerCase().includes(q));
        $('#pp-l', d.el).innerHTML = m.length ? m.map((c) => `<li>${personAvatar(c, 32)}<span class="nm" style="flex:1;min-width:0"><b>${esc(contactName(c))}</b><small>Last activity ${esc(ago(c.lastInteractionAt))}</small></span>${windowChip(c)}</li>`).join('') : '<li class="muted">Nobody found.</li>';
      };
      $('#pp', d.el).innerHTML = `<p class="sub" style="margin:0 0 12px">${num(r.audience.size)} with conversation · <b>${num(r.audience.windowOpen)}</b> can receive now${r.notFound.length ? ` · ${num(r.notFound.length)} never messaged` : ''}</p>
        <p class="note" style="margin:0 0 14px">${ic('info')}Instagram only delivers to people who messaged you in the last 24 hours.</p>
        <input type="search" id="pp-q" placeholder="Search @username" aria-label="Search people" style="margin-bottom:8px">
        <ul class="plain people" id="pp-l"></ul>
        ${r.notFound.length ? `<details style="margin-top:12px"><summary class="sub">Never messaged the account (${num(r.notFound.length)}) — cannot receive campaigns</summary><p class="mono" style="font-size:11.5px;line-height:1.8">${r.notFound.map((u) => '@' + esc(u)).join(' · ')}</p></details>` : ''}
        <div class="actions"><a class="btn ghost" href="#/campaigns?new=1&audience=${esc(id)}">${ic('megaphone')}New campaign</a></div>`;
      $('a[href^="#/"]', d.el).addEventListener('click', d.close);
      draw();
      $('#pp-q', d.el).oninput = (e) => draw(e.target.value.trim().toLowerCase().replace('@', ''));
    } catch (e) { $('#pp', d.el).innerHTML = errBox(e); }
  }

  $('#new-aud', el).onclick = () => newAudience(() => load());
  load();
  autoSync().then((did) => { if (did && location.hash.startsWith('#/audiences')) load(); });
}
// Keeps the Direct conversation list fresh without asking the user (at most once every 30 min)
async function autoSync(force = false) {
  const k = `sync:${S.me.user?.id}`;
  if (!force && Date.now() - (ls.get(k, 0) || 0) < 30 * 60e3) return false;
  ls.set(k, Date.now());
  try { await api('/api/contacts/sync', { method: 'POST' }); return true; } catch { return false; }
}

// "New audience": two big choices — upload a spreadsheet, or pick people from Direct. Calls done(audience).
function newAudience(done) {
  const d = dialog(`<div class="na"><div class="row" style="margin-bottom:4px"><h3 style="margin:0;flex:1">New audience</h3><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div><div id="na-b"></div></div>`, 'na-modal');
  const box = $('#na-b', d.el);
  const choose = () => {
    box.innerHTML = `<p class="sub" style="margin:0 0 16px">How do you want to choose the people?</p>
      <div class="big-choices">
        <button type="button" class="big-choice" id="na-pick"><span class="bc-ic">${ic('users')}</span><b>Choose from my Direct</b><small>Tick the people who already talked to you</small></button>
        <button type="button" class="big-choice ${can('sheets') ? '' : 'locked'}" id="na-file"><span class="bc-ic">${ic('grid')}</span><b>Upload a spreadsheet</b><small>Excel or CSV with the @usernames</small>${can('sheets') ? '' : lockTag('growth')}</button>
      </div><input type="file" id="na-in" accept=".xlsx,.csv,.txt" hidden>`;
    $('#na-pick', box).onclick = pick;
    $('#na-file', box).onclick = () => (can('sheets') ? $('#na-in', box).click() : upgradeBox('Spreadsheet audiences are available from the Growth plan.', 'growth'));
    $('#na-in', box).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      box.innerHTML = `<div class="na-wait"><span class="spin"></span>Reading ${esc(f.name)}…</div>`;
      try {
        const { usernames } = pickUsernames(await readSheet(f));
        if (!usernames.length) throw new Error('No Instagram usernames were found in this file.');
        const a = await api('/api/audiences', { method: 'POST', body: { type: 'list', source: 'sheet', name: f.name.replace(/\.(xlsx|csv|txt)$/i, ''), usernames, fileName: f.name } });
        d.close();
        toast(`Audience created — ${num(a.windowOpen)} ${a.windowOpen === 1 ? 'person' : 'people'} can receive now.`);
        done?.(a);
      } catch (err) { toast(esc(err.message), false); choose(); }
    };
  };
  const pick = async () => {
    box.innerHTML = `<div class="na-wait"><span class="spin"></span>Loading your conversations…</div>`;
    await autoSync();
    let list = [];
    try { list = (await api('/api/contacts?source=dm')).data; } catch (e) { box.innerHTML = errBox(e); return; }
    const sel = new Set();
    box.innerHTML = `<div class="row" style="gap:8px;margin-bottom:10px"><button type="button" class="link" id="na-back">${ic('reply')}Back</button><span class="spacer"></span><input type="search" id="na-q" placeholder="Search @username" aria-label="Search" style="max-width:220px;min-height:38px;padding:8px 12px"></div>
      <div class="pick-people" id="na-l"></div>
      <div class="na-foot"><label class="check"><input type="checkbox" id="na-all"> Select all</label><span class="spacer"></span><button class="btn big" id="na-ok" disabled>Create audience</button></div>`;
    const draw = (q = '') => {
      const shown = list.filter((c) => !q || contactName(c).toLowerCase().includes(q));
      $('#na-l', box).innerHTML = shown.length ? shown.map((c) => `<label class="pp-row"><input type="checkbox" value="${esc(c.id)}" ${sel.has(c.id) ? 'checked' : ''}>${personAvatar(c, 36)}<span class="nm"><b>${esc(contactName(c))}</b><small>${c.windowOpen ? '<span class="ok-t">● Can receive now</span>' : 'Talked before'}</small></span></label>`).join('') : `<p class="sub" style="text-align:center;padding:24px">${list.length ? 'Nobody found.' : 'No conversations yet. When people message you on Instagram, they appear here.'}</p>`;
      $$('#na-l input', box).forEach((i) => i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); upd(); });
    };
    const upd = () => { const b = $('#na-ok', box); b.disabled = !sel.size; b.textContent = sel.size ? `Create audience (${sel.size})` : 'Create audience'; };
    draw();
    $('#na-back', box).onclick = choose;
    $('#na-q', box).oninput = (e) => draw(e.target.value.trim().toLowerCase().replace('@', ''));
    $('#na-all', box).onchange = (e) => { list.forEach((c) => (e.target.checked ? sel.add(c.id) : sel.delete(c.id))); draw($('#na-q', box).value.trim().toLowerCase().replace('@', '')); upd(); };
    $('#na-ok', box).onclick = async () => {
      const chosen = list.filter((c) => sel.has(c.id) && c.username).map((c) => c.username);
      if (!chosen.length) return toast('The selected people have no @username yet.', false);
      try {
        const a = await api('/api/audiences', { method: 'POST', body: { type: 'list', source: 'direct', name: `Selected people · ${new Date().toLocaleDateString(loc(), { month: 'short', day: 'numeric' })}`, usernames: chosen } });
        d.close(); toast(`Audience created with ${num(a.size)} ${a.size === 1 ? 'person' : 'people'}.`); done?.(a);
      } catch (e) { toast(esc(e.message), false); }
    };
  };
  choose();
}

function uploadDialog(done) {
  const d = dialog(`<h3>Upload spreadsheet</h3><p>Excel (.xlsx) or CSV with one Instagram account per row: <span class="mono">@username</span>, <span class="mono">username</span> or <span class="mono">instagram.com/username</span>. If there is a header, name the column “username” or “instagram”.</p>
    <div class="drop" id="sd" tabindex="0" role="button"><b>Choose a file</b><span>.xlsx, .csv or .txt</span></div><input type="file" id="sf" accept=".xlsx,.csv,.txt" hidden>
    <div id="sp" style="margin-top:14px"></div>
    <label class="field" style="margin-top:12px"><span>Audience name</span><input type="text" id="sn" maxlength="80" placeholder="e.g. Clients — November"></label>
    <div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn" id="ss" disabled>${ic('check')}Create audience</button></div>`, 'big-modal');
  let parsed = null, fileName = '';
  const pick = () => $('#sf', d.el).click();
  $('#sd', d.el).onclick = pick;
  $('#sd', d.el).onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
  $('#sf', d.el).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    fileName = f.name;
    try {
      parsed = pickUsernames(await readSheet(f));
      $('#sp', d.el).innerHTML = parsed.usernames.length ? `<div class="alert info" style="margin:0">${ic('check')}<span><b>${num(parsed.usernames.length)}</b> Instagram usernames found in ${esc(String(parsed.column))} (${num(parsed.rows)} rows) of <b>${esc(f.name)}</b>: ${parsed.usernames.slice(0, 6).map((u) => '@' + esc(u)).join(', ')}${parsed.usernames.length > 6 ? '…' : ''}</span></div>` : `<div class="err-box">No Instagram usernames found in this file.</div>`;
      if (!$('#sn', d.el).value) $('#sn', d.el).value = f.name.replace(/\.(xlsx|csv|txt)$/i, '');
      $('#ss', d.el).disabled = !parsed.usernames.length;
    } catch (err) { $('#sp', d.el).innerHTML = `<div class="err-box">Could not read this file (${esc(err.message)}). Save it as .xlsx or .csv and try again.</div>`; }
  };
  $('#ss', d.el).onclick = async () => {
    try {
      const a = await api('/api/audiences', { method: 'POST', body: { type: 'list', name: $('#sn', d.el).value || fileName, usernames: parsed.usernames, fileName } });
      d.close();
      toast(`Audience created: ${num(a.size)} of ${num(a.rows)} usernames have a conversation with you; ${num(a.windowOpen)} can receive now.`);
      done?.(a);
    } catch (e) { toast(esc(e.message), false); }
  };
}

// ---------------------------------------------------------------- contents (message sequences)
const msgPreview = (m) => (m.type === 'text' ? `<div class="bubble me"><span class="b-text">${esc(m.text)}</span></div>` : m.type === 'image' ? `<div class="bubble me media"><img class="b-media" src="${esc(m.url)}" alt=""></div>` : `<div class="bubble me media"><video class="b-media" src="${esc(m.url)}" muted preload="metadata"></video></div>`);
async function viewContents() {
  const el = shell('contents', 'Content');
  caption('CONTENT', PM, 'Content is the sequence of Direct messages a campaign sends: text, images and videos, in order.');
  el.innerHTML = head('Messages', 'Content', 'Message sequences to send in your campaigns', `${perm(PM)}<button class="btn sm" id="new">${ic('plus')}New content</button>`) + `<div id="clist">${skel(220)}</div>`;
  $('#new', el).onclick = () => editContent(null, load);
  async function load() {
    try {
      const list = await api('/api/contents');
      $('#clist', el).innerHTML = list.length ? `<section class="card flush">${simpleList(['Content', 'Messages'], list.map((c) => ({
        id: c.id, name: c.name, media: `<span class="aud-ic">${ic('image')}</span>`,
        sub: esc(c.messages.find((m) => m.type === 'text')?.text.slice(0, 60) || ''), info: c.messages.length === 1 ? '1 message' : `${c.messages.length} messages`,
      })))}</section>`
        : `<div class="card empty">${obj('swatch', 80, 'display:block;margin:0 auto 12px')}<b>No content yet</b>Create the messages your campaigns will send: a text, an image, a video — or several in sequence.<div style="margin-top:16px"><button class="btn" id="new2">${ic('plus')}New content</button></div></div>`;
      const n2 = $('#new2', el); if (n2) n2.onclick = () => editContent(null, load);
      const edit = (id) => editContent(list.find((c) => c.id === id), load);
      const remove = async (id) => { if (!(await confirmBox({ title: 'Delete content?', body: 'It is removed from the library.', confirm: 'Delete', danger: true }))) return; try { await api(`/api/contents/${id}`, { method: 'DELETE' }); load(); } catch (e) { toast(esc(e.message), false); } };
      $$('[data-open]', el).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('button')) edit(tr.dataset.open); }; tr.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('button')) edit(tr.dataset.open); }; });
      $$('[data-menu]', el).forEach((b) => b.onclick = (e) => {
        e.stopPropagation();
        const id = b.dataset.menu;
        kebab(b, [
          { label: 'Edit', icon: 'pencil', run: () => edit(id) },
          { label: 'Use in campaign', icon: 'megaphone', run: () => { location.hash = `#/campaigns?new=1&content=${encodeURIComponent(id)}`; } },
          { label: 'Delete', icon: 'trash', danger: true, run: () => remove(id) },
        ]);
      });
    } catch (e) { $('#clist', el).innerHTML = errBox(e); }
  }
  load();
}
// ---------------------------------------------------------------- message builder (cards) + phone preview
const MTYPE = { text: ['Text', 'chat'], image: ['Image', 'image'], video: ['Video', 'film'] };
// Phone-like preview of a message sequence, with the wait between messages
function phonePreview(msgs, { pace = null, note = '' } = {}) {
  const list = msgs.filter((m) => (m.type === 'text' ? String(m.text || '').trim() : m.url));
  const bubble = (m) => (m.type === 'text' ? `<div class="pb"><span>${esc(m.text).replace(/\{username\}/g, '<i class="var">username</i>')}</span></div>`
    : m.type === 'image' ? `<div class="pb media"><img src="${esc(m.url)}" alt=""></div>` : `<div class="pb media"><video src="${esc(m.url)}" muted playsinline preload="metadata"></video><span class="play">${ic('play')}</span></div>`);
  return `<div class="device"><div class="device-top"><span class="notch"></span></div>
    <div class="device-h">${avatar(S.me.user, 30)}<div><b>${esc(S.me.user.username)}</b><small>Instagram</small></div></div>
    <div class="device-c">${list.length ? list.map((m, i) => (i && pace ? `<div class="pace-tag">${ic('clock')}${pace}s</div>` : '') + bubble(m)).join('') : `<div class="device-empty">${ic('chat')}<span>Your messages will appear here</span></div>`}</div>
    <div class="device-in"><span>Message…</span></div></div>${note ? `<p class="device-note">${note}</p>` : ''}`;
}
// Builder: one card per message, add bar at the bottom. onChange() is called on every edit.
function messageEditor(root, msgs, { onChange = () => {}, pace = () => null } = {}) {
  root.innerHTML = `<div class="mb"></div><div class="mb-add"><span>Add message</span><div>${Object.entries(MTYPE).map(([k, [l, i]]) => `<button type="button" data-add="${k}">${ic(i)}${l}</button>`).join('')}</div></div><input type="file" hidden>`;
  const list = $('.mb', root), file = $('input[type=file]', root);
  let target = null;
  const changed = () => onChange();
  const render = () => {
    const p = pace();
    list.innerHTML = msgs.map((m, i) => `${i && p ? `<div class="mb-gap">${ic('clock')}wait ${p}s</div>` : ''}<article class="mc ${m.type}">
      <header><span class="mc-ic">${ic(MTYPE[m.type][1])}</span><b>${MTYPE[m.type][0]}</b><small>Message ${i + 1}</small>
        <span class="mc-tools"><button type="button" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move up">${ic('up')}</button><button type="button" data-down="${i}" ${i < msgs.length - 1 ? '' : 'disabled'} aria-label="Move down">${ic('down')}</button><button type="button" data-rm="${i}" aria-label="Remove message">${ic('trash')}</button></span></header>
      ${m.type === 'text'
        ? `<textarea data-t="${i}" rows="3" maxlength="1000" placeholder="Write your message… Use {username} to insert the person's name">${esc(m.text || '')}</textarea><footer><button type="button" class="chipbtn" data-var="${i}">+ {username}</button><span class="cnt">${String(m.text || '').length}/1000</span></footer>`
        : m.url ? `<div class="mc-media">${m.type === 'image' ? `<img src="${esc(m.url)}" alt="">` : `<video src="${esc(m.url)}" muted controls preload="metadata"></video>`}<div><b>${esc(m.name || (m.type === 'image' ? 'Image' : 'Video'))}</b><button type="button" class="link" data-file="${i}">Replace</button></div></div>`
        : `<button type="button" class="mc-drop" data-file="${i}" data-drop="${i}">${m.uploading ? '<span class="spin"></span>Uploading…' : `${ic('share')}<b>Choose ${m.type === 'image' ? 'an image' : 'a video'}</b><small>${m.type === 'image' ? 'JPG, PNG or GIF' : 'MP4 or MOV · up to 25 MB'} — or drop it here</small>`}</button>`}
    </article>`).join('') || `<div class="mb-empty">Start by adding a text, an image or a video.</div>`;
    const autosize = (t) => { t.style.height = 'auto'; t.style.height = Math.max(76, t.scrollHeight + 2) + 'px'; };
    $$('[data-t]', list).forEach((t) => { autosize(t); t.oninput = () => { msgs[+t.dataset.t].text = t.value; autosize(t); t.closest('.mc').querySelector('.cnt').textContent = `${t.value.length}/1000`; changed(); }; });
    $$('[data-var]', list).forEach((b) => b.onclick = () => { const i = +b.dataset.var; const t = $(`[data-t="${i}"]`, list); const pos = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, pos) + '{username}' + t.value.slice(pos); msgs[i].text = t.value; t.focus(); changed(); });
    $$('[data-rm]', list).forEach((b) => b.onclick = () => { msgs.splice(+b.dataset.rm, 1); render(); changed(); });
    $$('[data-up]', list).forEach((b) => b.onclick = () => { const i = +b.dataset.up; [msgs[i - 1], msgs[i]] = [msgs[i], msgs[i - 1]]; render(); changed(); });
    $$('[data-down]', list).forEach((b) => b.onclick = () => { const i = +b.dataset.down; [msgs[i + 1], msgs[i]] = [msgs[i], msgs[i + 1]]; render(); changed(); });
    $$('[data-file]', list).forEach((b) => b.onclick = () => pick(+b.dataset.file));
    $$('[data-drop]', list).forEach((z) => { z.ondragover = (e) => { e.preventDefault(); z.classList.add('over'); }; z.ondragleave = () => z.classList.remove('over'); z.ondrop = (e) => { e.preventDefault(); z.classList.remove('over'); upload(+z.dataset.drop, e.dataTransfer.files[0]); }; });
  };
  const pick = (i) => { target = i; file.accept = msgs[i].type === 'image' ? 'image/jpeg,image/png,image/gif' : 'video/mp4,video/quicktime'; file.value = ''; file.click(); };
  const upload = async (i, f) => {
    if (!f) return;
    const m = msgs[i]; m.uploading = true; render();
    try {
      if (m.type === 'image' && !f.type.startsWith('image/')) throw new Error('Choose an image file.');
      if (m.type === 'video' && !f.type.startsWith('video/')) throw new Error('Choose a video file.');
      if (m.type === 'video' && f.size > 25 * 1048576) throw new Error('Instagram Direct accepts videos up to 25 MB.');
      const res = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': f.type }, body: f });
      const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || 'Upload failed');
      m.url = j.url; m.name = f.name;
    } catch (err) { toast(esc(err.message), false); }
    m.uploading = false; render(); changed();
  };
  file.onchange = (e) => upload(target, e.target.files[0]);
  $$('[data-add]', root).forEach((b) => b.onclick = () => {
    if (msgs.length >= 10) return toast('Up to 10 messages.', false);
    msgs.push({ type: b.dataset.add, text: '' }); render(); changed();
    if (b.dataset.add === 'text') $$('[data-t]', list).pop()?.focus(); else pick(msgs.length - 1);
  });
  render();
  return { render, busy: () => msgs.some((m) => m.uploading), filled: () => msgs.filter((m) => (m.type === 'text' ? String(m.text || '').trim() : m.url)) };
}
function editContent(c, done) {
  const msgs = c ? c.messages.map((m) => ({ ...m })) : [{ type: 'text', text: '' }];
  const d = dialog(`<div class="wz"><div class="wz-main">
      <div class="wz-top"><div><span class="eyebrow">Content</span><h3>${c ? 'Edit content' : 'New content'}</h3></div><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div>
      <div class="wz-body"><input class="title-in" id="cn" maxlength="80" value="${esc(c?.name || '')}" placeholder="Content name — e.g. Black Friday offer" aria-label="Content name"><div id="ced"></div></div>
      <div class="wz-foot"><span class="muted" style="font-size:12px">Up to 10 messages, sent in this order.</span><span class="spacer"></span><button class="btn ghost" data-close>Cancel</button><button class="btn" id="cs">${ic('check')}Save content</button></div>
    </div><aside class="wz-side" id="cprev"></aside></div>`, 'wz-modal');
  const prev = () => { $('#cprev', d.el).innerHTML = phonePreview(msgs); };
  const ed = messageEditor($('#ced', d.el), msgs, { onChange: prev });
  prev();
  $('#cs', d.el).onclick = async () => {
    if (ed.busy()) return toast('Wait for the upload to finish.', false);
    try { await api(c ? `/api/contents/${c.id}` : '/api/contents', { method: c ? 'PUT' : 'POST', body: { name: $('#cn', d.el).value, messages: ed.filled() } }); d.close(); toast('Content saved.'); done?.(); } catch (e) { toast(esc(e.message), false); }
  };
}

// ---------------------------------------------------------------- campaigns (send a content to an audience, now or scheduled)
const CSTATUS = { draft: ['Draft', 'grey'], scheduled: ['Scheduled', 'blue'], sending: ['Sending', 'amber'], paused: ['Paused', 'amber'], sent: ['Sent', 'green'], stopped: ['Stopped', 'grey'], failed: ['Not sent', 'red'] };
const isOn = (c) => ['scheduled', 'sending'].includes(c.status);
// The one result that matters for each status; the full numbers are in the report
const campResult = (c) => {
  const st = c.stats, total = st.eligible || c.audience?.windowOpen || 0;
  if (c.status === 'scheduled') return esc(dateTime(c.scheduledAt));
  if (['sending', 'paused'].includes(c.status)) return `${num(st.sent)} of ${num(total)} sent`;
  return st.sent ? `${num(st.sent)} sent` : '';
};
const canToggle = (c) => ['draft', 'scheduled', 'sending', 'paused', 'failed'].includes(c.status);

// Small "⋯" menu (one open at a time)
function kebab(btn, items) {
  $$('.pop-menu').forEach((m) => m.remove());
  const m = document.createElement('div');
  m.className = 'pop-menu';
  m.setAttribute('role', 'menu');
  m.innerHTML = items.filter(Boolean).map((it, i) => `<button role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''}">${ic(it.icon)}${it.label}</button>`).join('');
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = `${r.bottom + window.scrollY + 6}px`;
  m.style.left = `${Math.max(8, r.right + window.scrollX - m.offsetWidth)}px`;
  const list = items.filter(Boolean);
  const close = (e) => { if (!e || !m.contains(e.target)) { m.remove(); document.removeEventListener('click', close, true); } };
  setTimeout(() => document.addEventListener('click', close, true));
  $$('[data-i]', m).forEach((b) => b.onclick = () => { close(); list[+b.dataset.i].run(); });
  m.querySelector('button')?.focus();
}

async function viewCampaigns() {
  const el = shell('campaigns', 'Campaigns');
  caption('CAMPAIGNS', PM, 'A campaign sends a content (one or more Direct messages) to an audience at the scheduled time, only to people whose 24-hour reply window is open.');
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  const cu = usage();
  const pill = cu.campaignsLimit == null ? '' : `<a class="use-pill ${cu.campaignsThisMonth >= cu.campaignsLimit ? 'full' : ''}" href="#/billing" title="Campaigns sent or scheduled this month"><b>${cu.campaignsThisMonth}/${cu.campaignsLimit}</b> campaigns this month</a>`;
  el.innerHTML = head('Direct', 'Campaigns', 'Send a content in Direct to an audience — now or scheduled', `${pill}${S.review ? '' : `<a class="btn ghost sm" href="#/audiences">${ic('target')}Audiences</a><a class="btn ghost sm" href="#/contents">${ic('image')}Contents</a>`}<button class="btn sm" id="new">${ic('plus')}New campaign</button>`)
    + `<p class="note">${ic('info')}Only people who messaged your account in the last 24 hours receive campaign messages (Instagram rule).</p>
      <section class="card flush" id="clist">${skel(220)}</section>`;
  $('#new', el).onclick = () => editCampaign();

  async function load() {
    let list;
    try { list = await api('/api/campaigns'); } catch (e) { $('#clist', el).innerHTML = errBox(e); return; }
    if (!list.length) {
      $('#clist', el).innerHTML = `<div class="empty">${obj('people', 72, 'display:block;margin:0 auto 12px')}<b>No campaigns yet</b>Create a <a href="#/contents">content</a>, choose an <a href="#/audiences">audience</a> and schedule.<div style="margin-top:16px"><button class="btn" id="new2">${ic('plus')}New campaign</button></div></div>`;
      $('#new2', el).onclick = () => editCampaign();
      return;
    }
    $('#clist', el).innerHTML = simpleList(['Campaign', 'Status', 'Active'], list.map((c) => { const [sl, sc] = CSTATUS[c.status] || [titleCase(c.status), 'grey'], res = campResult(c); return {
      id: c.id, name: c.name, media: `<span class="aud-ic">${ic('megaphone')}</span>`, sub: `<span ${c.audience ? 'data-no-tr' : ''}>${esc(c.audience ? audName(c.audience) : 'Audience deleted')}</span>`,
      info: `<span class="chip ${sc}"><i></i>${sl}</span>${res ? `<span class="sl-res">${res}</span>` : ''}`,
      on: isOn(c), toggle: canToggle(c),
    }; }));
    const find = (id) => list.find((c) => c.id === id);
    $$('[data-open]', el).forEach((tr) => {
      tr.onclick = (e) => { if (!e.target.closest('button')) report(tr.dataset.open); };
      tr.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('button')) report(tr.dataset.open); };
    });
    $$('[data-toggle]', el).forEach((b) => b.onclick = (e) => { e.stopPropagation(); toggle(find(b.dataset.toggle), b); });
    $$('[data-menu]', el).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const c = find(b.dataset.menu);
      const editable = ['draft', 'scheduled'].includes(c.status);
      kebab(b, [
        { label: 'View report', icon: 'chart', run: () => report(c.id) },
        editable && { label: 'Edit', icon: 'pencil', run: () => editCampaign(c) },
        { label: 'Duplicate', icon: 'layers', run: () => editCampaign({ ...c, id: null, name: c.name + ' (copy)', scheduledAt: null }) },
        c.status !== 'sending' && { label: 'Delete', icon: 'trash', danger: true, run: () => remove(c) },
      ]);
    });
    if (list.some((c) => c.status === 'sending')) setTimeout(() => { if ($('#clist') && location.hash.startsWith('#/campaigns')) load(); }, 4000);
  }

  async function toggle(c, btn) {
    try {
      if (isOn(c)) {
        await api(`/api/campaigns/${c.id}`, { method: 'PUT', body: { action: 'deactivate' } });
        toast(c.status === 'sending' ? 'Campaign paused.' : 'Campaign deactivated — it will not be sent.');
      } else {
        const future = c.scheduledAt && Date.parse(c.scheduledAt) > Date.now();
        if (!future && !(await confirmBox({ title: c.status === 'paused' ? 'Resume sending?' : 'Send now?', body: `<b>${esc(c.content?.name || '')}</b> will be sent now to <b>${num(c.audience?.windowOpen || 0)}</b> people of “${esc(c.audience?.name || '')}” who can receive messages.`, confirm: 'Send now' }))) return;
        btn.disabled = true;
        await api(`/api/campaigns/${c.id}`, { method: 'PUT', body: { action: 'activate' } });
        toast(future ? `Scheduled for ${esc(dateTime(c.scheduledAt))}.` : 'Sending started.');
      }
    } catch (e) { toast(esc(e.message), false); }
    load();
  }
  async function remove(c) {
    if (!(await confirmBox({ title: 'Delete campaign?', body: `<b>${esc(c.name)}</b> and its report will be removed. Messages already sent are not affected.`, confirm: 'Delete', danger: true }))) return;
    try { await api(`/api/campaigns/${c.id}`, { method: 'DELETE' }); toast('Campaign deleted.'); } catch (e) { toast(esc(e.message), false); }
    load();
  }

  // Report modal: content preview (as it looks in Direct) + numbers + who received it
  async function report(id) {
    const d = dialog(`<div class="row" style="margin-bottom:6px"><h3 style="margin:0;flex:1" id="rp-t">Campaign</h3><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div><div id="rp">${skel(260)}</div>`, 'big-modal wide');
    try {
      const c = await api(`/api/campaigns/${id}`);
      const [sl, sc] = CSTATUS[c.status] || [titleCase(c.status), 'grey'];
      const st = c.stats;
      $('#rp-t', d.el).textContent = c.name;
      $('#rp', d.el).innerHTML = `<p class="sub" style="margin:0 0 16px"><span class="chip ${sc}"><i></i>${sl}</span> · ${esc(c.audience ? audName(c.audience) : '')} · ${c.scheduledAt ? 'start ' + esc(dateTime(c.scheduledAt)) : c.startedAt ? 'started ' + esc(dateTime(c.startedAt)) : 'not scheduled'}</p>
        <div class="rp-grid">
          <div class="phone"><div class="phone-h">${avatar(S.me.user, 26)}<b>@${esc(S.me.user.username)}</b></div><div class="msgs">${c.content ? c.content.messages.map(msgPreview).join('') : '<span class="muted">Content deleted</span>'}</div></div>
          <div>
            <div class="camp-stats"><div><b>${num(st.eligible)}</b><small>Eligible</small></div><div><b>${num(st.sent)}</b><small>Sent</small></div><div><b>${num(st.skipped)}</b><small>Outside 24h</small></div><div><b>${num(st.failed)}</b><small>Failed</small></div></div>
            ${c.error ? `<div class="err-box" style="margin-top:10px;padding:8px 10px">${esc(c.error)}</div>` : ''}
            <h4 class="rp-h">People</h4>
            ${c.recent.length ? `<ul class="plain">${c.recent.map((r) => `<li><span class="chip ${r.ok ? 'green' : r.skipped ? 'grey' : 'red'}"><i></i>${r.ok ? 'Sent' : r.skipped ? 'Skipped' : r.partial ? 'Partial' : 'Failed'}</span><b>${esc(r.username ? '@' + r.username : r.id)}</b><span class="muted">${esc(dateTime(r.at))}${r.error ? ' · ' + esc(r.error) : ''}</span></li>`).join('')}</ul>` : `<p class="sub">Nothing sent yet. ${c.audience ? `${num(c.audience.windowOpen)} of ${num(c.audience.size)} people can receive it now.` : ''}</p>`}
          </div>
        </div>`;
    } catch (e) { $('#rp', d.el).innerHTML = errBox(e); }
  }

  // New / edit campaign — 2 simple steps: 1 who gets it · 2 what to send (+ send now / schedule)
  async function editCampaign(c = null) {
    let audiences = await api('/api/audiences').catch(() => []);
    const w = {
      audienceId: c?.audienceId || qs.get('audience') || null,
      at: c?.scheduledAt || null, scheduling: !!c?.scheduledAt,
      name: c?.name || '',
      messages: (c?.content?.messages || [{ type: 'text', text: '' }]).map((m) => ({ ...m })),
    };
    let step = 1, ed = null;
    const local = (iso) => (iso ? new Date(Date.parse(iso) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
    const d = dialog(`<div class="wz"><div class="wz-main">
        <div class="wz-top"><div><span class="eyebrow">${c?.id ? 'Edit campaign' : 'New campaign'} · step <span id="sc-n">1</span> of 2</span><h3 id="sc-t">Who gets it?</h3></div><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div>
        <div class="wz-body" id="sc"></div><div class="wz-foot" id="sc-act"></div>
      </div><aside class="wz-side" id="sc-side"></aside></div>`, 'wz-modal simple');
    const aud = () => audiences.find((a) => a.id === w.audienceId);
    const side = () => { const a = aud(); $('#sc-side', d.el).innerHTML = phonePreview(ed ? ed.filled() : w.messages, { note: a ? `Goes to <b>${num(a.windowOpen)}</b> ${a.windowOpen === 1 ? 'person' : 'people'}` : '' }); };
    // refresh the conversation list in the background, then update the numbers
    autoSync().then(async (did) => { if (did) { audiences = await api('/api/audiences').catch(() => audiences); if (step === 1) paint(); } });

    function paint() {
      $('#sc-n', d.el).textContent = step;
      $('#sc-t', d.el).textContent = step === 1 ? 'Who gets it?' : 'What do you want to send?';
      const box = $('#sc', d.el), act = $('#sc-act', d.el);
      if (step === 1) {
        if (!w.audienceId && audiences[0]) w.audienceId = audiences[0].id;
        box.innerHTML = `<div class="aud-cards">${audiences.map((a) => `<button type="button" class="ac ${a.id === w.audienceId ? 'on' : ''}" data-a="${esc(a.id)}"><span class="ac-ic">${ic(a.type === 'all_dm' ? 'send' : a.type === 'list' ? 'users' : 'target')}</span><b>${esc(a.type === 'all_dm' ? 'Everyone who messaged me' : a.name)}</b><span class="ac-n"><strong>${num(a.windowOpen)}</strong> ${a.windowOpen === 1 ? 'person receives' : 'people receive'}</span><i class="ac-check">${ic('check')}</i></button>`).join('')}
          <button type="button" class="ac new" id="sc-new"><span class="ac-ic">${ic('plus')}</span><b>New audience</b><span class="ac-n">Spreadsheet or choose people</span></button></div>
          <p class="hint">${ic('info')}Instagram only delivers to people who messaged you in the last 24 hours — the number on each card already counts that.</p>`;
        $$('[data-a]', box).forEach((b) => b.onclick = () => { w.audienceId = b.dataset.a; paint(); });
        $('#sc-new', box).onclick = () => newAudience(async (a) => { audiences = await api('/api/audiences'); w.audienceId = a.id; paint(); });
        act.innerHTML = `<span class="spacer"></span><button class="btn big" id="sc-next" ${aud() ? '' : 'disabled'}>Next ${ic('arrow')}</button>`;
        $('#sc-next', act).onclick = () => { step = 2; paint(); };
      }
      if (step === 2) {
        const a = aud();
        box.innerHTML = `<div id="sc-ed"></div>
          <div class="sched ${w.scheduling ? 'on' : ''}">${w.scheduling ? `<label>${ic('calendar')}Send on <input type="datetime-local" id="sc-at" value="${esc(local(w.at))}"></label><button type="button" class="link" id="sc-now">Send now instead</button>` : `<button type="button" class="link" id="sc-later">${ic('clock')}Schedule for later</button>`}</div>`;
        ed = messageEditor($('#sc-ed', box), w.messages, { onChange: side, pace: () => null });
        const later = $('#sc-later', box); if (later) later.onclick = () => { w.scheduling = true; if (!w.at) { const t = new Date(Date.now() + 3600e3); t.setMinutes(0, 0, 0); w.at = t.toISOString(); } paint(); };
        const now = $('#sc-now', box); if (now) now.onclick = () => { w.scheduling = false; paint(); };
        const atIn = $('#sc-at', box); if (atIn) atIn.onchange = (e) => { w.at = e.target.value ? new Date(e.target.value).toISOString() : null; };
        const n = a?.windowOpen || 0;
        act.innerHTML = `<button class="btn ghost" id="sc-back">${ic('reply')}Back</button><span class="spacer"></span><button class="btn big send" id="sc-go">${w.scheduling ? `${ic('calendar')}Schedule` : `${ic('send')}Send to ${num(n)} ${n === 1 ? 'person' : 'people'}`}</button>`;
        $('#sc-back', act).onclick = () => { step = 1; paint(); };
        $('#sc-go', act).onclick = async (e) => {
          if (ed.busy()) return toast('Wait for the upload to finish.', false);
          const msgs = ed.filled();
          if (!msgs.length) return toast('Write a message or add a photo.', false);
          if (w.scheduling && (!w.at || Date.parse(w.at) < Date.now())) return toast('Choose a future date and time.', false);
          if (!w.scheduling && !n) return toast('Nobody in this audience can receive messages right now. Choose another audience or schedule for later.', false);
          const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spin light"></span>${w.scheduling ? 'Scheduling…' : 'Sending…'}`;
          const stamp = new Date().toLocaleString(loc(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
          const body = { name: w.name || `Campaign · ${stamp}`, audienceId: w.audienceId, messages: msgs, msgDelaySec: 1, personDelaySec: 2, scheduledAt: w.scheduling ? w.at : null, start: w.scheduling ? null : 'now' };
          try {
            const r = await api(c?.id ? `/api/campaigns/${c.id}` : '/api/campaigns', { method: c?.id ? 'PUT' : 'POST', body });
            d.close();
            if (r.warning) toast(esc(r.warning), false);
            else toast(w.scheduling ? `Scheduled for ${esc(dateTime(w.at))}.` : `Sending to ${num(n)} ${n === 1 ? 'person' : 'people'}…`);
            if (location.hash.includes('?')) history.replaceState(null, '', '#/campaigns');
            load();
          } catch (err) { toast(esc(err.message), false); btn.disabled = false; paint(); }
        };
        setTimeout(() => $('[data-t]', box)?.focus(), 50);
      }
      side();
    }
    paint();
  }
  load();
  if (qs.get('new')) editCampaign();
}

// ---------------------------------------------------------------- Live (manual stream key, looped media)
const LSTATUS = { draft: ['Off', 'grey'], scheduled: ['Scheduled', 'blue'], live: ['Live now', 'red'], ended: ['Ended', 'green'], stopped: ['Stopped', 'grey'], failed: ['Failed', 'red'] };
const fmtSpan = (a, b) => { const m = Math.round((Date.parse(b) - Date.parse(a)) / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'min' : ''}`; };
function livePreview(media, { sec = 10, status = '' } = {}) {
  const first = media.find((m) => m.url);
  return `<div class="device live-dev"><div class="device-top"><span class="notch"></span></div>
    <div class="live-screen">${first ? (first.type === 'video' ? `<video src="${esc(first.url)}" muted autoplay loop playsinline></video>` : `<img src="${esc(first.url)}" alt="">`) : `<div class="device-empty">${ic('live')}<span>The image or video of the live appears here</span></div>`}
      <div class="live-top">${avatar(S.me.user, 26)}<b>${esc(S.me.user.username)}</b><span class="live-badge ${status === 'live' ? 'on' : ''}">LIVE</span></div>
      ${media.length > 1 ? `<div class="live-dots">${media.map((m, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
    </div></div>${media.length > 1 ? `<p class="device-note">${media.length} items in a loop · ${media.some((m) => m.type === 'image') ? `${sec}s per image` : 'videos play in a loop'}</p>` : first ? '<p class="device-note">Plays in a loop until the end time</p>' : ''}`;
}

async function viewLives() {
  const el = shell('lives', 'Live');
  if (!can('live')) return lockedView(el, 'Live is on the Pro plan', 'Stream an image or video in a loop to an Instagram live, from start to end time. Upgrade to Pro to use Live.', 'pro');
  caption('LIVE', '', 'Lives are streamed from the panel with the stream key generated in Instagram. The Instagram API itself cannot start a live.');
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  el.innerHTML = head('Broadcast', 'Live', 'Stream an image or video in a loop to an Instagram live, from start to end time', `<button class="btn sm" id="new">${ic('plus')}New live</button>`)
    + `<p class="note">${ic('info')}Instagram does not allow apps to start lives: you generate the stream key in Instagram and click “Go live” there once the stream starts. Looping pre-recorded content as live may go against Instagram's rules — use it carefully.</p>
      <section class="card flush" id="llist">${skel(200)}</section>`;
  $('#new', el).onclick = () => editLive();

  async function load() {
    let list;
    try { list = await api('/api/lives'); } catch (e) { $('#llist', el).innerHTML = errBox(e); return; }
    if (!list.length) {
      $('#llist', el).innerHTML = `<div class="empty"><span class="empty-ic">${ic('live')}</span><b>No lives yet</b>Schedule a live with a start and end time and the image or video that should play.<div style="margin-top:16px"><button class="btn" id="new2">${ic('plus')}New live</button></div></div>`;
      $('#new2', el).onclick = () => editLive();
      return;
    }
    $('#llist', el).innerHTML = simpleList(['Live', 'Status', 'Active'], list.map((l) => { const [sl, sc] = LSTATUS[l.status] || [titleCase(l.status), 'grey']; return {
      id: l.id, name: l.name, sub: esc(dateTime(l.startAt)),
      media: `<span class="live-th">${l.media[0] ? (l.media[0].type === 'video' ? `<video src="${esc(l.media[0].url)}" muted preload="metadata"></video>` : `<img src="${esc(l.media[0].url)}" alt="">`) : ''}</span>`,
      info: `<span class="chip ${sc} ${l.status === 'live' ? 'pulse' : ''}"><i></i>${sl}</span>${l.hasKey ? '' : '<span class="sl-res ko-t">no stream key</span>'}`,
      on: ['scheduled', 'live'].includes(l.status), toggle: l.status !== 'ended',
    }; }));
    const find = (id) => list.find((l) => l.id === id);
    $$('[data-open]', el).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('button')) details(tr.dataset.open); }; tr.onkeydown = (e) => { if (e.key === 'Enter' && !e.target.closest('button')) details(tr.dataset.open); }; });
    $$('[data-toggle]', el).forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const l = find(b.dataset.toggle);
      try {
        if (l.status === 'live') { if (!(await confirmBox({ title: 'Stop the live now?', body: 'The stream to Instagram stops immediately.', confirm: 'Stop live', danger: true }))) return; await api(`/api/lives/${l.id}`, { method: 'PUT', body: { action: 'stop' } }); toast('Live stopped.'); }
        else if (l.status === 'scheduled') { await api(`/api/lives/${l.id}`, { method: 'PUT', body: { action: 'deactivate' } }); toast('Live turned off — it will not start.'); }
        else { await api(`/api/lives/${l.id}`, { method: 'PUT', body: { action: 'activate' } }); toast(Date.parse(l.startAt) <= Date.now() ? 'Starting the stream…' : `Scheduled for ${esc(dateTime(l.startAt))}.`); }
      } catch (err) { toast(esc(err.message), false); }
      load();
    });
    $$('[data-menu]', el).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const l = find(b.dataset.menu);
      kebab(b, [
        { label: 'Details', icon: 'chart', run: () => details(l.id) },
        l.status !== 'live' && { label: 'Edit', icon: 'pencil', run: () => editLive(l) },
        { label: 'Duplicate', icon: 'layers', run: () => editLive({ ...l, id: null, name: l.name + ' (copy)', status: 'draft' }) },
        { label: 'Delete', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox({ title: 'Delete live?', body: `<b>${esc(l.name)}</b> will be removed${l.status === 'live' ? ' and the stream stops now' : ''}.`, confirm: 'Delete', danger: true }))) return; await api(`/api/lives/${l.id}`, { method: 'DELETE' }); toast('Live deleted.'); load(); } },
      ]);
    });
    if (list.some((l) => ['live', 'scheduled'].includes(l.status))) setTimeout(() => { if ($('#llist') && location.hash.startsWith('#/lives')) load(); }, 10000);
  }

  async function details(id) {
    const d = dialog(`<div class="row" style="margin-bottom:6px"><h3 style="margin:0;flex:1" id="lv-t">Live</h3><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div><div id="lv">${skel(260)}</div>`, 'big-modal wide');
    try {
      const l = await api(`/api/lives/${id}`);
      const [sl, sc] = LSTATUS[l.status] || [titleCase(l.status), 'grey'];
      $('#lv-t', d.el).textContent = l.name;
      $('#lv', d.el).innerHTML = `<p class="sub" style="margin:0 0 16px"><span class="chip ${sc} ${l.status === 'live' ? 'pulse' : ''}"><i></i>${sl}</span> · ${esc(dateTime(l.startAt))} → ${esc(dateTime(l.endAt))} (${esc(fmtSpan(l.startAt, l.endAt))})</p>
        <div class="rp-grid"><div>${livePreview(l.media, { sec: l.imageSeconds, status: l.status })}</div>
          <div><div class="rv-card">
            <div class="rv"><span class="rv-ic">${ic('link')}</span><div class="rv-b"><small>Stream server</small><b>${esc(l.rtmpHost || 'Not set')}</b><span>Key ${l.hasKey ? 'saved (hidden)' : 'missing'}</span></div></div>
            <div class="rv"><span class="rv-ic">${ic('image')}</span><div class="rv-b"><small>Content</small><b>${l.media.length} item${l.media.length === 1 ? '' : 's'}</b><span>${l.media.some((m) => m.type === 'image') ? `${l.imageSeconds}s per image · ` : ''}loops until the end</span></div></div>
            ${l.stats ? `<div class="rv"><span class="rv-ic">${ic('pulse')}</span><div class="rv-b"><small>Stream</small><b class="mono" style="font-size:12px">${esc(l.stats)}</b></div></div>` : ''}
          </div>
          ${l.error ? `<div class="err-box" style="margin-top:12px">${esc(l.error)}</div>` : ''}
          <h4 class="rp-h">Activity</h4>${l.log.length ? `<ul class="plain mono" style="font-size:11.5px">${l.log.slice().reverse().map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="sub">Nothing yet.</p>'}</div></div>`;
    } catch (e) { $('#lv', d.el).innerHTML = errBox(e); }
  }

  // Wizard: 1 when · 2 content · 3 stream key & review
  async function editLive(l = null) {
    const local = (iso) => (iso ? new Date(Date.parse(iso) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
    const t0 = new Date(Date.now() + 3600e3); t0.setMinutes(0, 0, 0);
    const w = { name: l?.name || '', startAt: l?.startAt && Date.parse(l.startAt) > Date.now() ? l.startAt : t0.toISOString(), mins: l ? Math.round((Date.parse(l.endAt) - Date.parse(l.startAt)) / 60000) : 60, media: (l?.media || []).map((m) => ({ ...m })), imageSeconds: l?.imageSeconds || 10, rtmpUrl: l?.rtmpUrl || '', streamKey: '' };
    let step = 1;
    const d = dialog(`<div class="wz"><div class="wz-main">
        <div class="wz-top"><div><span class="eyebrow">${l?.id ? 'Edit live' : 'New live'}</span><h3 id="lw-title">When is the live?</h3></div><button class="btn ghost sm" data-close aria-label="Close">${ic('x')}</button></div>
        <ol class="wz-steps">${['When', 'Content', 'Stream key'].map((x, i) => `<li data-s="${i + 1}"><span>${i + 1}</span>${x}</li>`).join('')}</ol>
        <div class="wz-body" id="lw"></div><div class="wz-foot" id="lw-act"></div>
      </div><aside class="wz-side" id="lw-side"></aside></div>`, 'wz-modal');
    const endAt = () => new Date(Date.parse(w.startAt) + w.mins * 60000).toISOString();
    const side = () => { $('#lw-side', d.el).innerHTML = livePreview(w.media, { sec: w.imageSeconds }); };
    const go = (n) => { step = n; paint(); };
    const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.multiple = true; fileIn.accept = 'image/jpeg,image/png,video/mp4,video/quicktime'; fileIn.hidden = true; d.el.append(fileIn);
    async function addFiles(files) {
      for (const f of files) {
        if (w.media.length >= 20) { toast('Up to 20 items.', false); break; }
        const type = f.type.startsWith('video/') ? 'video' : 'image';
        const m = { type, uploading: true, name: f.name }; w.media.push(m); paint();
        try {
          let blob = f, ct = f.type;
          if (type === 'image' && !['image/jpeg', 'image/png'].includes(ct)) { blob = (await toJpeg(f, true)).blob; ct = 'image/jpeg'; }
          const res = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': ct }, body: blob });
          const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || 'Upload failed');
          m.url = j.url;
        } catch (err) { toast(esc(err.message), false); w.media.splice(w.media.indexOf(m), 1); }
        m.uploading = false; paint();
      }
    }
    fileIn.onchange = () => { addFiles([...fileIn.files]); fileIn.value = ''; };

    function paint() {
      $$('.wz-steps li', d.el).forEach((li) => { const n = +li.dataset.s; li.className = n === step ? 'on' : n < step ? 'done' : ''; });
      $('#lw-title', d.el).textContent = ['When is the live?', 'What plays during the live?', 'Connect to Instagram'][step - 1];
      const box = $('#lw', d.el), act = $('#lw-act', d.el);
      if (step === 1) {
        box.innerHTML = `<input class="title-in" id="lw-name" maxlength="80" value="${esc(w.name)}" placeholder="Live title — e.g. Black Friday live" aria-label="Live title">
          <section class="wz-sec"><div class="wz-sec-h"><h4>Start</h4></div><input type="datetime-local" id="lw-start" value="${esc(local(w.startAt))}"></section>
          <section class="wz-sec"><div class="wz-sec-h"><h4>Duration</h4><span class="eta">${ic('clock')}Ends ${esc(dateTime(endAt()))}</span></div>
            <div class="dur">${[15, 30, 60, 120, 240].map((m) => `<button type="button" data-m="${m}" aria-pressed="${w.mins === m}">${m < 60 ? m + ' min' : m / 60 + ' h'}</button>`).join('')}<label class="dur-c"><input type="number" id="lw-mins" min="5" max="240" value="${w.mins}"> min</label></div>
            <small class="sub">Instagram lives last up to 4 hours.</small></section>`;
        $('#lw-name', box).oninput = (e) => { w.name = e.target.value; };
        $('#lw-start', box).onchange = (e) => { if (e.target.value) { w.startAt = new Date(e.target.value).toISOString(); paint(); } };
        $$('[data-m]', box).forEach((b) => b.onclick = () => { w.mins = +b.dataset.m; paint(); });
        $('#lw-mins', box).onchange = (e) => { w.mins = Math.min(240, Math.max(5, +e.target.value || 60)); paint(); };
        if (!w.name) setTimeout(() => $('#lw-name', box)?.focus(), 50);
        act.innerHTML = `<span class="spacer"></span><button class="btn ghost" data-close>Cancel</button><button class="btn" id="lw-next">Continue ${ic('arrow')}</button>`;
        $('#lw-next', act).onclick = () => { if (!w.name.trim()) return toast('Give the live a title.', false); if (Date.parse(endAt()) <= Date.now()) return toast('The live must end in the future.', false); go(2); };
      }
      if (step === 2) {
        box.innerHTML = `<section class="wz-sec"><div class="wz-sec-h"><h4>Images and videos</h4><span class="eta">${ic('refresh')}Plays in a loop</span></div>
            <div class="lmedia">${w.media.map((m, i) => `<div class="lm">${m.uploading ? '<span class="spin"></span>' : m.type === 'video' ? `<video src="${esc(m.url)}" muted preload="metadata"></video><span class="lm-t">${ic('film')}</span>` : `<img src="${esc(m.url)}" alt="">`}<span class="lm-n">${i + 1}</span><button type="button" data-rm="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}
              <button type="button" class="lm add" id="lw-add">${ic('plus')}<span>Add</span></button></div>
            <div class="mc-drop" id="lw-drop" style="width:100%;margin:12px 0 0">${ic('share')}<b>Drop images or videos here</b><small>JPG, PNG, MP4 or MOV · shown in 9:16 (vertical)</small></div></section>
          ${w.media.some((m) => m.type === 'image') && !w.media.some((m) => m.type === 'video') ? `<section class="wz-sec"><div class="wz-sec-h"><h4>Time per image</h4></div><div class="stepper" style="max-width:320px"><span>Each image</span><div><button type="button" data-s="-1" aria-label="Less">−</button><output>${w.imageSeconds}s</output><button type="button" data-s="1" aria-label="More">+</button></div></div></section>` : ''}
          ${w.media.some((m) => m.type === 'video') ? `<p class="note">${ic('info')}When there is a video, the first video plays in a loop for the whole live.</p>` : ''}`;
        $('#lw-add', box).onclick = () => fileIn.click();
        const dz = $('#lw-drop', box); dz.onclick = () => fileIn.click(); dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over'); dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); addFiles([...e.dataTransfer.files]); };
        $$('[data-rm]', box).forEach((b) => b.onclick = () => { w.media.splice(+b.dataset.rm, 1); paint(); });
        $$('[data-s]', box).forEach((b) => b.onclick = () => { const st = [3, 5, 10, 15, 20, 30, 60, 120, 300]; const i = Math.max(0, st.indexOf(w.imageSeconds)); w.imageSeconds = st[Math.min(st.length - 1, Math.max(0, i + +b.dataset.s))]; paint(); });
        act.innerHTML = `<button class="btn ghost" id="lw-back">${ic('reply')}Back</button><span class="spacer"></span><button class="btn" id="lw-next">Continue ${ic('arrow')}</button>`;
        $('#lw-back', act).onclick = () => go(1);
        $('#lw-next', act).onclick = () => { if (w.media.some((m) => m.uploading)) return toast('Wait for the upload to finish.', false); if (!w.media.length) return toast('Add at least one image or video.', false); go(3); };
      }
      if (step === 3) {
        box.innerHTML = `<ol class="howto">
            <li>On a computer, open <a href="https://www.instagram.com/" target="_blank" rel="noopener">instagram.com</a> with <b>@${esc(S.me.user.username)}</b> → <b>Create</b> → <b>Live video</b>.</li>
            <li>Give it a title and copy the <b>Stream URL</b> and the <b>Stream key</b> shown there.</li>
            <li>Paste them below. A new key is generated for each live — do it close to the start time.</li>
            <li>When the stream starts (${esc(dateTime(w.startAt))}), go back to Instagram and click <b>Go live</b>.</li></ol>
          <section class="wz-sec"><label class="field"><span>Stream URL</span><input type="url" id="lw-url" value="${esc(w.rtmpUrl)}" placeholder="rtmps://edgetee-upload-….fbcdn.net:443/rtmp/" autocomplete="off" spellcheck="false"></label>
            <label class="field"><span>Stream key ${l?.hasKey ? '<small style="display:inline;font-weight:400">(saved — leave empty to keep it)</small>' : ''}</span><input type="password" id="lw-key" placeholder="${l?.hasKey ? '•••••••• saved' : 'Paste the stream key'}" autocomplete="off" spellcheck="false"></label>
            <p class="note" style="margin:0">${ic('lock')}The key is stored encrypted and never shown again or written to logs.</p></section>
          <div class="rv-card">
            <div class="rv"><span class="rv-ic">${ic('live')}</span><div class="rv-b"><small>Live</small><b>${esc(w.name)}</b></div><button class="link" data-go="1">Edit</button></div>
            <div class="rv"><span class="rv-ic">${ic('calendar')}</span><div class="rv-b"><small>When</small><b>${esc(dateTime(w.startAt))} → ${esc(new Date(endAt()).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }))}</b><span>${esc(fmtSpan(w.startAt, endAt()))}</span></div><button class="link" data-go="1">Edit</button></div>
            <div class="rv"><span class="rv-ic">${ic('image')}</span><div class="rv-b"><small>Content</small><b>${w.media.length} item${w.media.length === 1 ? '' : 's'}</b><span>Loops until the end</span></div><button class="link" data-go="2">Edit</button></div>
          </div>`;
        $('#lw-url', box).oninput = (e) => { w.rtmpUrl = e.target.value.trim(); };
        $('#lw-key', box).oninput = (e) => { w.streamKey = e.target.value.trim(); };
        $$('[data-go]', box).forEach((b) => b.onclick = () => go(+b.dataset.go));
        act.innerHTML = `<button class="btn ghost" id="lw-back">${ic('reply')}Back</button><span class="spacer"></span><button class="btn ghost" id="lw-draft">Save as off</button><button class="btn big" id="lw-go">${ic('calendar')}Schedule live</button>`;
        $('#lw-back', act).onclick = () => go(2);
        const save = async (activate) => {
          const body = { name: w.name, startAt: w.startAt, endAt: endAt(), media: w.media.filter((m) => m.url), imageSeconds: w.imageSeconds, rtmpUrl: w.rtmpUrl, streamKey: w.streamKey, activate };
          if (activate && (!w.rtmpUrl || (!w.streamKey && !l?.hasKey))) return toast('Paste the stream URL and key from Instagram, or save it as off and add them later.', false);
          try { await api(l?.id ? `/api/lives/${l.id}` : '/api/lives', { method: l?.id ? 'PUT' : 'POST', body }); d.close(); toast(activate ? `Live scheduled for ${esc(dateTime(w.startAt))}.` : 'Live saved (off).'); if (location.hash.includes('?')) history.replaceState(null, '', '#/lives'); load(); } catch (err) { toast(esc(err.message), false); }
        };
        $('#lw-go', act).onclick = () => save(true);
        $('#lw-draft', act).onclick = () => save(false);
      }
      side();
    }
    paint();
  }
  load();
  if (qs.get('new')) editLive();
}

// ---------------------------------------------------------------- API health
async function viewHealth() {
  const el = shell('health', 'API health');
  caption('', 'Instagram API', 'Every Instagram API call is logged with endpoint, status, error code and fbtrace_id (never tokens).');
  el.innerHTML = head('Reliability', 'API health', 'Instagram API calls made by this server. Tokens are never logged.', `<button class="btn ghost sm" id="refresh">${ic('refresh')}Refresh</button>`) + `<div id="h">${skel(300)}</div>`;
  $('#refresh', el).onclick = viewHealth;
  const h = await api('/api/health');
  const max = Math.max(...h.days.map((d) => d.total), 1);
  const rateColor = h.last500.errorRate <= 5 ? 'green' : h.last500.errorRate <= 15 ? 'amber' : 'red';
  $('#h', el).innerHTML = `
    <div class="kpis">
      <div class="kpi"><div class="k">Calls · last 15 days${ic('pulse')}</div><strong>${num(h.total15d)}</strong><small>${num(h.success15d)} successful</small></div>
      <div class="kpi"><div class="k">Success rate · last 500${ic('check')}</div><strong>${h.last500.total ? (100 - h.last500.errorRate).toFixed(1) + '%' : '—'}</strong><small>${num(h.last500.ok)} of ${num(h.last500.total)} calls</small></div>
      <div class="kpi"><div class="k">Error rate · last 500${ic('info')}</div><strong>${h.last500.errorRate}%</strong><small><span class="chip ${rateColor}"><i></i>${rateColor === 'green' ? 'Healthy' : rateColor === 'amber' ? 'Watch' : 'Too high'}</span></small></div>
      <div class="kpi"><div class="k">Endpoints used${ic('link')}</div><strong>${h.endpoints.length}</strong><small>Last 15 days</small></div>
    </div>
    <div class="grid g2">
      <section class="card"><div class="card-head"><div><h2>Daily volume</h2><p class="sub">Successful vs failed calls per day</p></div><div class="legend"><span><i style="background:#CFE0FD"></i>Calls</span><span><i style="background:var(--red-dot)"></i>Errors</span></div></div>
        <div style="display:flex;gap:6px;align-items:flex-end;height:150px">${h.days.map((d) => `<div title="${d.day}: ${d.total} calls, ${d.errors} errors" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%"><i style="display:block;height:${((d.total - d.errors) / max) * 100}%;background:#CFE0FD;border-radius:4px 4px 0 0;min-height:${d.total ? 2 : 0}px"></i><i style="display:block;height:${(d.errors / max) * 100}%;background:var(--red-dot)"></i></div>`).join('')}</div>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#9CA3AF;margin-top:8px"><span>${h.days[0].day}</span><span>${h.days[h.days.length - 1].day}</span></div></section>
      <section class="card"><div class="card-head"><div><h2>Errors by cause</h2><p class="sub">Grouped by code, subcode and endpoint · last 500 calls</p></div></div>
        ${h.errorGroups.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Code</th><th>Endpoint</th><th class="num">Count</th></tr></thead><tbody>${h.errorGroups.slice(0, 8).map((g) => `<tr><td><b class="mono">${esc(g.code)}${g.subcode ? '/' + esc(g.subcode) : ''}</b></td><td class="nm"><b class="mono" style="font-weight:500">${esc(g.endpoint)}</b><small title="${esc(g.message)}">${esc(String(g.message || '').slice(0, 70))}</small></td><td class="num">${g.count}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><b>No errors</b>All recent calls succeeded.</div>`}</section>
    </div>
    <section class="card" style="margin-top:20px"><div class="card-head"><div><h2>Endpoints</h2><p class="sub">Last 15 days</p></div></div>
      ${h.endpoints.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Endpoint</th><th>Permission</th><th class="num">Calls</th><th class="num">Errors</th><th class="num">Avg. latency</th></tr></thead><tbody>${h.endpoints.map((e) => `<tr><td class="mono">${esc(e.endpoint)}</td><td>${e.permission ? perm(e.permission) : ''}</td><td class="num">${num(e.total)}</td><td class="num">${num(e.errors)}</td><td class="num">${num(e.avgMs)} ms</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No calls yet</b></div>'}</section>
    <section class="card" style="margin-top:20px"><div class="card-head"><div><h2>Recent calls</h2><p class="sub">Latest 60</p></div></div>
      ${h.recent.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Request</th><th>HTTP</th><th>Result</th><th>fbtrace_id</th><th class="num">ms</th></tr></thead><tbody>${h.recent.map((c) => `<tr><td>${dateTime(c.ts)}</td><td class="mono">${esc(c.method)} ${esc(c.endpoint)}</td><td>${esc(c.status)}</td><td>${c.ok ? '<span class="chip green"><i></i>OK</span>' : `<span class="chip red" title="${esc(c.message)}"><i></i>Error ${esc(c.code)}${c.subcode ? '/' + esc(c.subcode) : ''}</span>`}</td><td class="mono">${esc(c.fbtrace_id || '—')}</td><td class="num">${num(c.ms)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No calls yet</b></div>'}</section>`;
}

// ---------------------------------------------------------------- settings
async function viewSettings() {
  const el = shell('settings', 'Settings');
  const u = S.me.user || {};
  caption('', 'Account', 'The user can see the granted permissions, switch accounts, disconnect, or delete all stored data at any time.');
  const granted = new Set(u.grantedScopes || []);
  const mb = S.me.member;
  el.innerHTML = head('Account', 'Settings', 'Your account, Instagram connection, permissions and data') + `
    <section class="card member-card" style="margin-bottom:18px"><div class="row" style="flex-wrap:wrap;gap:18px"><span class="avatar" style="width:52px;height:52px;font-size:16px">${initials(mb.name)}</span>
      <div style="flex:1;min-width:200px"><b style="font-size:16px">${esc(mb.name)}</b><div class="muted" style="font-size:12.5px">${esc(mb.email)} · ${esc(maskPhone(mb.phone || ''))} · ${esc(mb.doc || '')}</div></div>
      <div class="plan-pill"><small>Plan</small><b>${esc(mb.plan?.name || '—')}</b>${mb.plan ? `<span class="chip ${mb.planStatus === 'active' ? 'green' : 'amber'}"><i></i>${mb.planStatus === 'active' ? 'Active' : 'Payment pending'}</span>` : ''}</div>
      <a class="btn ghost sm" href="#/signup?plan">Change plan</a><button class="btn ghost sm" id="logout2">${ic('logout')}Log out</button></div></section>`
    + `
    <div class="grid g2">
      <section class="card"><div class="card-head"><div style="display:flex;gap:12px;align-items:center">${obj('gear', 40)}<div><h2>Granted permissions</h2><p class="sub">Granted when you authorized the app (debug_token)</p></div></div><a class="btn ghost sm" href="/auth/instagram" data-reconnect>${ic('refresh')}Update access on Instagram</a></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Permission</th><th>Status</th></tr></thead><tbody>${S.me.scopes.map((p) => `<tr><td>${perm(p)}</td><td><span class="chip ${granted.has(p) ? 'green' : 'grey'}"><i></i>${granted.has(p) ? 'Granted' : 'Not granted'}</span></td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><div class="card-head"><div><h2>Instagram connection</h2></div><span class="chip ${S.me.connected ? 'green' : 'red'}"><i></i>${S.me.connected ? 'Connected' : 'Disconnected'}</span></div>
        <div class="row" style="margin-bottom:16px">${avatar(u, 48)}<div><b>@${esc(u.username)}</b><div class="muted mono">Instagram account ID ${esc(u.id)}</div></div></div>
        <dl class="kv"><dt>Account type</dt><dd>${esc(titleCase(u.accountType || ''))}</dd><dt>Connected</dt><dd>${dateTime(u.connectedAt)}</dd><dt>Token</dt><dd>System-user access token${u.tokenExpiresAt ? ' · expires ' + dateTime(u.tokenExpiresAt) : ' · does not expire'}</dd><dt>Login method</dt><dd>Unified Login (Facebook Login for Business)</dd><dt>Graph API</dt><dd>${esc(S.me.graphVersion)}</dd></dl>
        <div class="row" style="margin-top:20px"><button class="btn ghost" id="logout">${ic('logout')}Log out</button><button class="btn danger" id="delete">${ic('trash')}Disconnect and delete my data</button></div>
      </section>
    </div>
    <section class="card" style="margin-top:20px"><div class="card-head"><div><h2>Connected accounts <span class="chip grey" style="margin-left:6px">${S.me.accounts.length}</span></h2><p class="sub">Instagram professional accounts in this session</p></div><a class="btn ghost sm" href="/auth/instagram">${ic('plus')}Connect another account</a></div>
      <div class="pick-list">${S.me.accounts.map((a) => `<button class="pick" data-acc="${esc(a.id)}" aria-pressed="${a.id === u.id}"><span class="ic">${a.picture ? `<img src="${esc(a.picture)}" alt="">` : ic('user')}</span><span class="meta"><b>@${esc(a.username)}</b><small>${esc(titleCase(a.accountType || ''))}${a.tokenInvalid ? ' · reconnect needed' : ''}</small></span><span class="check">${ic('check')}</span></button>`).join('')}</div></section>
    <section class="card" style="margin-top:20px"><div class="row"><div style="flex:1;min-width:240px"><h2>Review captions</h2><p class="sub">Shows an English caption at the bottom of each screen describing the step and the permission in use. Useful for recording the App Review screencast.</p></div><button class="switch" role="switch" id="rev" aria-checked="${S.review}" aria-label="Review captions"><span></span></button></div></section>
    <p style="font-size:12px;margin-top:18px" class="muted"><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/data-deletion">Data Deletion Instructions</a>${S.review ? '' : ' · <a href="#/health">API health</a>'}</p>`;
  $('#rev', el).onclick = () => { ls.set('review', !S.review); history.replaceState(null, '', location.pathname + location.hash); location.reload(); }; // reload: the mode also changes the language
  $$('[data-acc]', el).forEach((b) => b.onclick = async () => { await api('/api/accounts/active', { method: 'POST', body: { id: b.dataset.acc } }); S.me = await api('/api/me'); toast(`Switched to @${esc(S.me.user.username)}`); viewSettings(); });
  $('#logout', el).onclick = logoutMember;
  $('#logout2', el).onclick = logoutMember;
  $('#delete', el).onclick = async () => {
    if (!(await confirmBox({ title: 'Disconnect and delete data?', body: `This permanently deletes the token, scheduled posts, automations, stored messages and follower history of <b>@${esc(u.username)}</b>. To also remove the app from Instagram, go to Instagram › Settings › Apps and websites.`, confirm: 'Delete my data', danger: true }))) return;
    try { await api('/api/account/delete', { method: 'POST' }); } catch {}
    S.me = await (await fetch('/api/me')).json(); location.hash = ''; route();
    toast('Disconnected. Your data was deleted.');
  };
}

// ---------------------------------------------------------------- member: account settings & billing
async function viewAccount() {
  const el = shell('account', 'Settings');
  const m = S.me.member;
  el.innerHTML = head('Your account', 'Settings', 'Your personal data and password') + `
    <div class="grid g2 acct">
      <section class="card"><div class="card-head"><div><h2>Personal data</h2><p class="sub">Used to identify you and contact you about your plan</p></div></div>
        <form id="af" class="auth-form" novalidate>
          <label class="field"><span>Full name</span><input name="name" value="${esc(m.name)}" autocomplete="name"></label>
          <div class="two"><label class="field"><span>Phone</span><input name="phone" type="tel" value="${esc(maskPhone(m.phone || ''))}" autocomplete="tel"></label>
            <label class="field"><span>CPF or CNPJ</span><input value="${esc(m.doc || '')}" disabled></label></div>
          <label class="field"><span>Email</span><input value="${esc(m.email)}" disabled><small class="sub" style="display:block;margin-top:6px">To change the email or the CPF/CNPJ, contact support.</small></label>
          <div class="row"><span class="spacer"></span><button class="btn" type="submit">${ic('check')}Save changes</button></div>
        </form></section>
      <section class="card"><div class="card-head"><div><h2>Password</h2><p class="sub">Other devices are logged out when you change it</p></div></div>
        <form id="pw" class="auth-form" novalidate>
          <label class="field"><span>Current password</span><input name="current" type="password" autocomplete="current-password"></label>
          <label class="field"><span>New password</span><input name="password" type="password" autocomplete="new-password" placeholder="8+ letters and numbers"></label>
          <label class="field"><span>Confirm new password</span><input name="confirm" type="password" autocomplete="new-password"></label>
          <div class="row"><span class="spacer"></span><button class="btn" type="submit">${ic('lock')}Change password</button></div>
        </form></section>
    </div>
    <p class="sub" style="margin-top:16px">Member since ${esc(date(m.createdAt))} · <a href="#/billing">Billing</a> · <a href="#" id="lo3">Log out</a></p>`;
  const af = $('#af', el), pw = $('#pw', el);
  af.phone.oninput = () => { af.phone.value = maskPhone(af.phone.value); };
  af.onsubmit = async (e) => {
    e.preventDefault(); fieldErr(af, {});
    try { await api('/api/account/profile', { method: 'PUT', body: { name: af.name.value, phone: af.phone.value } }); S.me = await api('/api/me', { sameAccount: true }); toast('Your data was saved.'); viewAccount(); }
    catch (er) { if (er.fields) fieldErr(af, er.fields); else toast(esc(er.message), false); }
  };
  pw.onsubmit = async (e) => {
    e.preventDefault(); fieldErr(pw, {});
    if (pw.password.value !== pw.confirm.value) return fieldErr(pw, { confirm: 'The passwords do not match.' });
    try { await api('/api/account/password', { method: 'POST', body: Object.fromEntries(new FormData(pw)) }); pw.reset(); toast('Password changed.'); }
    catch (er) { if (er.fields) fieldErr(pw, er.fields); else toast(esc(er.message), false); }
  };
  $('#lo3', el).onclick = (e) => { e.preventDefault(); logoutMember(); };
}

async function viewBilling() {
  const el = shell('billing', 'Billing');
  el.innerHTML = head('Your account', 'Billing', 'Your plan, payment method and invoices') + `<div id="bl">${skel(260)}</div>`;
  let b;
  try { b = await api('/api/account/billing'); } catch (e) { $('#bl', el).innerHTML = errBox(e); return; }
  const ST = { active: ['Active', 'green'], pending_payment: ['Payment pending', 'amber'], none: ['No plan', 'grey'], canceled: ['Canceled', 'grey'] };
  const [sl, sc] = ST[b.status] || [titleCase(b.status), 'grey'];
  $('#bl', el).innerHTML = `<div class="grid g2">
      <section class="card bill-plan"><div class="card-head"><div><span class="eyebrow">Current plan</span><h2 class="bill-name">${esc(b.plan?.name || 'No plan')}</h2></div><span class="chip ${sc}"><i></i>${sl}</span></div>
        ${b.plan ? `<div class="bill-price"><small>R$</small>${brl(b.plan.price).split(',')[0]}<small>,${brl(b.plan.price).split(',')[1]} /month</small></div>` : ''}
        <dl class="kv" style="margin-top:14px"><dt>Since</dt><dd>${b.since ? esc(date(b.since)) : '—'}</dd><dt>Next charge</dt><dd>${b.nextCharge ? esc(date(b.nextCharge)) : b.status === 'pending_payment' ? 'After the first payment' : '—'}</dd></dl>
        ${b.status === 'pending_payment' ? `<div class="alert warn" style="margin:16px 0 0">${ic('info')}<span>Online payment is not active yet. Your plan is reserved and our team will contact you to complete the payment.</span></div>` : ''}
        ${b.plan ? `<div class="bill-use">
          <div><small>Campaigns this month</small><b>${b.usage.campaignsThisMonth}${b.usage.campaignsLimit == null ? '' : ` of ${b.usage.campaignsLimit}`}</b>${b.usage.campaignsLimit == null ? '<span class="sub">Unlimited</span>' : `<span class="ubar"><i style="width:${Math.min(100, (100 * b.usage.campaignsThisMonth) / b.usage.campaignsLimit)}%"></i></span>`}</div>
          <div><small>Instagram accounts</small><b>${b.usage.accounts} of ${b.usage.accountsLimit}</b><span class="ubar"><i style="width:${Math.min(100, (100 * b.usage.accounts) / b.usage.accountsLimit)}%"></i></span></div></div>
          <ul class="bill-feat">${(PLAN_FEAT[b.plan.id] || []).map((f) => `<li>${ic('check')}${f}</li>`).join('')}</ul>` : ''}
        <div class="row" style="margin-top:18px"><a class="btn" href="#/signup?plan">${ic('refresh')}Change plan</a></div></section>
      <section class="card"><div class="card-head"><div><h2>Payment method</h2><p class="sub">Card used for your subscription</p></div></div>
        ${b.paymentMethod ? `<div class="pm-card"><b>${esc(b.paymentMethod.brand)}</b> •••• ${esc(b.paymentMethod.last4)}<small>Expires ${esc(b.paymentMethod.exp)}</small></div>`
          : `<div class="empty" style="padding:26px 10px"><span class="empty-ic">${ic('money')}</span><b>No card yet</b>The payment method appears here once online payments are active.</div>`}</section>
    </div>
    <section class="card flush" style="margin-top:18px"><div class="card-head" style="padding-top:16px"><div><h2>Invoices</h2><p class="sub">Everything you paid for plans</p></div></div>
      ${b.invoices.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${b.invoices.map((i) => `<tr><td>${esc(date(i.date))}</td><td>${esc(i.description)}</td><td class="num">R$ ${esc(Number(i.amount).toFixed(2).replace('.', ','))}</td><td><span class="chip ${i.status === 'paid' ? 'green' : 'amber'}"><i></i>${esc(titleCase(i.status))}</span></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><b>No invoices yet</b>Your payments will be listed here.</div>`}</section>`;
}

// ---------------------------------------------------------------- content agent (Slace)
const AGENT = { name: 'Slace', role: 'Content with AI', pic: '/brand/agent.svg' };
const agentAv = (size = 40) => `<img class="agent-av" src="${AGENT.pic}" alt="" width="${size}" height="${size}">`;
const AG_TABS = [['home', 'Home', 'chat'], ['auto', 'Automations', 'bolt'], ['arts', 'Arts', 'image'], ['refs', 'References', 'bookmark']];
async function viewAgent() {
  const tab = new URLSearchParams(location.hash.split('?')[1] || '').get('tab') || 'home';
  const el = shell('agent', AGENT.name);
  caption('', '', 'Content agent: chat, daily automation, generated arts and references (accounts, images and rules).');
  el.innerHTML = skel(320);
  let d;
  try { d = await api('/api/agent'); } catch (e) { el.innerHTML = errBox(e); return; }
  const st = { refs: null, picked: new Set(), lang: getLang() === 'pt' ? 'pt' : getLang() === 'es' ? 'es' : 'en', format: 'feed', count: 3, filter: 'all', sending: false };
  const u = () => d.usage || usage();
  const artsLeft = () => (u().agentImagesLimit == null ? 'Unlimited arts' : `${Math.max(0, u().agentImagesLimit - (u().agentImages || 0))} of ${u().agentImagesLimit} arts left this month`);
  const postById = (id) => d.posts.find((p) => p.id === id);
  const nl = (t) => esc(t).replace(/\n/g, '<br>');

  el.innerHTML = `<div class="ag-top"><span class="ag-id">${agentAv(40)}<i class="ag-online" aria-hidden="true"></i></span><div class="ag-idt"><b>${AGENT.name}</b><small><span>${AGENT.role}</span> · @${esc(S.me.user.username || '')}</small></div><span class="spacer"></span><span class="chip grey" id="ag-left"><i></i>${esc(artsLeft())}</span></div>
    <nav class="igp-tabs ag-tabs" role="tablist">${AG_TABS.map(([k, l, i]) => `<a role="tab" href="#/agent?tab=${k}" aria-selected="${tab === k}">${ic(i)}${l}</a>`).join('')}</nav>
    ${d.configured ? '' : `<div class="alert info" style="margin:0 0 16px">${ic('info')}<span><b>The AI is not connected yet.</b> Add OPENAI_API_KEY on the server to turn the agent on.</span></div>`}
    <div id="ag-body"></div>`;
  const body = $('#ag-body', el);

  // ---------- post card (used in the chat and in Arts)
  const postCard = (p, mini) => `<article class="ag-post ${mini ? 'mini' : ''}" data-p="${esc(p.id)}">
    <div class="ag-art ${p.format === 'story' ? 'story' : ''}">${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="">` : `<div class="ag-ph"><b data-no-tr>${esc(p.headline)}</b>${p.subline ? `<small data-no-tr>${esc(p.subline)}</small>` : ''}</div>`}
      ${p.status === 'generating' ? `<div class="ag-gen-ov"><span class="spin"></span>Creating the art…<small>about 1–3 min</small></div>` : ''}
      ${p.source === 'auto' ? `<span class="ag-src">${ic('bolt')}Automatic</span>` : ''}</div>
    <div class="ag-pb">
      <b class="ag-t" data-no-tr>${esc(p.title || p.headline)}</b>
      ${p.why && !mini ? `<p class="ag-why" data-no-tr>${ic('bolt')}${esc(p.why)}</p>` : ''}
      ${p.error ? `<div class="err-box" style="padding:8px 10px;margin:6px 0">${esc(p.error)}</div>` : ''}
      <textarea class="ag-cap" data-cap="${esc(p.id)}" rows="${mini ? 3 : 5}" data-no-tr aria-label="Caption">${esc(p.caption)}${p.hashtags.length ? '\n\n' + p.hashtags.map((h) => '#' + h).join(' ') : ''}</textarea>
      <div class="ag-act">
        ${p.status === 'generating' ? '' : `<button class="btn sm ${p.imageUrl ? 'ghost' : ''}" data-img="${esc(p.id)}">${ic(p.imageUrl ? 'refresh' : 'image')}${p.imageUrl ? 'New art' : 'Create art'}</button>`}
        ${p.imageUrl ? `<button class="btn sm" data-use="${esc(p.id)}">${ic('send')}Use in new post</button><a class="btn ghost sm icon" href="${esc(p.imageUrl)}" download target="_blank" rel="noopener" aria-label="Download art" title="Download">${ic('down')}</a>` : ''}
        ${mini ? '' : `<button class="btn ghost sm icon" data-copy="${esc(p.id)}" aria-label="Copy caption" title="Copy caption">${ic('layers')}</button>
        <button class="btn ghost sm icon" data-del-p="${esc(p.id)}" aria-label="Delete" title="Delete">${ic('trash')}</button>`}
      </div></div></article>`;

  function bindPosts(root = body) {
    const textOf = (id) => $(`[data-cap="${id}"]`, root)?.value || '';
    const split = (t) => { const m = t.match(/((?:\s*#[\p{L}\p{N}_]+)+)\s*$/u); return m ? { caption: t.slice(0, m.index).trim(), hashtags: m[1].match(/#[\p{L}\p{N}_]+/gu).map((h) => h.slice(1)) } : { caption: t.trim(), hashtags: [] }; };
    $$('[data-cap]', root).forEach((t) => t.onchange = () => api(`/api/agent/posts/${t.dataset.cap}`, { method: 'PUT', body: split(t.value) }).then((p) => { const i = d.posts.findIndex((x) => x.id === p.id); if (i >= 0) d.posts[i] = p; }).catch(() => {}));
    $$('[data-img]', root).forEach((b) => b.onclick = async () => {
      if (!d.configured) return toast('The AI is not connected yet.', false);
      b.disabled = true;
      try { const p = await api(`/api/agent/posts/${b.dataset.img}/image`, { method: 'POST' }); upsertPost(p); bump(); poll(); }
      catch (e) { b.disabled = false; if (e.code !== 'PLAN_LIMIT') toast(esc(e.message), false); }
    });
    $$('[data-copy]', root).forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(textOf(b.dataset.copy)); toast('Caption copied.'); } catch { toast('Could not copy.', false); } });
    $$('[data-del-p]', root).forEach((b) => b.onclick = async () => { if (!(await confirmBox({ title: 'Delete this post?', body: 'The idea, caption and art are removed from the list.', confirm: 'Delete', danger: true }))) return; await api(`/api/agent/posts/${b.dataset.delP}`, { method: 'DELETE' }); d.posts = d.posts.filter((x) => x.id !== b.dataset.delP); $$(`[data-p="${b.dataset.delP}"]`, el).forEach((c) => c.remove()); });
    $$('[data-use]', root).forEach((b) => b.onclick = () => { const p = postById(b.dataset.use); sessionStorage.setItem('draftPost', JSON.stringify({ url: p.imageUrl, caption: textOf(p.id) || p.caption, type: p.format === 'story' ? 'STORIES' : 'IMAGE' })); location.hash = '#/create'; });
  }
  // replace every card of this post on the page (chat + arts)
  const upsertPost = (p) => {
    const i = d.posts.findIndex((x) => x.id === p.id);
    if (i >= 0) d.posts[i] = p; else d.posts.unshift(p);
    $$(`[data-p="${p.id}"]`, el).forEach((c) => { const mini = c.classList.contains('mini'); const w = document.createElement('div'); w.innerHTML = postCard(p, mini); const n = w.firstElementChild; c.replaceWith(n); bindPosts(n); });
  };
  const bump = () => api('/api/agent').then((n) => { d.usage = n.usage; $('#ag-left', el).innerHTML = `<i></i>${esc(artsLeft())}`; }).catch(() => {});
  let polling = false;
  const poll = () => {
    if (polling || !d.posts.some((p) => p.status === 'generating')) return;
    polling = true;
    setTimeout(async () => {
      polling = false;
      if (!document.body.contains(el) || location.hash.split('?')[0] !== '#/agent') return;
      try {
        const n = await api('/api/agent');
        const was = d.posts.filter((p) => p.status === 'generating').map((p) => p.id);
        d.usage = n.usage; $('#ag-left', el).innerHTML = `<i></i>${esc(artsLeft())}`;
        n.posts.forEach((p) => { if (!postById(p.id)) d.posts.unshift(p); });
        was.forEach((id) => { const p = n.posts.find((x) => x.id === id); if (!p) return; upsertPost(p); if (p.status === 'ready') toast('Art ready.'); else if (p.error) toast(esc(p.error), false); });
        if (tab === 'auto') renderAutoHistory(n.auto);
      } catch { /* retry */ }
      poll();
    }, 4000);
  };

  // ---------- Home: chat
  const SUGGEST = st.lang === 'pt'
    ? [['Create a post for today', 'Crie um post com arte para hoje, sobre algo que está em alta no meu nicho.'], ['3 ideas for this week', 'Me dê 3 ideias de post para esta semana, com legenda. Só as ideias, sem arte ainda.'], ['A story with an offer', 'Crie um story com arte anunciando uma oferta especial.'], ['What should I post more?', 'Olhando minha marca e minhas referências, que tipo de conteúdo eu devo postar mais e por quê?']]
    : [['Create a post for today', 'Create a post with art for today, about something that is trending in my niche.'], ['3 ideas for this week', 'Give me 3 post ideas for this week, with captions. Ideas only, no art yet.'], ['A story with an offer', 'Create a story with art announcing a special offer.'], ['What should I post more?', 'Looking at my brand and references, what kind of content should I post more and why?']];
  // the brand Slace learned, shown inside the answer
  const brandCard = () => { const b = d.brand; if (!b) return ''; return `<div class="ag-bcard"><span class="ag-blogo">${b.logo ? `<img src="${esc(b.logo)}" alt="Logo">` : ic('image')}</span>
    <div class="ag-bmain"><small class="ag-blabel">Your brand</small><div class="ag-pal sm">${(b.palette || []).map((c) => `<span class="ag-sw" title="${esc(c.name)}"><i style="background:${esc(c.hex)}"></i><small>${esc(c.hex)}</small></span>`).join('')}</div>
    ${b.niche ? `<p data-no-tr>${esc(b.niche)}</p>` : ''}</div></div>`; };
  const msgHtml = (m, i) => {
    if (m.role === 'user') return `<div class="ag-msg me"><div class="ag-bub" data-no-tr>${nl(m.text)}</div></div>`;
    const posts = (m.postIds || []).map(postById).filter(Boolean);
    const btns = (m.buttons || []).map((x, j) => `<button type="button" class="btn sm ${j ? 'ghost' : ''}" data-mb="${i}:${j}" data-no-tr>${ic(x.kind === 'upload_logo' ? 'image' : x.kind === 'tab' ? (x.value === 'auto' ? 'bolt' : x.value === 'refs' ? 'bookmark' : 'grid') : 'arrow')}${esc(x.label)}</button>`).join('');
    return `<div class="ag-msg"><span class="ag-mav">${agentAv(30)}</span><div class="ag-mb"><div class="ag-card-m">
      ${m.title ? `<b class="ag-ct" data-no-tr>${esc(m.title)}</b>` : ''}<div class="ag-ctx" data-no-tr>${nl(m.text)}</div>
      ${m.card === 'brand' ? brandCard() : ''}${btns ? `<div class="ag-cbtns">${btns}</div>` : ''}</div>
      ${posts.length ? `<div class="ag-mposts">${posts.map((p) => postCard(p, true)).join('')}</div>` : ''}</div></div>`;
  };
  // change the logo: upload → brand.logo
  const logoInput = () => {
    let inp = $('#ag-logo-in', el);
    if (!inp) { el.insertAdjacentHTML('beforeend', '<input type="file" id="ag-logo-in" accept="image/jpeg,image/png" hidden>'); inp = $('#ag-logo-in', el); }
    inp.value = '';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      if (!/^image\/(jpeg|png)$/.test(f.type)) return toast('Use JPEG or PNG images.', false);
      try {
        const r = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': f.type }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Upload failed');
        const b = await api('/api/agent/brand', { method: 'PUT', body: { logo: j.url } }); d.brand = b.brand; toast('Logo updated.'); render();
      } catch (e) { toast(esc(e.message), false); }
    };
    inp.click();
  };
  const runBtn = (x) => { if (x.kind === 'send') send(x.value); else if (x.kind === 'tab') location.hash = `#/agent?tab=${x.value}`; else if (x.kind === 'upload_logo') logoInput(); };
  // ---------- conversations: list on the left, the open one on the right
  st.chatId = (d.chats || [])[0]?.id || null; st.msgs = []; st.q = ''; st.side = false; st.loadingChat = !!st.chatId;
  const chatsOf = () => { const q = st.q.trim().toLowerCase(); return (d.chats || []).filter((c) => !q || String(c.title).toLowerCase().includes(q)); };
  const listHtml = () => { const list = chatsOf(); return list.length ? list.map((c) => `<li class="${c.id === st.chatId ? 'on' : ''}"><button type="button" class="ag-copen" data-chat="${esc(c.id)}"><span data-no-tr>${esc(c.title)}</span><small>${esc(ago(c.updatedAt))}</small></button><button type="button" class="ag-cdel" data-cdel="${esc(c.id)}" aria-label="Delete chat" title="Delete chat">${ic('trash')}</button></li>`).join('')
    : `<li class="ag-cnone">${st.q.trim() ? 'No chat found' : 'Your chats appear here'}</li>`; };
  const sideHtml = () => `<aside class="ag-side ${st.side ? 'open' : ''}" aria-label="Chats">
      <button type="button" class="ag-new ${st.chatId ? '' : 'on'}" id="ag-new">${ic('plus')}New chat</button>
      <label class="ag-search">${ic('search')}<input id="ag-q" type="search" placeholder="Search chats" value="${esc(st.q)}" autocomplete="off" aria-label="Search chats"></label>
      <small class="ag-slabel">Recent</small>
      <ul class="ag-clist" id="ag-clist">${listHtml()}</ul></aside>`;
  function bindSide() {
    $('#ag-new', body).onclick = () => openChat(null);
    $('#ag-q', body).oninput = (e) => { st.q = e.target.value; $('#ag-clist', body).innerHTML = listHtml(); bindList(); };
    bindList();
  }
  function bindList() {
    $$('[data-chat]', body).forEach((b) => b.onclick = () => openChat(b.dataset.chat));
    $$('[data-cdel]', body).forEach((b) => b.onclick = async () => {
      if (st.sending) return;
      if (!(await confirmBox({ title: 'Delete this chat?', body: 'The posts created in it stay in the Arts tab.', confirm: 'Delete', danger: true }))) return;
      try { await api(`/api/agent/chats/${b.dataset.cdel}`, { method: 'DELETE' }); } catch (e) { return toast(esc(e.message), false); }
      d.chats = d.chats.filter((c) => c.id !== b.dataset.cdel);
      if (st.chatId === b.dataset.cdel) openChat(null); else { $('#ag-clist', body).innerHTML = listHtml(); bindList(); }
    });
  }
  async function openChat(id) {
    if (st.sending) return;
    st.chatId = id || null; st.msgs = []; st.side = false; st.loadingChat = !!id;
    renderHome();
    if (!id) return;
    try { const c = await api(`/api/agent/chats/${id}`); if (st.chatId === id) st.msgs = c.messages || []; }
    catch (e) { toast(esc(e.message), false); if (st.chatId === id) st.chatId = null; }
    if (st.chatId === id || !st.chatId) { st.loadingChat = false; if (tab === 'home') renderHome(); }
  }
  const refreshChats = () => api('/api/agent').then((n) => { d.chats = n.chats; d.brand = n.brand; return n; }).catch(() => null);

  function renderHome() {
    const empty = !st.msgs.length && !st.loadingChat;
    body.innerHTML = `<div class="ag-home">${sideHtml()}<section class="ag-chat ${empty ? 'empty' : ''}">
      <div class="ag-chat-bar"><button type="button" class="btn ghost sm" id="ag-side-t">${ic('chat')}Chats</button><span class="spacer"></span><button type="button" class="btn ghost sm" id="ag-new2">${ic('plus')}New chat</button></div>
      ${st.loadingChat ? `<div class="ag-thread"><div class="ag-loading"><span class="spin"></span></div></div>`
        : empty ? `<div class="ag-welcome"><span class="ag-big">${agentAv(112)}<i class="ag-online" aria-hidden="true"></i></span><b class="ag-wn">${AGENT.name}</b>
        <p class="muted">Hi${S.me.member?.name ? ', ' + esc(String(S.me.member.name).split(' ')[0]) : ''}! Welcome to Slace. We create posts with art and caption in the style of @${esc(S.me.user.username || '')}.</p>
        <h1>Where do we start?</h1>
        ${d.brand ? '' : st.anErr ? `<div class="ag-first err">${ic('info')}<span><b>I could not study your Instagram.</b><small data-no-tr>${esc(st.anErr)}</small></span><button class="btn sm" id="ag-an">${ic('refresh')}Try again</button></div>`
          : `<div class="ag-first">${d.configured ? '<span class="spin"></span>' : ic('info')}<span><b>${d.configured ? 'I am studying your Instagram…' : 'The AI is not connected yet.'}</b><small>${d.configured ? 'Logo, colours, style and your best posts · about 1 min' : 'Add OPENAI_API_KEY on the server to turn the agent on.'}</small></span></div>`}
        <div class="ag-sug">${SUGGEST.map(([t], i) => `<button type="button" data-sug="${i}"><b>${t}</b>${ic('arrow')}</button>`).join('')}</div></div>`
        : `<div class="ag-thread" id="ag-thread">${st.msgs.map((m, i) => msgHtml(m, i)).join('')}</div>`}
      <form class="ag-composer" id="ag-form"><input id="ag-in" type="text" maxlength="1500" autocomplete="off" placeholder="Ask for a post, ideas or captions…" aria-label="Message"><button class="ag-send" type="submit" aria-label="Send">${ic('send')}</button></form>
    </section></div>`;
    const th = $('#ag-thread', body); if (th) th.scrollTop = th.scrollHeight;
    bindPosts(); bindSide();
    $('#ag-side-t', body).onclick = () => { st.side = !st.side; $('.ag-side', body).classList.toggle('open', st.side); };
    $('#ag-new2', body).onclick = () => openChat(null);
    if ($('#ag-an', body)) $('#ag-an', body).onclick = () => autoAnalyze();
    $$('[data-mb]', body).forEach((b) => b.onclick = () => { const [i, j] = b.dataset.mb.split(':').map(Number); const x = st.msgs[i]?.buttons?.[j]; if (x) runBtn(x); });
    $$('[data-sug]', body).forEach((b) => b.onclick = () => send(SUGGEST[+b.dataset.sug][1]));
    $('#ag-form', body).onsubmit = (e) => { e.preventDefault(); send($('#ag-in', body).value); };
    if (st.sending) {
      // Slace is working: keep showing it even if the page re-renders meanwhile
      const t = $('#ag-thread', body);
      t?.insertAdjacentHTML('beforeend', `<div class="ag-msg" id="ag-typing"><span class="ag-mav">${agentAv(30)}</span><div class="ag-card-m ag-think"><span class="ag-dots"><i></i><i></i><i></i></span><span><b>We are creating…</b><small>Writing the answer and the post · up to 1 min</small></span></div></div>`);
      if (t) t.scrollTop = t.scrollHeight;
      $('#ag-in', body).disabled = true;
      $$('[data-mb], [data-sug], [data-chat], [data-cdel], #ag-new, #ag-new2', body).forEach((b) => { b.disabled = true; });
    } else if (!st.loadingChat && matchMedia('(min-width: 861px)').matches) $('#ag-in', body).focus();
  }
  async function send(text) {
    text = String(text || '').trim();
    if (!text || st.sending) return;
    if (!d.configured) return toast('The AI is not connected yet.', false);
    st.sending = true;
    st.msgs.push({ role: 'user', text, pending: true });
    renderHome();
    try {
      const r = await api('/api/agent/chat', { method: 'POST', body: { text, lang: st.lang, chatId: st.chatId } });
      r.posts.forEach((p) => { if (!postById(p.id)) d.posts.unshift(p); });
      st.chatId = r.chatId;
      const c = await api(`/api/agent/chats/${r.chatId}`).catch(() => null);
      st.msgs = c ? c.messages : [...st.msgs.filter((m) => !m.pending), ...r.messages];
      await refreshChats();
      st.sending = false; if (tab === 'home') renderHome(); bump(); poll();
    } catch (e) {
      st.sending = false; st.msgs = st.msgs.filter((m) => !m.pending); renderHome(); $('#ag-in', body).value = text; toast(esc(e.message), false);
    }
  }
  // Slace studies the Instagram on its own the first time; the answer goes into the open chat
  async function autoAnalyze() {
    if (st.analyzing || !d.configured) return;
    st.analyzing = true; st.anErr = null; if (tab === 'home') renderHome();
    try { await analyzeNow(); } catch (e) { st.anErr = e.message; }
    st.analyzing = false; render();
  }
  async function analyzeNow() {
    const r = await api('/api/agent/brand/analyze', { method: 'POST', body: { lang: st.lang, chatId: st.chatId } });
    d.brand = r.brand;
    if (r.message && !st.sending && (!st.chatId || st.chatId === r.chatId)) { st.chatId = r.chatId; st.msgs.push(r.message); }
    await refreshChats();
  }
  async function analyze(e) {
    const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>Analyzing your posts…`;
    try { await analyzeNow(); toast('Brand learned.'); render(); }
    catch (e2) { toast(esc(e2.message), false); btn.disabled = false; btn.innerHTML = `${ic('eye')}Analyze my posts`; }
  }

  // ---------- Automations
  const FREQ = [['daily', 'Every day'], ['weekdays', 'Monday to Friday'], ['3x', 'Mon, Wed and Fri']];
  const STATUS = { ok: ['green', 'Post created'], limit: ['amber', 'Plan limit'], error: ['red', 'Did not work'] };
  function renderAutoHistory(au) {
    if (au) d.auto = au;
    const box = $('#ag-hist', body); if (!box) return;
    const h = d.auto.history || [];
    box.innerHTML = h.length ? `<ul class="ag-hist">${h.map((x) => { const [c, l] = STATUS[x.status] || STATUS.error; const p = x.postId && postById(x.postId); return `<li><span class="chip ${c}"><i></i>${l}</span><span class="ag-hw">${p ? `<b data-no-tr>${esc(p.title || p.headline)}</b>` : `<b>${x.error ? esc(x.error) : '—'}</b>`}<small>${esc(dateTime(x.at))}${x.manual ? ' · <span>manual</span>' : ''}</small></span>${p ? `<a class="btn ghost sm" href="#/agent?tab=arts">${ic('image')}See art</a>` : ''}</li>`; }).join('')}</ul>`
      : `<div class="empty" style="padding:18px"><b>Nothing created yet</b>The posts made by the automation are listed here.</div>`;
  }
  function renderAuto() {
    const au = d.auto, refs = d.references || [];
    const step = (n, icon, t, sub) => `<li><span class="ag-sn">${ic(icon)}</span><span><b>${t}</b><small>${sub}</small></span></li>`;
    body.innerHTML = `<section class="card ag-auto">
        <div class="ag-auto-h"><span class="ag-auto-ic">${ic('bolt')}</span><div><h2>Daily post with art</h2><p class="sub">Every day at 9:00 a post with art and caption is created for you. You review and publish.</p></div><span class="spacer"></span>
          <button class="switch big" role="switch" aria-checked="${!!au.on}" id="au-on" aria-label="Turn the automation on"><span></span></button></div>
        <ol class="ag-flow">
          ${step(1, 'eye', 'Studies your Instagram', 'Logo, colours, style and your best posts')}
          ${step(2, 'chart', 'Looks at what is trending in your niche', refs.length ? `<span data-no-tr>${refs.map((r) => '@' + esc(r)).join(' · ')}</span>` : 'We find the profiles of your niche for you')}
          ${step(3, 'image', 'Creates the art with the caption', 'It appears in Arts, ready to use in a new post')}
        </ol>
        <div class="row"><span class="muted ag-note">${ic('info')}<span>Each art uses 1 of the arts of your plan</span></span><span class="spacer"></span>
          <button class="btn ghost sm" id="au-now" ${d.configured ? '' : 'disabled'}>${ic('image')}Create one now</button></div>
      </section>
      <section class="card" style="margin-top:16px"><div class="card-head"><div><h2>History</h2><p class="sub">Last posts created by the automation</p></div></div><div id="ag-hist"></div></section>`;
    renderAutoHistory();
    $('#au-on', body).onclick = async (e) => {
      const b = e.currentTarget, on = b.getAttribute('aria-checked') !== 'true';
      try { const r = await api('/api/agent/auto', { method: 'PUT', body: { on } }); d.auto = r.auto; b.setAttribute('aria-checked', on); toast(on ? 'Automation on. Every day at 9:00 a new post with art.' : 'Automation off.'); }
      catch (x) { toast(esc(x.message), false); }
    };
    $('#au-now', body).onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.innerHTML = `<span class="spin"></span>Studying and writing… up to 2 min`;
      try { const r = await api('/api/agent/auto/run', { method: 'POST' }); upsertPost(r.post); renderAutoHistory(r.auto); bump(); poll(); toast('Post created. The art is on the way.'); const n = await api('/api/agent'); d.references = n.references; }
      catch (x) { if (x.code !== 'PLAN_LIMIT') toast(esc(x.message), false); api('/api/agent').then((n) => renderAutoHistory(n.auto)).catch(() => {}); }
      if (tab === 'auto' && document.body.contains(b)) renderAuto();
    };
  }

  // ---------- Arts
  const FILTERS = [['all', 'All'], ['ready', 'With art'], ['idea', 'Ideas'], ['auto', 'Automatic']];
  const filtered = () => d.posts.filter((p) => st.filter === 'all' || (st.filter === 'ready' ? !!p.imageUrl : st.filter === 'idea' ? !p.imageUrl : p.source === 'auto'));
  function renderArts() {
    body.innerHTML = `<section class="card ag-quick"><div class="card-head"><div><h2>New ideas</h2><p class="sub">We write the ideas and captions; then you create the art of the ones you like</p></div></div>
        <div class="ag-qrow"><input id="ag-topic" type="text" maxlength="400" placeholder="Theme (optional) · e.g. Black Friday offer, tips, a new service…" aria-label="Theme">
          <div class="seg" id="ag-fmt"><button type="button" data-f="feed" aria-pressed="${st.format === 'feed'}">${ic('image')}Feed</button><button type="button" data-f="story" aria-pressed="${st.format === 'story'}">${ic('film')}Story</button></div>
          <div class="seg" id="ag-cnt">${[1, 2, 3, 4].map((n) => `<button type="button" data-n="${n}" aria-pressed="${st.count === n}">${n}</button>`).join('')}</div>
          <button class="btn" id="ag-gen" ${d.brand && d.configured ? '' : 'disabled'}>${ic('bolt')}Generate ideas</button></div>
        ${st.picked.size ? `<p class="muted" style="font-size:12.5px;margin:8px 0 0">${st.picked.size} reference posts selected</p>` : ''}</section>
      <section class="card" style="margin-top:16px"><div class="card-head"><div><h2>Created with AI <span class="chip grey" style="margin-left:6px">${d.posts.length}</span></h2><p class="sub">Edit the text, create the art and send it to New post</p></div>
        <div class="seg" id="ag-filter">${FILTERS.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${st.filter === k}">${l}</button>`).join('')}</div></div>
        <div class="ag-grid" id="ag-posts">${filtered().length ? filtered().map((p) => postCard(p)).join('') : `<div class="empty" style="grid-column:1/-1"><b>Nothing here yet</b>Ask on the Home tab or turn on the automation.</div>`}</div></section>`;
    bindPosts();
    $$('#ag-filter [data-v]', body).forEach((b) => b.onclick = () => { st.filter = b.dataset.v; renderArts(); });
    $$('#ag-fmt [data-f]', body).forEach((b) => b.onclick = () => { st.format = b.dataset.f; $$('#ag-fmt [data-f]', body).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    $$('#ag-cnt [data-n]', body).forEach((b) => b.onclick = () => { st.count = +b.dataset.n; $$('#ag-cnt [data-n]', body).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    $('#ag-gen', body).onclick = async (e) => {
      const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>Writing…`;
      try {
        const r = await api('/api/agent/ideas', { method: 'POST', body: { topic: $('#ag-topic', body).value, format: st.format, count: st.count, lang: st.lang, referenceIds: [...st.picked] } });
        d.posts = [...r.posts, ...d.posts]; st.filter = 'all'; st.picked.clear(); sessionStorage.setItem('agPicked', '[]'); renderArts(); toast(`${r.posts.length} idea${r.posts.length === 1 ? '' : 's'} ready. Create the art of the ones you like.`);
      } catch (e2) { toast(esc(e2.message), false); btn.disabled = false; btn.innerHTML = `${ic('bolt')}Generate ideas`; }
    };
  }

  // ---------- References: brand, example accounts, images, rules
  function renderRefs() {
    const b = d.brand, refs = d.references || [], imgs = d.refImages || [];
    body.innerHTML = `<div class="ag-steps">
      <section class="card"><div class="card-head"><div><h2>Your brand</h2><p class="sub">Logo, colours and style learned from your posts</p></div><button class="btn ${b ? 'ghost sm' : 'sm'}" id="ag-an">${ic(b ? 'refresh' : 'eye')}${b ? 'Analyze again' : 'Analyze my posts'}</button></div>
        ${b ? `<div class="ag-brand"><div class="ag-logo-w"><img class="ag-logo" src="${esc(b.logo || S.me.user.picture || '')}" alt=""><button type="button" class="link-btn" id="ag-logo-btn">${ic('image')}Change logo</button></div>
          <div style="min-width:0"><div class="ag-pal">${(b.palette || []).map((c) => `<span class="ag-sw" title="${esc(c.name)} · ${esc(c.use)}"><i style="background:${esc(c.hex)}"></i><small>${esc(c.hex)}</small></span>`).join('')}</div>
          <p class="ag-sum" data-no-tr>${esc(b.summary)}</p>
          <details class="ag-more"><summary>Style details</summary><dl data-no-tr><dt>Niche</dt><dd>${esc(b.niche)}</dd><dt>Typography</dt><dd>${esc(b.typography)}</dd><dt>Layout</dt><dd>${esc(b.layout)}</dd><dt>Imagery</dt><dd>${esc(b.imagery)}</dd><dt>Tone</dt><dd>${esc(b.tone)}</dd></dl></details></div></div>`
          : `<div class="empty" style="padding:18px 10px"><b>Not analyzed yet</b>We read your profile picture and latest posts to learn your colours, fonts and layout.</div>`}
      </section>

      <section class="card"><div class="card-head"><div><h2>Example profiles</h2><p class="sub">Up to 5 professional accounts of your niche · we find their posts performing above average</p></div>${refs.length ? `<button class="btn ghost sm" id="ag-top">${ic('refresh')}Find trending posts</button>` : ''}</div>
        <div class="ag-refs"><div class="kw-box" id="ag-chips">${refs.map((r) => `<span class="kw">@${esc(r)}<button type="button" data-rm-ref="${esc(r)}" aria-label="Remove @${esc(r)}">${ic('x')}</button></span>`).join('')}<input id="ag-ref-in" placeholder="${refs.length >= 5 ? 'Limit of 5 accounts' : '@account and Enter'}" ${refs.length >= 5 ? 'disabled' : ''} aria-label="Add reference account"></div></div>
        <div id="ag-trend" style="margin-top:12px"></div>
      </section>

      <section class="card"><div class="card-head"><div><h2>Reference images</h2><p class="sub">Up to 6 images with the look you want (your best arts, a mood board) · used as style in every art</p></div></div>
        <div class="ag-rimgs">${imgs.map((url) => `<span class="ag-rimg"><img src="${esc(url)}" alt=""><button type="button" data-rm-img="${esc(url)}" aria-label="Remove image">${ic('x')}</button></span>`).join('')}
          ${imgs.length < 6 ? `<label class="ag-rimg add">${ic('plus')}<small>Add image</small><input type="file" id="ag-img-in" accept="image/jpeg,image/png" multiple hidden></label>` : ''}</div>
      </section>

      <section class="card"><div class="card-head"><div><h2>Rules</h2><p class="sub">What we must always (or never) do in the arts and captions</p></div></div>
        <textarea id="ag-rules" rows="6" maxlength="1500" placeholder="e.g.&#10;Always put the logo in the bottom right corner&#10;Never use red&#10;End the caption calling to WhatsApp (11) 99999-9999&#10;Do not use emojis">${esc(d.rules || '')}</textarea>
        <div class="row" style="margin-top:10px"><span class="muted" style="font-size:12.5px" id="ag-rules-n">${(d.rules || '').length}/1500</span><span class="spacer"></span><button class="btn sm" id="ag-rules-save">${ic('check')}Save rules</button></div>
      </section></div>`;
    $('#ag-an', body).onclick = analyze;
    if ($('#ag-logo-btn', body)) $('#ag-logo-btn', body).onclick = logoInput;
    const inp = $('#ag-ref-in', body);
    if (inp) inp.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== ',') return; e.preventDefault(); const v = inp.value.trim().replace(/^@/, ''); if (!v) return; saveRefs([...refs, v]).catch((x) => toast(esc(x.message), false)); };
    $$('[data-rm-ref]', body).forEach((x) => x.onclick = () => saveRefs(refs.filter((r) => r !== x.dataset.rmRef)).catch((e) => toast(esc(e.message), false)));
    if ($('#ag-top', body)) $('#ag-top', body).onclick = () => loadTrend(true);
    $$('[data-rm-img]', body).forEach((x) => x.onclick = () => saveImgs(imgs.filter((v) => v !== x.dataset.rmImg)));
    const fin = $('#ag-img-in', body);
    if (fin) fin.onchange = async () => {
      const files = [...fin.files].slice(0, 6 - imgs.length);
      const add = [];
      for (const f of files) {
        if (!/^image\/(jpeg|png)$/.test(f.type)) { toast('Use JPEG or PNG images.', false); continue; }
        try { const r = await fetch('/api/uploads', { method: 'POST', headers: { 'content-type': f.type }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Upload failed'); add.push(j.url); }
        catch (e) { toast(esc(e.message), false); }
      }
      if (add.length) saveImgs([...imgs, ...add]);
    };
    const ta = $('#ag-rules', body);
    ta.oninput = () => { $('#ag-rules-n', body).textContent = `${ta.value.length}/1500`; };
    $('#ag-rules-save', body).onclick = async () => { try { const r = await api('/api/agent/rules', { method: 'PUT', body: { rules: ta.value } }); d.rules = r.rules; toast('Rules saved.'); } catch (e) { toast(esc(e.message), false); } };
    if (st.refs) renderTrend(); else if (refs.length) loadTrend();
  }
  const saveImgs = async (urls) => { try { const r = await api('/api/agent/ref-images', { method: 'PUT', body: { urls } }); d.refImages = r.refImages; renderRefs(); } catch (e) { toast(esc(e.message), false); } };
  const renderTrend = () => {
    const box = $('#ag-trend', body); if (!box) return;
    const r = st.refs;
    const badA = r.accounts.filter((a) => !a.ok);
    box.innerHTML = `${badA.map((a) => `<div class="err-box" style="padding:8px 10px;margin-bottom:8px">@${esc(a.username)}: ${esc(a.error)}</div>`).join('')}
      ${r.posts.length ? `<p class="muted" style="font-size:12.5px;margin:0 0 8px">Posts with the most engagement compared with each account's average · click to choose which ones inspire the ideas</p>
      <div class="ag-trend">${r.posts.slice(0, 12).map((m) => `<button type="button" class="ag-tp ${st.picked.has(m.id) ? 'on' : ''}" data-tp="${esc(m.id)}" title="${esc(String(m.caption || '').slice(0, 140))}"><span class="ag-tp-i" style="background-image:url('${esc(thumbOf(m))}')"></span><span class="ag-tp-b"><b>@${esc(m.account)}</b><small>${ic('heart')}${compact(m.like_count)} · ${ic('chat')}${compact(m.comments_count)}</small><em>${esc(m.lift)}× avg</em></span><i class="pp-check">${ic('check')}</i></button>`).join('')}</div>
      <div class="row" style="margin-top:10px" id="ag-pick-row" ${st.picked.size ? '' : 'hidden'}><span class="muted" style="font-size:12.5px" id="ag-pick-n">${st.picked.size} reference posts selected</span><span class="spacer"></span><a class="btn sm" href="#/agent?tab=arts">${ic('bolt')}Create ideas from these</a></div>` : !badA.length ? '<div class="empty" style="padding:14px"><b>No posts found</b>These accounts have no recent posts.</div>' : ''}`;
    $$('[data-tp]', box).forEach((x) => x.onclick = () => { const id = x.dataset.tp; st.picked.has(id) ? st.picked.delete(id) : st.picked.add(id); x.classList.toggle('on'); const row = $('#ag-pick-row', box); row.hidden = !st.picked.size; $('#ag-pick-n', box).textContent = `${st.picked.size} reference posts selected`; sessionStorage.setItem('agPicked', JSON.stringify([...st.picked])); });
  };
  const loadTrend = async (refresh) => {
    const box = $('#ag-trend', body); if (!box) return;
    box.innerHTML = `<div class="ag-trend">${Array.from({ length: 6 }, () => skel(150)).join('')}</div>`;
    try { st.refs = await api('/api/agent/references/top' + (refresh ? '?refresh=1' : '')); renderTrend(); } catch (e) { box.innerHTML = errBox(e); }
  };
  const saveRefs = async (list) => { const r = await api('/api/agent/references', { method: 'PUT', body: { usernames: list } }); d.references = r.references; st.refs = null; st.picked.clear(); sessionStorage.setItem('agPicked', '[]'); renderRefs(); };

  try { JSON.parse(sessionStorage.getItem('agPicked') || '[]').forEach((id) => st.picked.add(id)); } catch { /* none */ }
  function render() { ({ home: renderHome, auto: renderAuto, arts: renderArts, refs: renderRefs }[tab] || renderHome)(); }
  if (tab === 'home' && st.chatId) openChat(st.chatId); else render();
  poll();
  if (!d.brand) autoAnalyze();
}

// ---------------------------------------------------------------- Organic growth (founder-led): schedule · ideas · scripts
const ORG_FMT = { reel: ['Reel', 'film', 'blue'], carousel: ['Carousel', 'layers', 'green'], post: ['Single post', 'image', 'grey'], story: ['Story', 'circle', 'amber'], live: ['Live', 'live', 'red'] };
const orgChip = (f) => { const [l, i, c] = ORG_FMT[f] || ORG_FMT.post; return `<span class="chip ${c} org-fmt">${ic(i)}${l}</span>`; };
const ORG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const tr0 = (t) => (getLang() === 'pt' ? { Carousel: 'Carrossel', 'Single post': 'Post único', 'On screen': 'Na tela', Shot: 'Cena', 'Sending video': 'Enviando vídeo', 'Sending narration': 'Enviando narração', 'Sending music': 'Enviando música' }[t] || t : t);
const orgDate = (d) => new Date(d).toLocaleDateString(getLang() === 'pt' ? 'pt-BR' : 'en-US', { day: 'numeric', month: 'short' });
const orgLangNow = () => (getLang() === 'pt' ? 'pt' : getLang() === 'es' ? 'es' : 'en');
const orgWorking = (t, sub) => `<div class="org-working">${agentAv(40)}<span class="ag-dots"><i></i><i></i><i></i></span><span><b>${t}</b><small>${sub}</small></span></div>`;
// runs a Slace request with the button in "working" state
async function orgRun(btn, box, label, fn) {
  const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${label}`;
  if (box) box.insertAdjacentHTML('afterbegin', orgWorking(`We are creating…`, 'Looking at your numbers, your niche and your competitors · up to 2 min'));
  try { return await fn(); } catch (e) { toast(esc(e.message), false); return null; }
  finally { btn.disabled = false; btn.innerHTML = html; $('.org-working', box || document)?.remove(); }
}
async function scriptFrom(body, btn) {
  const acc = S.me.user?.id;
  const r = await orgRun(btn, null, 'Writing…', () => api('/api/organic/scripts', { method: 'POST', body: { ...body, lang: orgLangNow() } }));
  if (r && S.me.user?.id !== acc) return; // the person switched accounts meanwhile: the script is saved in the account it was made for
  if (r) { toast('Script ready.'); location.hash = `#/scripts?id=${r.script.id}`; }
}

const nextOf0 = (items, today) => items.find((x) => !x.done && x.date >= today) || items.find((x) => !x.done) || null;
async function viewPlanner() {
  const el = shell('planner', 'Post schedule');
  caption('', '', 'Weekly organic plan created by the content agent from the account numbers and trending posts of the niche.');
  el.innerHTML = skel(320);
  let d; try { d = await api('/api/organic'); } catch (e) { el.innerHTML = errBox(e); return; }
  const s = d.settings;
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  const making = new Set(), openRows = new Set(), openDays = new Set([nextOf0(d.plan?.items || [], today)?.day]);
  const action = (x, main) => (x.scriptId ? `<a class="btn sm ${main ? '' : 'ghost'}" href="#/scripts?id=${esc(x.scriptId)}">${ic('film')}See script</a>` : `<button class="btn sm ${main ? '' : 'ghost'}" data-script="${esc(x.id)}">${ic('pencil')}Write script</button>`);
  // one thing to do now: the first item still open from today on; if there is none, the first one left behind
  const nextOf = (items) => nextOf0(items, today);
  const nextCard = (x) => {
    if (!x) return `<section class="card pl-next ok"><div class="pl-nb"><small class="pl-tag">Week finished</small><h2>You posted everything this week</h2><p>Plan the next one to keep the rhythm.</p></div></section>`;
    const when = x.date === today ? 'Today' : x.date < today ? 'Late' : ORG_DAYS[x.day - 1];
    return `<section class="card pl-next"><div class="pl-nb">
        <div class="pl-nh"><small class="pl-tag">Your next step</small><small class="pl-when"><span>${when}</span> · <span data-no-tr>${esc(x.time)}</span></small>${orgChip(x.format)}</div>
        <h2 data-no-tr>${esc(x.title)}</h2>${x.hook ? `<p data-no-tr>“${esc(x.hook)}”</p>` : ''}</div>
      <div class="pl-na"><small>${x.scriptId ? 'Step 2 of 2 · Create and post' : 'Step 1 of 2 · Write the script'}</small><div class="row">${action(x, true)}${x.scriptId ? `<button class="btn sm ghost" data-post="${esc(x.id)}">${ic('check')}I posted it</button>` : ''}</div></div></section>`;
  };
  const pollList = (x) => (x.format !== 'story' ? '' : x.polls?.length ? `<div class="pl-polls"><div class="pl-ph"><b>Polls for this story</b><button type="button" class="btn sm ghost" data-polls="${esc(x.id)}" ${making.has(x.id) ? 'disabled' : ''}>${ic('refresh')}Create other polls</button></div>
      ${x.polls.map((q, i) => `<article class="pl-poll"><div class="pl-pq"><b data-no-tr>${i + 1}. ${esc(q.question)}</b><button type="button" class="btn ghost sm icon" data-pcopy="${esc(x.id)}:${i}" aria-label="Copy poll" title="Copy poll">${ic('layers')}</button></div>
        <ul>${q.options.map((o, j) => `<li><span class="pl-opt" data-no-tr>${esc(o.text)}</span>${o.reply ? `<div><small>What to reply</small><p data-no-tr>${esc(o.reply)}</p></div><button type="button" class="btn ghost sm icon" data-pcopy="${esc(x.id)}:${i}:${j}" aria-label="Copy reply" title="Copy reply">${ic('layers')}</button>` : ''}</li>`).join('')}</ul></article>`).join('')}</div>`
    : `<div class="pl-polls none"><div><b>Need a poll?</b><small>We create 5 questions with the answers and what to reply to each one.</small></div><button type="button" class="btn sm" data-polls="${esc(x.id)}" ${making.has(x.id) ? 'disabled' : ''}>${ic('bolt')}Create 5 polls</button></div>`);
  const row = (x) => `<li class="pl-row ${x.done ? 'done' : ''}">
      <label class="pl-check" title="Posted"><input type="checkbox" data-done="${esc(x.id)}" aria-label="Posted" ${x.done ? 'checked' : ''}><i>${ic('check')}</i></label>
      <span class="pl-time" data-no-tr>${esc(x.time)}</span><span class="pl-fmt">${orgChip(x.format)}</span>
      <button type="button" class="pl-title" data-more="${esc(x.id)}" aria-expanded="${openRows.has(x.id)}"><span><span data-no-tr>${esc(x.title)}</span>${x.format === 'story' ? `<small>${x.polls?.length ? `${x.polls.length} polls ready` : 'Poll ideas'}</small>` : ''}</span>${ic('down')}</button>
      <span class="pl-act">${x.done && !x.scriptId ? '' : action(x)}</span>
      <div class="pl-more" ${openRows.has(x.id) ? '' : 'hidden'}><div data-no-tr>${x.hook ? `<p>“${esc(x.hook)}”</p>` : ''}<small>${esc([x.pillar, x.goal].filter(Boolean).join(' · '))}</small></div>${pollList(x)}</div></li>`;
  // one block per day; the day of the next step starts open
  const dayBox = (n, items) => {
    const list = items.filter((x) => x.day === n); if (!list.length) return '';
    const done = list.filter((x) => x.done).length, open = openDays.has(n);
    return `<section class="pl-dbox ${done === list.length ? 'ok' : ''}"><button type="button" class="pl-dh" data-day="${n}" aria-expanded="${open}">
        <span class="pl-dn"><b>${ORG_DAYS[n - 1]}</b><small data-no-tr>${esc(orgDate(list[0].date + 'T12:00:00'))}</small>${list[0].date === today ? '<em>Today</em>' : ''}</span>
        <span class="pl-dc">${list.map((x) => orgChip(x.format)).join('')}</span><small class="pl-dt">${done} of ${list.length}</small>${ic('down')}</button>
      <ul class="pl-list" ${open ? '' : 'hidden'}>${list.map(row).join('')}</ul></section>`;
  };
  const render = () => {
    const p = d.plan, lim = d.planLimit, items = p?.items || [], done = items.filter((x) => x.done).length, next = nextOf(items);
    el.innerHTML = head('Organic', 'Post schedule', p ? 'Do one post at a time: write the script, create and post.' : `Your week planned from your numbers and from what is working in your niche.`, `<div class="pl-gen"><button class="btn ${p && next ? 'ghost' : ''}" id="org-gen" ${lim.left ? '' : 'disabled'}>${ic(p ? 'refresh' : 'bolt')}${p ? 'Plan a new week' : 'Plan my week'}</button><small>${lim.left ? `${lim.left} of ${lim.max} left this week` : 'Limit reached · back on Monday'}</small></div>`)
      + `<div id="org-box">${p ? `${nextCard(next)}
        <section class="card pl-week"><div class="pl-wh"><h2>Week of <span data-no-tr>${esc(orgDate(p.weekStart + 'T12:00:00'))}</span></h2><span class="pl-prog"><i><u style="width:${items.length ? Math.round((done / items.length) * 100) : 0}%"></u></i><small>${done} of ${items.length} posted</small></span></div>
          ${ORG_DAYS.map((_, i) => dayBox(i + 1, items)).join('')}</section>
        <details class="card pl-det"><summary><span><b>Why this week?</b><small>What your numbers show</small></span>${ic('down')}</summary>
          <p data-no-tr>${esc(p.summary)}</p>${p.insights.length ? `<ul>${p.insights.map((t) => `<li data-no-tr>${esc(t)}</li>`).join('')}</ul>` : ''}</details>`
      : `<section class="card"><div class="empty" style="padding:40px 16px"><span class="empty-ic">${ic('calendar')}</span><b>No schedule yet</b>We study your Instagram, your best posts and the trending posts of your competitors, then plan one week of reels, carousels and stories for the face of the brand.</div></section>`}</div>
      <details class="card pl-det" ${p ? '' : 'open'}><summary><span><b>Your strategy</b><small>Used in the schedule, the ideas and the scripts.</small></span>${ic('down')}</summary>
        <form class="org-sform" id="org-s">
          <label><span>Face of the brand</span><input type="text" name="face" maxlength="200" value="${esc(s.face)}" placeholder="E.g. Ana, founder of the company"></label>
          <label><span>Goal</span><input type="text" name="goal" maxlength="300" value="${esc(s.goal)}" placeholder="E.g. Get more quote requests"></label>
          <label><span>Audience</span><input type="text" name="audience" maxlength="300" value="${esc(s.audience)}" placeholder="E.g. Owners of small businesses"></label>
          <button class="btn ghost" type="submit">${ic('check')}Save</button></form></details>`;
    $('#org-s', el).onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      try { const r = await api('/api/organic/settings', { method: 'PUT', body: Object.fromEntries(f) }); d.settings = r.settings; Object.assign(s, r.settings); toast('Strategy saved.'); } catch (e2) { toast(esc(e2.message), false); }
    };
    $('#org-gen', el).onclick = async (e) => {
      if (!d.configured) return toast('The AI is not connected yet.', false);
      const btn = e.currentTarget;
      if (next && !(await confirmBox({ title: 'Plan a new week?', body: `The current week is replaced. Scripts already written are kept.${d.planLimit.left === 1 ? '<br><b>This is the last one of this week.</b>' : ''}`, confirm: 'Plan a new week' }))) return;
      const r = await orgRun(btn, $('#org-box', el), 'Planning…', () => api('/api/organic/plan', { method: 'POST', body: { lang: orgLangNow() } }));
      if (r) { d.plan = r.plan; d.planLimit = r.planLimit; openRows.clear(); openDays.clear(); openDays.add(nextOf(r.plan.items)?.day); render(); toast('Week planned.'); }
    };
    const setDone = async (id, v) => {
      const mark = (val) => { d.plan.items = d.plan.items.map((x) => (x.id === id ? { ...x, done: val } : x)); render(); };
      mark(v); const n = nextOf(d.plan.items)?.day; if (v && n && !openDays.has(n)) { openDays.add(n); render(); }
      $(`[data-done="${id}"]`, el)?.focus();
      try { await api(`/api/organic/plan/items/${id}`, { method: 'PUT', body: { done: v } }); } catch (e) { mark(!v); toast(esc(e.message), false); }
    };
    $$('[data-script]', el).forEach((b) => b.onclick = () => scriptFrom({ itemId: b.dataset.script }, b));
    $$('[data-done]', el).forEach((c) => c.onchange = () => setDone(c.dataset.done, c.checked));
    $$('[data-post]', el).forEach((b) => b.onclick = () => setDone(b.dataset.post, true));
    $$('[data-day]', el).forEach((b) => b.onclick = () => { const n = +b.dataset.day, o = !openDays.has(n); openDays[o ? 'add' : 'delete'](n); b.setAttribute('aria-expanded', o); $('.pl-list', b.parentElement).hidden = !o; });
    $$('[data-polls]', el).forEach((b) => b.onclick = async () => {
      if (!d.configured) return toast('The AI is not connected yet.', false);
      const id = b.dataset.polls; making.add(id);
      const r = await orgRun(b, null, 'Creating…', () => api(`/api/organic/plan/items/${id}/polls`, { method: 'POST', body: { lang: orgLangNow() } }));
      making.delete(id); if (!r && el.isConnected) render();
      if (r) { d.plan.items = d.plan.items.map((x) => (x.id === id ? { ...x, polls: r.polls } : x)); openRows.add(id); if (el.isConnected) render(); toast('Polls ready.'); }
    });
    $$('[data-pcopy]', el).forEach((b) => b.onclick = async () => {
      const [id, i, j] = b.dataset.pcopy.split(':'), q = d.plan.items.find((x) => x.id === id).polls[i];
      try { await navigator.clipboard.writeText(j === undefined ? [q.question, ...q.options.map((o) => `- ${o.text}`)].join('\n') : q.options[j].reply); toast('Copied.'); } catch { toast('Could not copy.', false); }
    });
    $$('[data-more]', el).forEach((b) => b.onclick = () => { const o = !openRows.has(b.dataset.more); openRows[o ? 'add' : 'delete'](b.dataset.more); b.setAttribute('aria-expanded', o); $('.pl-more', b.closest('.pl-row')).hidden = !o; });
  };
  render();
}

async function viewIdeas() {
  const el = shell('ideas', 'Post ideas');
  caption('', '', 'Bank of organic post ideas created by the content agent from the account data and the niche.');
  el.innerHTML = skel(320);
  let d; try { d = await api('/api/organic'); } catch (e) { el.innerHTML = errBox(e); return; }
  const card = (x) => `<article class="card org-idea"><div class="org-ih">${orgChip(x.format)}${x.pillar ? `<small class="muted" data-no-tr>${esc(x.pillar)}</small>` : ''}<span class="spacer"></span><button class="btn ghost sm icon" data-del="${esc(x.id)}" aria-label="Delete idea" title="Delete">${ic('trash')}</button></div>
      <b data-no-tr>${esc(x.title)}</b>${x.hook ? `<p class="org-hook" data-no-tr>“${esc(x.hook)}”</p>` : ''}${x.why ? `<p class="ag-why" data-no-tr>${ic('bolt')}${esc(x.why)}</p>` : ''}
      <div class="org-iact">${x.scriptId ? `<a class="btn sm ghost" href="#/scripts?id=${esc(x.scriptId)}">${ic('film')}See script</a>` : `<button class="btn sm" data-script="${esc(x.id)}">${ic('pencil')}Write script</button>`}</div></article>`;
  const note = (b, t) => `<section class="card"><div class="empty" style="padding:32px 16px"><span class="empty-ic">${ic('bulb')}</span><b>${b}</b><span>${t}</span></div></section>`;
  const render = () => {
    const t = d.ideasToday, today = d.ideas.filter((x) => x.day === t.day), old = d.ideas.filter((x) => x.day !== t.day);
    const state = today.length ? `<div class="org-ideas">${today.map(card).join('')}</div>`
      : t.status === 'running' ? orgWorking(`Creating today's ideas…`, 'Looking at your numbers, your niche and your competitors · up to 2 min')
        : t.status === 'off' ? note('The AI is not connected yet.', '')
          : t.status === 'offline' ? note('Creation is paused', "Today's ideas arrive as soon as it is back.")
          : t.status === 'done' ? note('No ideas left today', 'New ideas arrive tomorrow morning.')
            : note("Today's ideas are not ready", t.tries >= 3 ? 'New ideas arrive tomorrow morning.' : `We will try again soon.`);
    el.innerHTML = head('Organic', 'Post ideas', `8 new ideas every day: 2 reels, 2 carousels, 2 stories and 2 single posts.`, `<a class="btn" href="#/scripts?new=1">${ic('plus')}New idea</a>`)
      + `<h2 class="org-h">Today's ideas</h2>${state}${old.length ? `<h2 class="org-h">Previous ideas</h2><div class="org-ideas">${old.map(card).join('')}</div>` : ''}`;
    $$('[data-script]', el).forEach((b) => b.onclick = () => scriptFrom({ ideaId: b.dataset.script }, b));
    $$('[data-del]', el).forEach((b) => b.onclick = async () => { await api(`/api/organic/ideas/${b.dataset.del}`, { method: 'DELETE' }).catch(() => {}); d.ideas = d.ideas.filter((x) => x.id !== b.dataset.del); render(); });
  };
  if (d.ideasToday.canRun) { try { d.ideasToday = (await api('/api/organic/ideas/today', { method: 'POST' })).ideasToday; } catch { /* the scheduler tries again */ } }
  render();
  let busy = false;
  if (d.ideasToday.status === 'running') every(async () => {
    if (busy || d.ideasToday.status !== 'running') return;
    busy = true;
    try {
      const n = await api('/api/organic');
      if (n.ideasToday.status !== 'running' && document.body.contains(el)) { d = n; render(); if (n.ideasToday.status === 'done') toast('New ideas ready.'); }
    } catch { /* next time */ } finally { busy = false; }
  }, 5000);
}

// ---------- videos keep being made on the server: status everywhere + notice when one is ready
const vidBadge = (v) => !v ? '' : v.status === 'ready' ? '<span class="org-vs ok">' + ic('check') + (v.mode === 'carousel' ? 'Images ready' : 'Video ready') + '</span>'
  : v.status === 'error' ? '<span class="org-vs err"><i></i>' + (v.mode === 'carousel' ? 'Images failed' : 'Video failed') + '</span>'
  : '<span class="org-vs run"><span class="spin"></span>' + (v.mode === 'carousel' ? 'Creating images…' : 'Making video…') + '</span>';
const VW = { timer: null, pending: new Set(), started: false };
async function videoWatch() {
  clearTimeout(VW.timer);
  if (!S.me?.user) return;
  let list = [];
  try { list = (await api('/api/organic/videos')).videos || []; } catch { VW.timer = setTimeout(videoWatch, 30000); return; }
  const latest = {};
  list.forEach((v) => { if (v.scriptId && !latest[v.scriptId]) latest[v.scriptId] = v; });
  $$('[data-vs]').forEach((b) => { b.innerHTML = vidBadge(latest[b.dataset.vs]); });
  list.forEach((v) => {
    if (VW.started && VW.pending.has(v.id) && v.status === 'ready') toast('Your video is ready. Open Organic → Scripts to see it.');
    if (VW.started && VW.pending.has(v.id) && v.status === 'error') toast('The video did not work. Open Organic → Scripts to try again.', false);
  });
  VW.pending = new Set(list.filter((v) => v.status === 'queued' || v.status === 'processing').map((v) => v.id));
  VW.started = true;
  if (VW.pending.size) VW.timer = setTimeout(videoWatch, 8000);
}

// ---------- videos of a script: "Generate with AI" (animated brand video) or "Edit with AI" (your recordings)
const VID_STEPS = [['prepare', 'Preparing the files'], ['voice', 'Creating the narration'], ['listen', 'Listening to the audio'], ['edit', 'Editing your video'], ['render', 'Rendering the video']];
const VID_CAR = [['prepare', 'Looking at your posts'], ['edit', 'Designing in the style of your posts'], ['render', 'Checking and drawing the images']];
const KIND_TITLE = { carousel: ['We are creating your carousel…', 'Your carousel'], post: ['We are creating your post…', 'Your post'], story: ['We are creating your stories…', 'Your stories'] };
const VID_GEN = [['prepare', 'Preparing the files'], ['edit', 'Writing the narration'], ['voice', 'Creating the narration'], ['listen', 'Syncing the captions'], ['art', 'Animating each scene'], ['render', 'Rendering the video']];
const AUDIO_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/x-m4a', wav: 'audio/wav', aac: 'audio/aac', mp4: 'video/mp4', mov: 'video/quicktime' };
// upload with progress (XMLHttpRequest shows the % for big videos)
function uploadWithProgress(file, onPct) {
  const type = file.type || AUDIO_TYPES[(file.name.split('.').pop() || '').toLowerCase()] || '';
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/uploads');
    x.setRequestHeader('content-type', type);
    x.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((100 * e.loaded) / e.total));
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not json */ } x.status < 300 ? resolve(j) : reject(new Error(j.error?.message || 'Upload failed')); };
    x.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    x.send(file);
  });
}
// a video inside the conversation (progress → player)
function vidJobHtml(v) {
  const steps = v.mode === 'edit' ? VID_STEPS : v.mode === 'carousel' ? VID_CAR : VID_GEN;
  if (v.status === 'ready' && v.images?.length) return `<div class="sc-vid ready"><div class="sc-slides${v.kind === 'story' ? ' tall' : ''}">${v.images.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener" class="sc-slide"><img src="${esc(u)}" alt="Slide ${i + 1}" loading="lazy"><span>${i + 1}</span></a>`).join('')}</div>
    <div class="sc-vidb"><small class="muted"><span data-no-tr>${v.images.length}</span> <span>${v.images.length === 1 ? 'image' : 'images'}</span> <span data-no-tr>· 1080 × ${v.kind === 'story' ? 1920 : 1350}</span></small>
      <div class="org-iact"><button class="btn sm" data-vuse="${esc(v.id)}">${ic('send')}Use in new post</button><button class="btn ghost sm" data-vzip="${esc(v.id)}">${ic('down')}Download</button><button class="btn ghost sm icon" data-vdel="${esc(v.id)}" aria-label="Delete" title="Delete">${ic('trash')}</button></div></div></div>`;
  if (v.status === 'ready') return `<div class="sc-vid ready"><video src="${esc(v.videoUrl)}" poster="${esc(v.thumbUrl || '')}" controls playsinline preload="metadata"></video>
    <div class="sc-vidb"><span class="chip green"><i></i>Ready</span><small class="muted">${v.mode === 'edit' ? 'Edited with AI' : 'Generated with AI'} · ${esc(String(Math.round(v.duration || 0)))}s</small>
      <div class="org-iact"><button class="btn sm" data-vuse="${esc(v.id)}">${ic('send')}Use in new post</button><a class="btn ghost sm" href="${esc(v.videoUrl)}" download>${ic('down')}Download</a><button class="btn ghost sm icon" data-vdel="${esc(v.id)}" aria-label="Delete video" title="Delete">${ic('trash')}</button></div></div></div>`;
  if (v.status === 'error') return `<div class="sc-vid"><div class="sc-vidb"><span class="chip red"><i></i>Did not work</span><small>${esc(v.error || '')}</small>
    <div class="org-iact"><button class="btn sm" data-vretry="${esc(v.id)}">${ic('refresh')}Try again</button><button class="btn ghost sm icon" data-vdel="${esc(v.id)}" aria-label="Delete video" title="Delete">${ic('trash')}</button></div></div></div>`;
  const n = v.status === 'queued' ? -1 : Math.max(0, steps.findIndex(([k]) => k === v.step));
  const pct = Math.round(((n + 1) / (steps.length + 1)) * 100);
  const now = v.status === 'queued' ? (v.position > 0 ? `In line · ${v.position} before` : 'Starting…') : steps[n]?.[1] || 'Making the video…';
  return `<div class="sc-vid"><div class="sc-vidb"><span class="sc-now"><span class="spin"></span>${now}</span>
    <div class="sc-bar"><i style="width:${Math.max(6, pct)}%"></i></div>
    <small class="muted">${v.mode === 'carousel' ? 'Takes about 2 minutes. You can close this page.' : 'Takes about 10 minutes. You can close this page: the video keeps being made.'}</small></div></div>`;
}
// modal: choose how the video is made, then it is made on the server
function videoModal(script, voices, onCreated) {
  const st = { mode: script.format === 'reel' ? 'generate' : 'carousel', files: { clips: [], voice: null, music: null }, sending: false, narr: voices.length ? 'tts' : 'none', tts: voices[0]?.id || null };
  let audio = null, playing = null;
  const u = S.me.user || {};
  const m = dialog('<div class="vm"></div>', 'vm-modal');
  const box = $('.vm', m.el);
  const pic = { post: ['image', 'Post image', 'One image'], story: ['layers', 'Story images', 'Vertical, ready to post'] }[script.format] || ['layers', 'Carousel', 'Images to swipe'];
  let MODES = [['generate', 'film', 'Animated video', 'We make everything'], ['edit', 'pencil', 'Edit my recording', 'You send the video'], ['carousel', ...pic]];
  // each format shows only what makes sense for it
  if (script.format !== 'reel') MODES.unshift(MODES.pop());
  if (script.format === 'carousel' || script.format === 'post') MODES = MODES.slice(0, 1);
  const ABOUT = { generate: 'Animated scenes with your colours and logo, narration and captions.', edit: 'We cut pauses and mistakes and add captions, title and your logo.', carousel: 'Made from the posts you already have: same colours, fonts and style of your feed.' };
  const MOOD = { animated: 'Animated', calm: 'Calm', deep: 'Deep' };
  const picked = (key) => (Array.isArray(st.files[key]) ? st.files[key] : st.files[key] ? [st.files[key]] : []);
  const fileList = (key) => picked(key).map((f, i) => `<li>${ic(key === 'clips' ? 'film' : 'play')}<span data-no-tr>${esc(f.name)}</span><small data-no-tr>${(f.size / 1048576).toFixed(1)} MB</small><button type="button" data-rm="${key}:${i}" aria-label="Remove">${ic('x')}</button></li>`).join('');
  const fileBox = (key, label, hint, accept, multi) => `<div class="vm-file"><label class="vm-drop ${key === 'music' ? 'slim' : ''}"><input type="file" data-f="${key}" accept="${accept}" ${multi ? 'multiple' : ''}><span class="vm-fi">${ic(picked(key).length && !multi ? 'refresh' : 'plus')}</span><span><b>${label}</b><small>${hint}</small></span></label>${picked(key).length ? `<ul class="vm-files">${fileList(key)}</ul>` : ''}</div>`;
  const opt = (val, on, avatar, name, small, play = '') => `<div class="vm-opt ${on ? 'on' : ''}"><label><input type="radio" name="narr" value="${val}" ${on ? 'checked' : ''}>${avatar}<span><b>${name}</b><small>${small}</small></span><i class="vm-tick">${ic('check')}</i></label>${play}</div>`;
  const stop = () => { if (audio) audio.pause(); audio = null; playing = null; $$('[data-play]', box).forEach((b) => { b.innerHTML = ic('play'); b.classList.remove('on'); }); };
  const AUDIO = 'audio/*,.mp3,.m4a,.wav,.aac';
  const render = () => {
    const edit = st.mode === 'edit', car = st.mode === 'carousel', top = $('.vm-b', box)?.scrollTop || 0;
    box.innerHTML = `<header class="vm-h"><div><h3>What do you want to create?</h3><small data-no-tr>${esc(script.title)}</small></div><button class="btn ghost sm icon" data-close aria-label="Close">${ic('x')}</button></header>
      <form id="vm-form"><div class="vm-b">
        ${MODES.length < 2 ? '' : `<div class="vm-tabs">${MODES.map(([k, icon, name, sub]) => `<button type="button" class="${st.mode === k ? 'on' : ''}" data-mode="${k}" aria-pressed="${st.mode === k}">${ic(icon)}<span><b>${name}</b><small>${sub}</small></span></button>`).join('')}</div>`}
        <p class="vm-about">${ABOUT[st.mode]}</p>
        ${edit ? `<section><h4>Your recordings</h4>${fileBox('clips', 'Add your videos', 'MP4 or MOV, in the order they should appear', 'video/mp4,video/quicktime,.mp4,.mov', true)}</section>` : ''}
        ${edit || car ? '' : `<section><h4>Who narrates?<small>Voices in Brazilian Portuguese</small></h4><div class="vm-opts">
          ${voices.map((x) => opt(`tts:${esc(x.id)}`, st.narr === 'tts' && st.tts === x.id, `<span class="vm-av ${esc(x.gender)}">${ic('user')}</span>`, `<span data-no-tr>${esc(x.name)}</span>`, `<span>${x.gender === 'female' ? 'Female voice' : 'Male voice'}</span> · <span>${MOOD[x.mood] || ''}</span>`, `<button type="button" class="vm-play" data-play="${esc(x.id)}" aria-label="Listen" title="Listen">${ic('play')}</button>`)).join('')}
          ${opt('upload', st.narr === 'upload', `<span class="vm-av">${ic('plus')}</span>`, 'My voice', 'Send an audio')}
          ${opt('none', st.narr === 'none', `<span class="vm-av">${ic('x')}</span>`, 'No narration', 'Captions and music')}</div>
          ${st.narr === 'upload' ? fileBox('voice', st.files.voice ? 'Change the audio' : 'Choose your audio', 'Your voice reading the script: MP3, M4A or WAV.', AUDIO, false) : ''}</section>`}
        ${car ? '' : `<section><h4>Music<small>Optional</small></h4>${fileBox('music', st.files.music ? 'Change the music' : 'Add a music', 'MP3 or M4A. It gets lower while someone is talking.', AUDIO, false)}</section>`}
      </div>
      <footer class="vm-f"><span class="vm-time" id="vm-pct">${car ? 'Ready in about 2 minutes' : 'Ready in about 10 minutes'}</span><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" ${st.sending ? 'disabled' : ''}>${st.sending ? '<span class="spin"></span>Sending…' : `${ic('bolt')}${edit ? 'Edit my video' : car ? 'Create images' : 'Generate video'}`}</button></footer></form>`;
    $('.vm-b', box).scrollTop = top;
    $$('[data-mode]', box).forEach((b) => b.onclick = () => { stop(); st.mode = b.dataset.mode; render(); $(`[data-mode="${st.mode}"]`, box)?.focus(); });
    $$('[data-f]', box).forEach((inp) => inp.onchange = () => { const k = inp.dataset.f, list = [...inp.files]; if (k === 'clips') st.files.clips.push(...list); else st.files[k] = list[0] || null; render(); });
    $$('[data-rm]', box).forEach((b) => b.onclick = () => { const [k, i] = b.dataset.rm.split(':'); if (k === 'clips') st.files.clips.splice(+i, 1); else st.files[k] = null; render(); });
    $$('input[name="narr"]', box).forEach((r) => r.onchange = () => { stop(); const [k, id] = r.value.split(':'); st.narr = k; if (id) st.tts = id; render(); $('input[name="narr"]:checked', box)?.focus(); });
    $$('[data-play]', box).forEach((b) => b.onclick = () => {
      const id = b.dataset.play, same = playing === id;
      stop(); if (same) return;
      if (st.narr !== 'tts' || st.tts !== id) { st.narr = 'tts'; st.tts = id; render(); b = $(`[data-play="${id}"]`, box); }
      playing = id; b.classList.add('on'); b.innerHTML = '<span class="spin"></span>';
      const a = audio = new Audio(`/api/organic/voices/${id}/sample?v=3`);
      a.onplaying = () => { if (audio === a) b.innerHTML = ic('pause'); };
      a.ontimeupdate = () => { if (!box.isConnected) a.pause(); }; // the window was closed
      a.onended = () => { if (audio === a) stop(); };
      a.onerror = () => { if (audio === a) { stop(); toast('Could not play the sample.', false); } };
      a.play().catch(() => {});
    });
    $('#vm-form', box).onsubmit = (e) => { e.preventDefault(); create(); };
  };
  async function create() {
    if (st.mode === 'edit' && !st.files.clips.length) return toast('Add at least one recorded video.', false);
    if (st.mode === 'generate' && st.narr === 'upload' && !st.files.voice) return toast('Choose the audio with your narration.', false);
    st.sending = true; render();
    const pct = (t) => { const el = $('#vm-pct', box); if (el) el.textContent = t; };
    try {
      const up = async (file, label) => (await uploadWithProgress(file, (p) => pct(`${label} ${p}%`))).url;
      const clips = [];
      for (const [i, c] of st.files.clips.entries()) clips.push(await up(c, `${tr0('Sending video')} ${i + 1}/${st.files.clips.length} ·`));
      const voice = st.mode === 'generate' && st.narr === 'upload' && st.files.voice ? await up(st.files.voice, `${tr0('Sending narration')} ·`) : null;
      const music = st.mode !== 'carousel' && st.files.music ? await up(st.files.music, `${tr0('Sending music')} ·`) : null;
      const r = await api('/api/organic/videos', { method: 'POST', body: { scriptId: script.id, mode: st.mode, clips, voice, music, tts: st.mode === 'generate' && st.narr === 'tts' ? st.tts : null } });
      if (audio) audio.pause();
      m.close();
      toast(st.mode === 'carousel' ? 'We are creating your images. You can close this page.' : 'We are creating your video. You can close this page: it keeps going.');
      onCreated(r.video); setTimeout(videoWatch, 1500);
      return;
    } catch (e) { toast(esc(e.message), false); }
    st.sending = false; render();
  }
  render();
}

async function viewScripts() {
  const el = shell('scripts', 'Scripts');
  el.classList.add('content-full');
  caption('', '', 'Ready-to-record video and carousel scripts written by the content agent for the face of the brand.');
  el.innerHTML = skel(320);
  let d; try { d = await api('/api/organic'); } catch (e) { el.innerHTML = errBox(e); return; }
  // the menu always opens a new script; links with ?id= open that script
  let cur = new URLSearchParams(location.hash.split('?')[1] || '').get('id') || null;
  const st = { q: '', videos: [], voices: [], timer: null, busy: false, side: false };
  const FNAME = { reel: 'Reel', carousel: 'Carousel', story: 'Story', post: 'Single post' };
  const asText = (x) => [x.title, [tr0(FNAME[x.format] || 'Reel'), x.duration].filter(Boolean).join(' · '), '', ...(x.format === 'reel' ? [`${tr0('Hook')}: ${x.hook}`, ''] : []), ...x.scenes.map((c) => x.format !== 'reel' ? `${x.format === 'post' ? '' : `${c.time}: `}${c.screen || c.say}${c.screen && c.say ? `\n${c.say}` : ''}\n` : null).filter(Boolean), ...(x.format !== 'reel' ? [] : x.scenes).map((c) => `[${c.time}] ${c.say}${c.screen ? `\n   ${tr0('On screen')}: ${c.screen}` : ''}${c.shot ? `\n   ${tr0('Shot')}: ${c.shot}` : ''}`), '', `CTA: ${x.cta}`, '', x.caption, '', x.hashtags.map((h) => '#' + h).join(' ')].join('\n');
  const dot = (v) => `<i class="sc-dot ${!v ? '' : v.status === 'ready' ? 'ok' : v.status === 'error' ? 'err' : 'run'}" data-vdot="${v ? esc(v.status) : ''}"></i>`;
  const desc = (y) => String(y.hook || y.scenes?.[0]?.say || '').replace(/\s+/g, ' ').slice(0, 90);
  // the script as Slace's message: animated cards
  const FMT = {
    reel: { hook: 'Hook · first 3 seconds', show: 'Show how to film', hide: 'Hide how to film', more: 'Caption, hashtags and recording tips', go: ['film', 'Make the video'] },
    carousel: { hook: 'Cover', show: 'Show the image ideas', hide: 'Hide the image ideas', more: 'Caption, hashtags and tips', go: ['layers', 'Create the images'] },
    story: { hook: 'First story', show: 'Show what appears', hide: 'Hide what appears', more: 'Caption, hashtags and tips', go: ['layers', 'Create the images'] },
    post: { hook: 'Headline', show: 'Show the image idea', hide: 'Hide the image idea', more: 'Caption, hashtags and tips', go: ['image', 'Create the image'] },
  };
  const fmt = (x) => FMT[x.format] || FMT.reel;
  const ctaBox = (x) => x.cta ? `<div class="sc-cta sc-in" style="--i:${(x.scenes || []).length + 1}">${ic('megaphone')}<div><small>Call to action</small><b data-no-tr>${esc(x.cta)}</b></div></div>` : '';
  // slides, stories and arts: the text that goes on the image (no seconds, no speech)
  const slideList = (x, cta) => `<ol class="sc-sl">${(x.scenes || []).map((c, i) => `<li class="sc-in" style="--i:${i + 1}"><span class="sc-n" data-no-tr>${i + 1}</span><div><b data-no-tr>${esc(c.screen || c.say)}</b>${c.screen && c.say ? `<p data-no-tr>${esc(c.say)}</p>` : ''}${c.shot ? `<div class="sc-det"><small><b>Image:</b> <span data-no-tr>${esc(c.shot)}</span></small></div>` : ''}</div></li>`).join('')}</ol>${cta}`;
  const scriptCard = (x, latest) => `<div class="sc-card${latest ? '' : ' old'}">
      <div class="sc-ch">${orgChip(x.format)}<b data-no-tr>${esc(x.title)}</b><small class="muted">${esc(x.duration || '')}</small></div>
      ${x.format !== 'reel' ? slideList(x, ctaBox(x)) : `<div class="sc-hook sc-in" style="--i:0"><small>${fmt(x).hook}</small><p data-no-tr>“${esc(x.hook)}”</p></div>
      <ol class="sc-scenes">${(x.scenes || []).map((c, i) => `<li class="sc-in" style="--i:${i + 1}"><span class="sc-t">${esc(c.time)}</span><div><p data-no-tr>${esc(c.say)}</p>${c.screen || c.shot ? `<div class="sc-det">${c.screen ? `<small><b>On screen:</b> <span data-no-tr>${esc(c.screen)}</span></small>` : ''}${c.shot ? `<small><b>Shot:</b> <span data-no-tr>${esc(c.shot)}</span></small>` : ''}</div>` : ''}</div></li>`).join('')}</ol>
      ${ctaBox(x)}`}
      <details class="sc-more"><summary>${ic('layers')}${fmt(x).more}</summary>
        <div class="sc-cap"><textarea rows="5" readonly data-no-tr>${esc(x.caption || '')}${(x.hashtags || []).length ? '\n\n' + x.hashtags.map((h) => '#' + h).join(' ') : ''}</textarea></div>
        ${(x.tips || []).length ? `<ul class="sc-tips">${x.tips.map((t) => `<li data-no-tr>${esc(t)}</li>`).join('')}</ul>` : ''}</details>
      ${latest ? `<div class="sc-acts"><button class="btn sm" data-genvid>${ic(fmt(x).go[0])}${fmt(x).go[1]}</button><button type="button" class="btn ghost sm" data-det>${ic('eye')}<span>${fmt(x).show}</span></button></div>` : ''}</div>`;
  const liaMsg = (inner, cls = '') => `<div class="ag-msg sc-msg ${cls}"><span class="ag-mav">${agentAv(30)}</span><div class="ag-mb">${inner}</div></div>`;
  const thread = (x) => {
    // old scripts have no conversation yet: the request + the script
    const msgs = x.messages?.length ? x.messages : [{ id: 'u0', role: 'user', text: x.title, at: x.createdAt }, { id: 'l0', role: 'lia', text: '', script: x, at: x.createdAt }];
    const lastScript = [...msgs].reverse().find((mm) => mm.script)?.id;
    const items = [...msgs.map((mm) => ({ at: mm.at, mm })), ...st.videos.filter((v) => v.scriptId === x.id).map((v) => ({ at: v.createdAt, v }))].sort((a, b) => String(a.at).localeCompare(String(b.at)));
    return items.map(({ mm, v }) => {
      if (v) return liaMsg(`<div class="ag-card-m sc-vmsg${v.mode === 'carousel' ? ' car' : ''}"><b class="sc-vt">${ic(v.mode === 'carousel' ? 'layers' : 'film')}${['queued', 'processing'].includes(v.status) ? (v.mode === 'edit' ? 'We are editing your video…' : v.mode === 'carousel' ? KIND_TITLE[v.kind || 'carousel'][0] : 'We are creating your video…') : v.mode === 'edit' ? 'Your edited video' : v.mode === 'carousel' ? KIND_TITLE[v.kind || 'carousel'][1] : 'Your video'}</b>${vidJobHtml(v)}</div>`, 'sc-pop');
      if (mm.role === 'user') return `<div class="ag-msg me sc-pop"><div class="ag-bub" data-no-tr>${esc(mm.text)}</div></div>`;
      return liaMsg(`${mm.text ? `<div class="ag-card-m sc-say" data-no-tr>${esc(mm.text)}</div>` : ''}${mm.script ? (mm.id === lastScript ? scriptCard({ ...mm.script, ...x }, true) : `<details class="sc-old"><summary>${ic('refresh')}Previous version</summary>${scriptCard(mm.script, false)}</details>`) : ''}`, 'sc-pop');
    }).join('');
  };
  const listHtml = () => {
    const q = st.q.toLowerCase();
    const list = d.scripts.filter((y) => !q || `${y.title} ${y.hook}`.toLowerCase().includes(q));
    return list.length ? list.map((y) => `<button type="button" class="sc-item ${y.id === cur ? 'on' : ''}" data-open="${esc(y.id)}">
        <span class="sc-it">${dot(d.videoStatus?.[y.id])}<b data-no-tr>${esc(y.title)}</b></span>
        <small class="sc-id" data-no-tr>${esc(desc(y))}</small>
        <small class="sc-im">${esc(tr0(y.format === 'carousel' ? 'Carousel' : y.format === 'story' ? 'Story' : y.format === 'post' ? 'Single post' : 'Reel'))} · ${esc(ago(y.updatedAt || y.createdAt))}<em class="org-vsw sc-vsx" data-vs="${esc(y.id)}">${vidBadge(d.videoStatus?.[y.id])}</em></small></button>`).join('')
      : `<small class="muted sc-none">${d.scripts.length ? 'Nothing found' : 'Your scripts appear here'}</small>`;
  };
  const welcome = () => `<div class="sc-welcome"><span class="sc-wav">${agentAv(64)}</span><h2>New script</h2><p>Choose the format and tell us the subject. We write everything from the posts and the niche of this account.</p>
      <div class="sc-sugs">${['A day in my life running the business', '3 mistakes my clients make', 'Before and after of a client', 'How it works, step by step'].map((t) => `<button type="button" class="sc-sug" data-sug="${esc(t)}">${ic('bolt')}<span>${t}</span></button>`).join('')}</div></div>`;
  const render = () => {
    const x = d.scripts.find((y) => y.id === cur);
    el.innerHTML = `<div class="sc-wrap ${st.side ? 'side-open' : ''}">
      <aside class="sc-side card">
        <button class="btn sc-new" id="sc-new">${ic('plus')}New script</button>
        <label class="sc-search">${ic('search')}<input type="search" id="sc-q" placeholder="Search scripts" value="${esc(st.q)}" autocomplete="off"></label>
        <small class="sc-lbl">Scripts</small>
        <div class="sc-list" id="sc-list">${listHtml()}</div>
      </aside>
      <section class="sc-main card">
        <header class="sc-head">
          <button class="btn ghost sm icon sc-tog" id="sc-tog" aria-label="Scripts">${ic('layers')}</button>
          ${x ? `<div class="sc-ht">${orgChip(x.format)}<b data-no-tr>${esc(x.title)}</b>${dot(st.videos.find((v) => v.scriptId === x.id) || d.videoStatus?.[x.id])}</div><span class="spacer"></span>
            <button class="btn sm sc-gen" data-genvid>${ic(fmt(x).go[0])}${fmt(x).go[1]}</button><button class="btn ghost sm icon" data-copy aria-label="Copy script" title="Copy script">${ic('layers')}</button><button class="btn ghost sm icon" id="sc-del" aria-label="Delete script" title="Delete">${ic('trash')}</button>`
            : `<div class="sc-ht"><b>New script</b></div><span class="spacer"></span>`}
        </header>
        <div class="sc-thread ag-thread" id="sc-thread">${x ? thread(x) : welcome()}</div>
        <form class="sc-compose" id="sc-form">
          ${x ? '' : `<select id="sc-f" class="sel" aria-label="Format"><option value="reel">Reel</option><option value="carousel">Carousel</option><option value="story">Story</option><option value="post">Single post</option></select>`}
          <textarea id="sc-in" rows="1" maxlength="1500" placeholder="${x ? 'Ask for a change: shorter, another hook, more fun…' : 'What is the subject? e.g. 3 mistakes my clients make'}"></textarea>
          <button class="btn icon sc-send" type="submit" aria-label="Send" ${st.busy ? 'disabled' : ''}>${st.busy ? '<span class="spin"></span>' : ic('send')}</button>
        </form>
      </section></div>`;
    const th = $('#sc-thread', el); th.scrollTop = th.scrollHeight;
    bind(x);
  };
  const typing = (label) => { const th = $('#sc-thread', el); th.insertAdjacentHTML('beforeend', liaMsg(`<div class="ag-card-m ag-think"><span class="ag-dots"><i></i><i></i><i></i></span><span><b>Writing…</b><small>${label}</small></span></div>`, 'sc-pop')); th.scrollTop = th.scrollHeight; };
  const open = (id) => { cur = id; st.side = false; history.replaceState(null, '', id ? `#/scripts?id=${id}` : '#/scripts?new=1'); render(); };
  async function send(text) {
    if (!d.configured) return toast('The AI is not connected yet.', false);
    text = text.trim(); if (!text || st.busy) return;
    const x = d.scripts.find((y) => y.id === cur);
    st.busy = true;
    const th = $('#sc-thread', el);
    if (!x) th.innerHTML = '';
    th.insertAdjacentHTML('beforeend', `<div class="ag-msg me sc-pop"><div class="ag-bub" data-no-tr>${esc(text)}</div></div>`);
    typing(x ? 'Applying your change · up to 1 min' : 'Writing the texts and the caption · up to 1 min');
    $('#sc-in', el).value = ''; $('.sc-send', el).disabled = true;
    try {
      if (x) {
        const r = await api(`/api/organic/scripts/${x.id}/chat`, { method: 'POST', body: { text, lang: orgLangNow() } });
        d.scripts = d.scripts.map((y) => (y.id === x.id ? r.script : y));
      } else {
        const r = await api('/api/organic/scripts', { method: 'POST', body: { topic: text, format: $('#sc-f', el)?.value || 'reel', lang: orgLangNow() } });
        d.scripts.unshift(r.script); cur = r.script.id; if (document.body.contains($('#sc-thread', el))) history.replaceState(null, '', `#/scripts?id=${cur}`);
      }
    } catch (e) { toast(esc(e.message), false); }
    st.busy = false; render();
  }
  function bind(x) {
    $('#sc-new', el).onclick = () => open(null);
    $('#sc-tog', el).onclick = () => { st.side = !st.side; $('.sc-wrap', el).classList.toggle('side-open', st.side); };
    $('#sc-q', el).oninput = (e) => { st.q = e.target.value; $('#sc-list', el).innerHTML = listHtml(); bindList(); };
    bindList();
    const inp = $('#sc-in', el);
    const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(160, inp.scrollHeight) + 'px'; };
    inp.oninput = grow;
    inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(inp.value); } };
    $('#sc-form', el).onsubmit = (e) => { e.preventDefault(); send(inp.value); };
    $$('[data-sug]', el).forEach((b) => b.onclick = () => { inp.value = tr0(b.dataset.sug) === b.dataset.sug ? b.querySelector('span').textContent : tr0(b.dataset.sug); inp.focus(); grow(); });
    if (!x) return;
    $$('[data-det]', el).forEach((b) => b.onclick = () => { const c = b.closest('.sc-card'); const on = c.classList.toggle('det'); $('span', b).textContent = tr0(on ? fmt(x).hide : fmt(x).show); });
    $$('[data-copy]', el).forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(asText(x)); toast('Script copied.'); } catch { toast('Could not copy.', false); } });
    $$('[data-genvid]', el).forEach((b) => b.onclick = () => videoModal(x, st.voices, (v) => { st.videos.unshift({ ...v, position: 0 }); d.videoStatus = { ...(d.videoStatus || {}), [x.id]: v }; render(); poll(); }));
    $('#sc-del', el).onclick = async () => {
      if (!(await confirmBox({ title: 'Delete this script?', body: 'It is removed from the list.', confirm: 'Delete', danger: true }))) return;
      await api(`/api/organic/scripts/${x.id}`, { method: 'DELETE' }).catch(() => {}); d.scripts = d.scripts.filter((y) => y.id !== x.id); open(d.scripts[0]?.id || null);
    };
    $$('[data-vdel]', el).forEach((b) => b.onclick = async () => {
      if (!(await confirmBox({ title: 'Delete this video?', body: 'It is removed from the list.', confirm: 'Delete', danger: true }))) return;
      try { await api(`/api/organic/videos/${b.dataset.vdel}`, { method: 'DELETE' }); st.videos = st.videos.filter((v) => v.id !== b.dataset.vdel); render(); } catch (e2) { toast(esc(e2.message), false); }
    });
    $$('[data-vretry]', el).forEach((b) => b.onclick = async () => {
      b.disabled = true;
      try { const r = await api(`/api/organic/videos/${b.dataset.vretry}/retry`, { method: 'POST' }); st.videos = st.videos.map((v) => (v.id === r.video.id ? { ...r.video, position: 0 } : v)); render(); poll(); setTimeout(videoWatch, 1500); toast('We are creating your video again.'); } catch (e2) { b.disabled = false; toast(esc(e2.message), false); }
    });
    $$('[data-vzip]', el).forEach((b) => b.onclick = async () => {
      const v = st.videos.find((y) => y.id === b.dataset.vzip);
      for (const [i, u] of v.images.entries()) {
        try { const bl = await (await fetch(u)).blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `slide-${i + 1}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); await new Promise((r) => setTimeout(r, 300)); } catch { /* skip */ }
      }
    });
    $$('[data-vuse]', el).forEach((b) => b.onclick = () => {
      const v = st.videos.find((y) => y.id === b.dataset.vuse);
      const cap = [v.caption, (v.hashtags || []).map((h) => '#' + h).join(' ')].filter(Boolean).join('\n\n');
      if (v.images?.length === 1 || (v.images?.length && v.kind === 'story')) { sessionStorage.setItem('draftPost', JSON.stringify({ url: v.images[0], caption: v.kind === 'story' ? '' : cap, type: v.kind === 'story' ? 'STORIES' : 'IMAGE' })); location.hash = '#/create'; return; }
      if (v.images?.length) { sessionStorage.setItem('draftPost', JSON.stringify({ urls: v.images, caption: cap, type: 'CAROUSEL' })); location.hash = '#/create'; return; }
      sessionStorage.setItem('draftPost', JSON.stringify({ url: v.videoUrl, caption: [v.caption, (v.hashtags || []).map((h) => '#' + h).join(' ')].filter(Boolean).join('\n\n'), type: 'REELS' }));
      location.hash = '#/create';
    });
  }
  function bindList() { $$('[data-open]', el).forEach((b) => b.onclick = () => open(b.dataset.open)); }
  // videos of all scripts (status dots + videos inside each conversation)
  async function loadVideos() {
    try {
      const r = await api('/api/organic/videos');
      st.videos = r.videos || []; st.voices = r.voices || [];
      const latest = {};
      st.videos.forEach((v) => { if (v.scriptId && !latest[v.scriptId]) latest[v.scriptId] = v; });
      d.videoStatus = latest;
    } catch { /* keep */ }
  }
  function poll() {
    clearTimeout(st.timer);
    st.timer = setTimeout(async () => {
      if (!document.body.contains($('#sc-thread', el) || document.createElement('i'))) return;
      const before = JSON.stringify(st.videos.map((v) => [v.id, v.status, v.step]));
      await loadVideos();
      if (JSON.stringify(st.videos.map((v) => [v.id, v.status, v.step])) !== before && !st.busy && !document.activeElement?.matches('#sc-in')) {
        const y = $('#sc-thread', el)?.scrollTop; render(); if (y != null) $('#sc-thread', el).scrollTop = y;
      }
      if (st.videos.some((v) => v.status === 'queued' || v.status === 'processing')) poll();
    }, 5000);
  }
  await loadVideos();
  render();
  if (st.videos.some((v) => v.status === 'queued' || v.status === 'processing')) poll();
}

// ---------------------------------------------------------------- router
const ROUTES = { home: viewHome, overview: viewOverview, dashboard: viewDashboard, campaigns: viewCampaigns, audiences: viewAudiences, contents: viewContents, lives: viewLives, posts: viewPosts, create: viewCreate, comments: viewComments, inbox: viewInbox, automations: viewAutomations, agent: viewAgent, planner: viewPlanner, ideas: viewIdeas, scripts: viewScripts, insights: viewDashboard, health: viewHealth, settings: viewSettings, account: viewAccount, billing: viewBilling };
let onLeave = null; // what the open page still has to save before another one is drawn
function route() {
  if (onLeave) { const f = onLeave; onLeave = null; f(); }
  clearTimers();
  const key = (location.hash.replace(/^#\//, '') || '').split('?')[0];
  if (location.search.includes('error=') && S.me.member) history.replaceState(null, '', location.pathname + location.hash);
  if (location.search.includes('limit=accounts') && S.me.member) {
    history.replaceState(null, '', location.pathname + location.hash);
    const u = usage();
    setTimeout(() => upgradeBox(`Your plan allows ${u.accountsLimit} Instagram account${u.accountsLimit === 1 ? '' : 's'}, so the extra account was not connected. Upgrade to connect more.`, myPlan()?.id === 'start' ? 'growth' : 'pro'), 300);
  }
  const invite = key === 'signup' && new URLSearchParams(location.hash.split('?')[1] || '').get('invite');
  if (invite) return void viewInvite(invite);
  // 1) not logged in → login / sign up
  if (!S.me.member) return key === 'signup' ? viewSignup() : viewLogin();
  // 2) sign-up not finished → plan, then payment
  if (!S.me.member.plan || key === 'signup') return viewSignup();
  // 3) no Instagram account yet → connect
  if (!S.me.connected) return landing();
  const fallback = S.review ? 'dashboard' : 'overview'; // open straight on the Overview of the selected account
  const fn = ROUTES[key] || ROUTES[fallback];
  if (!ROUTES[key]) history.replaceState(null, '', '#/' + fallback);
  window.scrollTo(0, 0);
  fn().catch((e) => { const v = $('#view'); if (v) v.innerHTML = errBox(e); });
}
window.addEventListener('hashchange', route);
(async () => {
  initLang(S.review); // Portuguese; App Review mode (?review=1) uses English
  S.me = await (await fetch('/api/me')).json();
  if (/^#\/(home|login)?(\?|$)/.test(location.hash || '#/') && S.me.member) history.replaceState(null, '', location.pathname + location.search + '#/start');
  route();
})();
