// Slace — backend
// Instagram API with Unified Login (Facebook Login for Business configuration with Instagram assets).
// Calls go to graph.facebook.com/{ig-user-id}/... with a business integration system-user token.
// Tokens never reach the browser. Every Graph call is logged without tokens (lib/graph.js).
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { spawn, spawnSync } from 'node:child_process';
import * as store from './lib/store.js';
import { graph, initGraph, healthReport, GraphError } from './lib/graph.js';
import { legalPage } from './lib/legal.js';
import { agentConfigured, agentOnline, agentEngine, askJSON, makeImage, imagePrompt, BRAND_SYSTEM, IDEAS_SYSTEM, CHAT_SYSTEM, REFS_SYSTEM, ORG_PLAN_SYSTEM, ORG_POLLS_SYSTEM, ORG_IDEAS_SYSTEM, orgScriptSystem, orgScriptChatSystem, VIDEO_EDIT_SYSTEM, VIDEO_MOTION_SYSTEM, VIDEO_ART_SYSTEM, CAROUSEL_SYSTEM } from './lib/agent.js';
import { startBridge } from './lib/bridge.js';
import { editVideo, motionVideo, VideoError, VOICES, voiceLang, speak, colorsOf, dataUrl as dataUrlOf } from './lib/video.js';
import { cleanDesign, headline, ICON_NAMES, ICON_HINTS, BRAND_NAMES } from './lib/motion.js';
import { cleanStyle } from './lib/layout.js';
import { cleanCarousel, renderCarousel } from './lib/carousel.js';
import { hfVoice } from './lib/higgsfield.js';

try { process.loadEnvFile(); } catch { /* no .env file */ }

const cfg = {
  appId: process.env.META_APP_ID || '',
  appSecret: process.env.META_APP_SECRET || '',
  configId: process.env.META_LOGIN_CONFIG_ID || '',
  version: process.env.GRAPH_VERSION || 'v24.0',
  baseUrl: (process.env.BASE_URL || 'http://localhost:3001').replace(/\/$/, ''),
  port: Number(process.env.PORT || 3001),
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  verifyToken: process.env.WEBHOOK_VERIFY_TOKEN || '',
  graphBase: process.env.GRAPH_BASE || 'https://graph.facebook.com',
  dialogBase: process.env.DIALOG_BASE || 'https://www.facebook.com',
  appsecretProof: process.env.APPSECRET_PROOF !== '0',
  autoSyncMinutes: Number(process.env.AUTO_SYNC_MINUTES || 0),
};
const REDIRECT_URI = `${cfg.baseUrl}/auth/instagram/callback`;
export const SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_comments',
  'instagram_manage_messages',
  'instagram_manage_insights',
];
const PB = 'instagram_basic', PP = 'instagram_content_publish', PC = 'instagram_manage_comments', PM = 'instagram_manage_messages', PI = 'instagram_manage_insights';
const UPLOAD_DIR = path.resolve('data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

store.initStore(cfg.secret);
initGraph(cfg);

const app = express();
app.set('trust proxy', 1);
// Keep the raw body: webhook signatures are computed over the exact bytes Meta sent.
app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: false }));

// ---------- cookies / session
const SECURE = cfg.baseUrl.startsWith('https://');
function sign(v) { return v + '.' + crypto.createHmac('sha256', cfg.secret).update(v).digest('base64url'); }
function unsign(s) {
  if (!s) return null;
  const i = s.lastIndexOf('.');
  const v = s.slice(0, i);
  const expected = sign(v);
  return expected.length === s.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(s)) ? v : null;
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map((c) => {
    const i = c.indexOf('=');
    return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())];
  }));
}
function setCookie(res, name, value, maxAgeSec) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSec}`];
  if (SECURE) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

// A session can hold several connected Instagram accounts; one of them is active.
app.use((req, _res, next) => {
  const sid = unsign(cookies(req).wsid);
  const s = store.getSession(sid);
  req.sid = s ? sid : null;
  req.session = s;
  req.member = s?.memberId ? store.get('members', s.memberId) : null;
  if (s && req.member && Date.now() - (s.renewedAt || 0) > 24 * 3600e3) {
    // sliding session: renew the cookie (1 year) at most once a day, so members stay logged in
    store.updateSession(sid, { renewedAt: Date.now() });
    setCookie(_res, 'wsid', sign(sid), 60 * 60 * 24 * 365);
  }
  if (s && req.member) {
    // the member's Instagram accounts are the source of truth (works on any browser)
    const accounts = (req.member.igAccounts || []).filter((id) => store.getUser(id));
    s.accounts = accounts;
    if (!accounts.includes(s.userId)) s.userId = (accounts.includes(req.member.lastAccountId) ? req.member.lastAccountId : accounts[0]) || null;
  }
  // each browser tab says which account it shows: a switch made in another tab never sends content to the wrong account
  const tab = String(req.headers['x-slace-account'] || '');
  const activeId = !tab ? s?.userId : (s?.accounts || []).includes(tab) ? tab : null;
  req.user = activeId && req.member ? store.getUser(activeId) : null;
  next();
});

function requireMember(req, res, next) {
  if (!req.member) return res.status(401).json({ error: { message: 'Please log in.', code: 'NOT_LOGGED_IN' } });
  next();
}
function requireUser(req, res, next) {
  if (!req.member) return res.status(401).json({ error: { message: 'Please log in.', code: 'NOT_LOGGED_IN' } });
  // user tokens last about 60 days: once expired the account shows "Reconnect"
  if (req.user && !req.user.tokenInvalid && req.user.tokenExpiresAt && Date.parse(req.user.tokenExpiresAt) < Date.now()) req.user = store.upsertUser(req.user.id, { tokenInvalid: true }) || { ...req.user, tokenInvalid: true };
  if (!req.user || !store.userToken(req.user.id) || req.user.tokenInvalid) return res.status(401).json({ error: { message: 'Not connected to Instagram', code: 'NOT_CONNECTED' } });
  req.token = store.userToken(req.user.id);
  next();
}

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (e instanceof GraphError) {
    if (e.tokenInvalid && req.user) store.upsertUser(req.user.id, { tokenInvalid: true });
    return res.status(e.status >= 400 && e.status < 600 ? e.status : 502).json({
      error: { message: e.message, code: e.code, subcode: e.subcode, fbtrace_id: e.fbtrace_id, tokenInvalid: e.tokenInvalid, rateLimited: e.rateLimited },
    });
  }
  if (e.httpStatus) return res.status(e.httpStatus).json({ error: { message: e.message, ...(e.code ? { code: e.code } : {}), ...(e.upgrade ? { upgrade: e.upgrade } : {}) } });
  console.error(e);
  res.status(500).json({ error: { message: e.message || 'Internal error' } });
});
const bad = (message, httpStatus = 400) => Object.assign(new Error(message), { httpStatus });

const call = (req, method, p, params, permission, extra = {}) =>
  graph(method, p, { token: req.token, params, userId: req.user?.id, permission, ...extra });
const callAs = (u, method, p, params, permission, extra = {}) =>
  graph(method, p, { token: store.userToken(u.id), params, userId: u.id, permission, ...extra });

const safeId = (v) => {
  const s = String(v || '');
  if (!/^[\w=-]{1,200}$/.test(s)) throw bad('Invalid id');
  return s;
};

// ---------- Unified Login (Facebook Login for Business configuration "Instagram Login Compatible")
app.get('/auth/instagram', (req, res) => {
  if (!req.member) return res.redirect('/#/login');
  if (!cfg.appId || !cfg.appSecret || !cfg.configId) return res.redirect('/?error=' + encodeURIComponent('META_APP_ID / META_APP_SECRET / META_LOGIN_CONFIG_ID are not configured on the server.'));
  const state = crypto.randomBytes(16).toString('hex');
  setCookie(res, 'wstate', sign(state), 600);
  const u = new URL(`${cfg.dialogBase}/${cfg.version}/dialog/oauth`);
  u.searchParams.set('client_id', cfg.appId);
  u.searchParams.set('config_id', cfg.configId);
  u.searchParams.set('redirect_uri', REDIRECT_URI);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('override_default_response_type', 'true');
  u.searchParams.set('state', state);
  u.searchParams.set('prompt', 'login');
  res.redirect(u.toString());
});

const appToken = () => `${cfg.appId}|${cfg.appSecret}`;

app.get('/auth/instagram/callback', async (req, res) => {
  const fail = (msg) => res.redirect('/?error=' + encodeURIComponent(msg));
  try {
    if (req.query.error) return fail(req.query.error_description || req.query.error_reason || 'Login was cancelled.');
    const state = unsign(cookies(req).wstate);
    setCookie(res, 'wstate', '', 0);
    if (!state || state !== req.query.state) return fail('Login session expired. Please try again.');

    // 1) code -> access token. Works with both configuration types:
    //    system-user token (business portfolio) or user access token (the person picks the Instagram account).
    const r = await graph('GET', '/oauth/access_token', {
      permission: 'login',
      params: { client_id: cfg.appId, client_secret: cfg.appSecret, redirect_uri: REDIRECT_URI, code: String(req.query.code || '') },
    });
    let token = r.access_token;
    const debug = async (t) => { try { return (await graph('GET', '/debug_token', { permission: 'login', token: null, params: { input_token: t, access_token: appToken() } })).data || {}; } catch { return {}; } };
    let d = await debug(token);

    // 2) a short-lived user token becomes a long-lived one (about 60 days)
    const short = d.type === 'USER' && d.expires_at && d.expires_at * 1000 - Date.now() < 7 * 864e5;
    if (short) {
      try {
        const x = await graph('GET', '/oauth/access_token', { permission: 'login', token: null, params: { grant_type: 'fb_exchange_token', client_id: cfg.appId, client_secret: cfg.appSecret, fb_exchange_token: token } });
        if (x.access_token) { token = x.access_token; d = await debug(token); }
      } catch { /* keep the short token */ }
    }
    const granted = d.scopes || [];
    const expiresAt = d.expires_at ? new Date(d.expires_at * 1000).toISOString() : null;
    const ownerId = d.user_id ? String(d.user_id) : null;

    // 3) Instagram professional accounts the person shared during login
    const found = new Map();
    try { // system-user token
      const acc = await graph('GET', '/me/assigned_instagram_accounts', { token, permission: PB, params: { fields: 'id,username', limit: 50 } });
      for (const a of acc.data || []) found.set(String(a.id), a.username);
    } catch { /* user token: not available */ }
    // user token: the accounts chosen in the login are the targets of the instagram_* permissions
    for (const g of d.granular_scopes || []) if (/^instagram_/.test(g.scope)) for (const id of g.target_ids || []) if (!found.has(String(id))) found.set(String(id), null);
    if (!found.size) {
      try { // fallback: Instagram accounts linked to the person's Pages
        const pg = await graph('GET', '/me/accounts', { token, permission: PB, params: { fields: 'instagram_business_account{id,username}', limit: 50 } });
        for (const x of pg.data || []) if (x.instagram_business_account?.id) found.set(String(x.instagram_business_account.id), x.instagram_business_account.username);
      } catch { /* optional */ }
    }
    const list = [...found].map(([id, username]) => ({ id, username }));
    if (!list.length) return fail('No Instagram professional account was shared. Log in again and select your Instagram account.');

    const ids = [];
    for (const a of list) {
      const id = String(a.id);
      let p = {};
      try { p = await graph('GET', `/${id}`, { token, permission: PB, params: { fields: 'id,username,name,profile_picture_url,followers_count,media_count' } }); } catch { /* keep basic data */ }
      store.upsertUser(id, {
        username: p.username || a.username,
        name: p.name || p.username || a.username,
        picture: p.profile_picture_url || null,
        accountType: 'professional',
        ownerId,
        token: store.encrypt(token),
        tokenInvalid: false,
        tokenExpiresAt: expiresAt,
        grantedScopes: granted,
        connectedAt: new Date().toISOString(),
      });
      store.snapFollowers(id, p.followers_count);
      subscribeWebhooks(store.getUser(id)).catch(() => {});
      ids.push(id);
    }

    // Attach the accounts to the logged-in member (they stay available on any device).
    if (!req.member) return fail('Please log in again and reconnect Instagram.');
    const have = (req.member.igAccounts || []).filter((id) => store.getUser(id));
    const max = effPlan(req.member).limits.accounts;
    const fresh = ids.filter((id) => !have.includes(id));
    const room = Math.max(0, max - have.length);
    const added = fresh.slice(0, room), refused = fresh.slice(room);
    // accounts over the plan limit are not kept
    for (const id of refused) if (!store.list('members').some((m) => m.id !== req.member.id && (m.igAccounts || []).includes(id))) store.deleteUser?.(id);
    store.put('members', { id: req.member.id, igAccounts: [...new Set([...have, ...added])] });
    const open = ids.find((id) => have.includes(id) || added.includes(id));
    if (open) {
      store.updateSession(req.sid, { userId: open });
      store.put('members', { id: req.member.id, lastAccountId: open });
    }
    if (refused.length) return res.redirect(`/?limit=accounts#/${open ? 'dashboard' : 'home'}`);
    res.redirect('/#/start');
  } catch (e) {
    fail(e.message || 'Could not complete login.');
  }
});

app.post('/auth/logout', (req, res) => {
  if (req.sid) store.destroySession(req.sid);
  setCookie(res, 'wsid', '', 0);
  res.json({ ok: true });
});

// ---------- panel members (email + password)
const scryptAsync = (pw, salt) => new Promise((ok, ko) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? ko(e) : ok(k))));
async function hashPassword(pw) { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString('base64')}$${(await scryptAsync(pw, salt)).toString('base64')}`; }
async function checkPassword(pw, stored) {
  const [, salt, hash] = String(stored || '').split('$');
  if (!salt || !hash) return false;
  const k = await scryptAsync(pw, Buffer.from(salt, 'base64'));
  const h = Buffer.from(hash, 'base64');
  return h.length === k.length && crypto.timingSafeEqual(h, k);
}
const onlyDigits = (v) => String(v || '').replace(/\D/g, '');
function validCPF(c) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
function validCNPJ(c) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const dv = (n) => { const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = w.reduce((a, x, i) => a + x * +c[i], 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +c[12] && dv(13) === +c[13];
}
// Plans: what each one can use. campaignsPerMonth null = unlimited.
const PLANS = {
  start: { id: 'start', name: 'Start', price: 97, limits: { accounts: 1, campaignsPerMonth: 3, agentImagesPerMonth: 10 }, features: { sheets: false, automations: false, live: false } },
  growth: { id: 'growth', name: 'Growth', price: 149.9, limits: { accounts: 2, campaignsPerMonth: 10, agentImagesPerMonth: 30 }, features: { sheets: true, automations: true, live: false } },
  pro: { id: 'pro', name: 'Pro', price: 247, limits: { accounts: 5, campaignsPerMonth: null, agentImagesPerMonth: 100 }, features: { sheets: true, automations: true, live: true } },
};
const LEGACY_PLAN = { starter: 'start', business: 'pro' };
// Admin (set on the server only, never through the API): every feature, no limits, no payment.
const ADMIN_PLAN = { id: 'admin', name: 'Admin', price: 0, limits: { accounts: 100, campaignsPerMonth: null, agentImagesPerMonth: null }, features: { sheets: true, automations: true, live: true } };
const planOf = (m) => (m?.role === 'admin' ? ADMIN_PLAN : PLANS[m?.plan] || PLANS[LEGACY_PLAN[m?.plan]] || null);
const effPlan = (m) => planOf(m) || PLANS.start;
const FEATURE_PLAN = { sheets: 'growth', automations: 'growth', live: 'pro' };
const FEATURE_MSG = { sheets: 'Spreadsheet audiences are available from the Growth plan.', automations: 'Automations are available from the Growth plan.', live: 'Live is available on the Pro plan.' };
const planError = (message, upgrade) => Object.assign(new Error(message), { httpStatus: 403, code: 'PLAN_LIMIT', upgrade });
const monthKey = () => new Date().toISOString().slice(0, 7);
const campaignsUsed = (m) => (m?.usage?.[monthKey()] || []).length;
function needFeature(member, f) { if (!effPlan(member).features[f]) throw planError(FEATURE_MSG[f], FEATURE_PLAN[f]); }
const requireFeature = (f) => (req, res, next) => {
  if (!effPlan(req.member).features[f]) return res.status(403).json({ error: { message: FEATURE_MSG[f], code: 'PLAN_LIMIT', upgrade: FEATURE_PLAN[f] } });
  next();
};
// A campaign counts once per month, when it is first scheduled or sent (deleting it does not give the slot back).
function chargeCampaign(member, campaignId) {
  if (!member) return;
  const key = monthKey();
  const used = member.usage?.[key] || [];
  if (used.includes(campaignId)) return;
  const max = effPlan(member).limits.campaignsPerMonth;
  if (max != null && used.length >= max) throw planError(`You used the ${max} campaigns of your plan this month. Upgrade to send more.`, effPlan(member).id === 'start' ? 'growth' : 'pro');
  store.put('members', { id: member.id, usage: { [key]: [...used, campaignId] } });
  member.usage = { [key]: [...used, campaignId] };
}
const isSheetAudience = (a) => a?.type === 'list' && (a.source === 'sheet' || (!a.source && !!a.fileName));
function checkCampaign(member, c) {
  const a = getAudience(c.userId, c.audienceId);
  if (isSheetAudience(a)) needFeature(member, 'sheets');
  chargeCampaign(member, c.id);
}
const usageOf = (m) => {
  const pl = effPlan(m);
  return { campaignsThisMonth: campaignsUsed(m), campaignsLimit: pl.limits.campaignsPerMonth, accounts: (m?.igAccounts || []).filter((id) => store.getUser(id)).length, accountsLimit: pl.limits.accounts, agentImages: m?.agentUsage?.[monthKey()] || 0, agentImagesLimit: pl.limits.agentImagesPerMonth ?? null };
};
const pubMember = (m) => m && ({
  id: m.id, name: m.name, email: m.email, phone: m.phone, doc: m.doc ? (m.doc.length === 11 ? `***.${m.doc.slice(3, 6)}.***-${m.doc.slice(9)}` : `**.${m.doc.slice(2, 5)}.***/****-${m.doc.slice(12)}`) : null, docType: m.docType,
  plan: planOf(m), usage: usageOf(m), planStatus: m.planStatus || 'none', createdAt: m.createdAt,
});
// login throttle: 8 failed attempts per email or IP in 15 minutes
const attempts = new Map();
const throttled = (k) => { const a = attempts.get(k); return a && a.n >= 8 && Date.now() - a.t < 15 * 60e3; };
const failAttempt = (k) => { const a = attempts.get(k); attempts.set(k, a && Date.now() - a.t < 15 * 60e3 ? { n: a.n + 1, t: a.t } : { n: 1, t: Date.now() }); };
function startMemberSession(req, res, member) {
  if (req.sid) store.destroySession(req.sid);
  const accounts = member.igAccounts || [];
  // open on the account the member used last
  const sid = store.createSession(accounts.includes(member.lastAccountId) ? member.lastAccountId : accounts[0] || null);
  store.updateSession(sid, { memberId: member.id, renewedAt: Date.now() });
  setCookie(res, 'wsid', sign(sid), 60 * 60 * 24 * 365);
}

// Invitations: a personal link (valid once, for a few days) opens the sign-up with everything unlocked. The person chooses the password.
// data/invites.json is written on the server only: [{ hash: sha256 of the token, email, exp }]
const INVITES = path.resolve('data', 'invites.json');
const readInvites = () => { try { const l = JSON.parse(fs.readFileSync(INVITES, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; } };
const findInvite = (t) => { const h = crypto.createHash('sha256').update(String(t || '')).digest('hex'); return t ? readInvites().find((x) => x.hash === h && Date.parse(x.exp) > Date.now()) || null : null; };
const BAD_INVITE = 'This invitation is no longer valid. Ask for a new link.';
app.post('/api/auth/invite', (req, res) => {
  const k = `inv:${req.ip}`;
  if (throttled(k)) return res.status(429).json({ error: { message: 'Too many attempts. Wait 15 minutes and try again.' } });
  const inv = findInvite(req.body?.token);
  if (!inv) { failAttempt(k); return res.status(404).json({ error: { message: BAD_INVITE } }); }
  res.json({ email: inv.email });
});
app.post('/api/auth/signup', wrap(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const phone = onlyDigits(b.phone);
  const doc = onlyDigits(b.doc);
  const inv = b.invite ? findInvite(b.invite) : null;
  if (b.invite && !inv) return res.status(400).json({ error: { message: BAD_INVITE } });
  const email = inv ? inv.email : String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const errors = {};
  if (name.split(' ').length < 2 || name.length < 5) errors.name = 'Enter your full name.';
  if (!/^\d{10,13}$/.test(phone)) errors.phone = 'Enter a valid phone number with area code.';
  if (!(doc.length === 11 ? validCPF(doc) : doc.length === 14 ? validCNPJ(doc) : false)) errors.doc = 'Enter a valid CPF or CNPJ.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) errors.email = 'Enter a valid email.';
  else if (store.memberByEmail(email)) errors.email = 'This email already has an account. Log in instead.';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Use at least 8 characters with letters and numbers.';
  if (password !== String(b.confirm || '')) errors.confirm = 'The passwords do not match.';
  if (Object.keys(errors).length) return res.status(400).json({ error: { message: Object.values(errors)[0], fields: errors } });
  const passHash = await hashPassword(password);
  if (inv) { // used once, even with two clicks at the same time
    if (!findInvite(b.invite)) return res.status(400).json({ error: { message: BAD_INVITE } });
    fs.writeFileSync(INVITES, JSON.stringify(readInvites().filter((x) => x.hash !== inv.hash)), { mode: 0o600 });
  }
  const m = store.put('members', {
    id: store.newId(), name, phone, doc, docType: doc.length === 11 ? 'cpf' : 'cnpj', email, passHash,
    ...(inv ? { role: 'admin', invited: true, plan: 'pro', planStatus: 'active', planChosenAt: new Date().toISOString() } : { plan: null, planStatus: 'none' }), createdAt: new Date().toISOString(),
    igAccounts: (req.session?.accounts || []).filter((id) => store.getUser(id)), // keep accounts connected before signing up
  });
  startMemberSession(req, res, m);
  res.json({ member: pubMember(m) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const ipKey = `ip:${req.ip}`, emKey = `em:${email}`;
  if (throttled(ipKey) || throttled(emKey)) return res.status(429).json({ error: { message: 'Too many attempts. Wait 15 minutes and try again.' } });
  const m = store.memberByEmail(email);
  const ok = m && (await checkPassword(String(req.body?.password || ''), m.passHash));
  if (!ok) { failAttempt(ipKey); failAttempt(emKey); return res.status(401).json({ error: { message: 'Wrong email or password.' } }); }
  attempts.delete(emKey);
  store.put('members', { id: m.id, lastLoginAt: new Date().toISOString() });
  startMemberSession(req, res, m);
  res.json({ member: pubMember(m) });
}));

app.put('/api/account/profile', requireMember, (req, res) => {
  const b = req.body || {};
  const name = String(b.name ?? req.member.name).trim().replace(/\s+/g, ' ').slice(0, 120);
  const phone = onlyDigits(b.phone ?? req.member.phone);
  const errors = {};
  if (name.split(' ').length < 2 || name.length < 5) errors.name = 'Enter your full name.';
  if (!/^\d{10,13}$/.test(phone)) errors.phone = 'Enter a valid phone number with area code.';
  if (Object.keys(errors).length) return res.status(400).json({ error: { message: Object.values(errors)[0], fields: errors } });
  res.json({ member: pubMember(store.put('members', { id: req.member.id, name, phone })) });
});
app.post('/api/account/password', requireMember, wrap(async (req, res) => {
  const b = req.body || {};
  if (!(await checkPassword(String(b.current || ''), req.member.passHash))) return res.status(400).json({ error: { message: 'Your current password is wrong.', fields: { current: 'Your current password is wrong.' } } });
  const pw = String(b.password || '');
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return res.status(400).json({ error: { message: 'Use at least 8 characters with letters and numbers.', fields: { password: 'Use at least 8 characters with letters and numbers.' } } });
  if (pw !== String(b.confirm || '')) return res.status(400).json({ error: { message: 'The passwords do not match.', fields: { confirm: 'The passwords do not match.' } } });
  store.put('members', { id: req.member.id, passHash: await hashPassword(pw), passwordChangedAt: new Date().toISOString() });
  // log out the other devices, keep this one
  for (const [sid, ss] of Object.entries(store.allSessions?.() || {})) if (ss.memberId === req.member.id && sid !== req.sid) store.destroySession(sid);
  res.json({ ok: true });
}));
app.get('/api/account/billing', requireMember, (req, res) => {
  const m = req.member;
  const plan = planOf(m);
  res.json({ usage: usageOf(m),
    plan, status: m.planStatus || 'none', since: m.planChosenAt || null,
    nextCharge: plan && m.planStatus === 'active' ? m.nextChargeAt || null : null,
    paymentMethod: m.paymentMethod || null, // filled when a payment provider is connected
    invoices: (m.invoices || []).slice().reverse(),
    provider: null,
  });
});
app.post('/api/account/plan', requireMember, (req, res) => {
  const plan = PLANS[String(req.body?.plan || '')];
  if (!plan) return res.status(400).json({ error: { message: 'Choose a plan.' } });
  res.json({ member: pubMember(store.put('members', { id: req.member.id, plan: plan.id, planStatus: req.member.planStatus === 'active' ? 'active' : 'pending_payment', planChosenAt: new Date().toISOString() })) });
});
// Payment provider (Stripe / Asaas) is not connected yet. Card data NEVER reaches this server:
// the browser only reports that the user went through the payment step.
app.post('/api/account/payment', requireMember, (req, res) => {
  if (!req.member.plan) return res.status(400).json({ error: { message: 'Choose a plan first.' } });
  res.json({ status: 'pending', message: 'Online payment is not active yet. Your plan is reserved and we will contact you to complete the payment.', member: pubMember(store.put('members', { id: req.member.id, paymentStepAt: new Date().toISOString() })) });
});

// ---------- session / accounts
const pubUser = (u) => u && ({ id: u.id, username: u.username, name: u.name, picture: u.picture, accountType: u.accountType, connectedAt: u.connectedAt, tokenExpiresAt: u.tokenExpiresAt, tokenInvalid: !!u.tokenInvalid, grantedScopes: u.grantedScopes || [] });

app.get('/api/me', (req, res) => {
  const u = req.user;
  const accounts = (req.member ? req.session?.accounts || [] : []).map((id) => store.getUser(id)).filter(Boolean).map(pubUser);
  res.json({
    member: pubMember(req.member),
    plans: Object.values(PLANS),
    appConfigured: !!(cfg.appId && cfg.appSecret && cfg.configId),
    webhookConfigured: !!cfg.verifyToken,
    graphVersion: cfg.version,
    scopes: SCOPES,
    connected: !!(req.member && u && u.token && !u.tokenInvalid),
    user: pubUser(u),
    accounts,
    baseUrl: cfg.baseUrl,
  });
});

// All accounts of the session with their main numbers (home screen)
app.get('/api/accounts/summary', requireMember, async (req, res) => {
  if (!req.session) return res.status(401).json({ error: { message: 'Not connected', code: 'NOT_CONNECTED' } });
  const ids = (req.session.accounts || []).filter((id) => store.getUser(id));
  const out = await Promise.all(ids.map(async (id) => {
    const u = store.getUser(id);
    const base = { ...pubUser(u), scheduled: store.list('jobs', id).filter((j) => j.status === 'scheduled').length, rules: store.list('rules', id).filter((r) => r.active).length, inbox: Object.keys(store.threads(id)).length };
    if (u.tokenInvalid || !store.userToken(id)) return base;
    try {
      const p = await callAs(u, 'GET', `/${id}`, { fields: 'id,username,name,profile_picture_url,followers_count,follows_count,media_count' }, PB);
      store.snapFollowers(id, p.followers_count);
      store.upsertUser(id, { username: p.username || u.username, name: p.name || u.name, picture: p.profile_picture_url || u.picture });
      return { ...base, username: p.username || u.username, name: p.name || u.name, picture: p.profile_picture_url || u.picture, followers_count: p.followers_count, follows_count: p.follows_count, media_count: p.media_count };
    } catch (e) {
      if (e.tokenInvalid) store.upsertUser(id, { tokenInvalid: true });
      return { ...base, tokenInvalid: !!e.tokenInvalid, error: e.message };
    }
  }));
  res.json(out);
});

app.post('/api/accounts/active', requireMember, (req, res) => {
  const id = String(req.body?.id || '');
  if (!req.session || !(req.session.accounts || []).includes(id)) return res.status(404).json({ error: { message: 'Account not connected in this session' } });
  store.updateSession(req.sid, { userId: id });
  store.put('members', { id: req.member.id, lastAccountId: id });
  res.json({ ok: true });
});

// ---------- instagram_basic: profile + media
const PROFILE_FIELDS = 'id,username,name,profile_picture_url,followers_count,follows_count,media_count,biography,website';
const ig = (req) => `/${req.user.id}`;
app.get('/api/profile', requireUser, wrap(async (req, res) => {
  const me = await call(req, 'GET', ig(req), { fields: PROFILE_FIELDS }, PB);
  store.snapFollowers(req.user.id, me.followers_count);
  store.upsertUser(req.user.id, { username: me.username, name: me.name || me.username, picture: me.profile_picture_url || req.user.picture });
  res.json({ profile: me, followerHistory: store.followerHistory(req.user.id) });
}));

const MEDIA_FIELDS = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count';
app.get('/api/media', requireUser, wrap(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 24, 50);
  const r = await call(req, 'GET', `${ig(req)}/media`, { fields: MEDIA_FIELDS, limit, after: req.query.after }, PB);
  res.json({ data: r.data || [], after: r.paging?.next ? r.paging?.cursors?.after : null });
}));

app.get('/api/media/:id', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  res.json(await call(req, 'GET', `/${id}`, { fields: `${MEDIA_FIELDS},children{id,media_type,media_url,thumbnail_url}` }, PB));
}));

// ---------- instagram_content_publish
// Media must be at a public HTTPS URL that Meta can download, so uploads are served from /media/<random>.
const UPLOAD_TYPES = { 'image/jpeg': ['.jpg', 8 * 1024 * 1024], 'image/png': ['.png', 8 * 1024 * 1024], 'image/gif': ['.gif', 8 * 1024 * 1024], 'video/mp4': ['.mp4', 300 * 1024 * 1024], 'video/quicktime': ['.mov', 300 * 1024 * 1024],
  // audio for the videos made by Slace (narration, music)
  'audio/mpeg': ['.mp3', 60 * 1024 * 1024], 'audio/mp3': ['.mp3', 60 * 1024 * 1024], 'audio/mp4': ['.m4a', 60 * 1024 * 1024], 'audio/x-m4a': ['.m4a', 60 * 1024 * 1024], 'audio/aac': ['.aac', 60 * 1024 * 1024], 'audio/wav': ['.wav', 120 * 1024 * 1024], 'audio/x-wav': ['.wav', 120 * 1024 * 1024] };
app.post('/api/uploads', requireUser, wrap(async (req, res) => {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  const t = UPLOAD_TYPES[type];
  if (!t) throw bad('Accepted files: JPEG, PNG or GIF images, MP4/MOV videos and MP3/M4A/WAV audio.');
  const len = Number(req.headers['content-length'] || 0);
  if (len > t[1]) throw bad(`File too large (max ${Math.round(t[1] / 1048576)} MB).`, 413);
  const name = crypto.randomBytes(16).toString('hex') + t[0];
  const file = path.join(UPLOAD_DIR, name);
  let size = 0;
  const limiter = new Transform({ transform(chunk, _e, cb) { size += chunk.length; cb(size > t[1] ? bad('File too large', 413) : null, chunk); } });
  try { await pipeline(req, limiter, fs.createWriteStream(file, { mode: 0o600 })); }
  catch (e) { fs.rm(file, { force: true }, () => {}); throw e.httpStatus ? e : bad('Upload failed'); }
  res.json({ url: `${cfg.baseUrl}/media/${name}`, name, size, type });
}));
app.get('/media/:file', (req, res) => {
  const f = String(req.params.file);
  if (!/^[a-f0-9]{32}\.(jpg|png|gif|mp4|mov|mp3|m4a|aac|wav)$/.test(f)) return res.sendStatus(404);
  res.sendFile(path.join(UPLOAD_DIR, f), { maxAge: '1h' }, (err) => err && !res.headersSent && res.sendStatus(404));
});

const PUBLISH_TYPES = new Set(['IMAGE', 'CAROUSEL', 'REELS', 'STORIES']);
const isPublicUrl = (u) => /^https?:\/\/\S+$/.test(u);
app.post('/api/publish', requireUser, wrap(async (req, res) => {
  const b = req.body || {};
  const type = String(b.type || 'IMAGE').toUpperCase();
  if (!PUBLISH_TYPES.has(type)) throw bad('type must be IMAGE, CAROUSEL, REELS or STORIES');
  const media = (Array.isArray(b.media) ? b.media : []).filter((m) => m && isPublicUrl(m.url)).map((m) => ({ url: m.url, kind: m.kind === 'video' ? 'video' : 'image' }));
  if (!media.length) throw bad('Add at least one image or video.');
  if (type === 'CAROUSEL' && (media.length < 2 || media.length > 10)) throw bad('A carousel needs 2 to 10 items.');
  if (type === 'REELS' && media[0].kind !== 'video') throw bad('Reels need a video.');
  if (type === 'IMAGE' && media[0].kind !== 'image') throw bad('Choose an image, or select Reel for videos.');
  const caption = String(b.caption || '').slice(0, 2200);
  let scheduledAt = null;
  if (b.scheduledAt) {
    const t = Date.parse(b.scheduledAt);
    if (!Number.isFinite(t)) throw bad('Invalid schedule date');
    if (t < Date.now() + 60e3) throw bad('Schedule at least 1 minute in the future.');
    if (t > Date.now() + 75 * 864e5) throw bad('Schedule up to 75 days ahead.');
    scheduledAt = new Date(t).toISOString();
  }
  const job = store.put('jobs', {
    id: store.newId(), userId: req.user.id, username: req.user.username, type, media: type === 'CAROUSEL' ? media : [media[0]], caption,
    scheduledAt, status: scheduledAt ? 'scheduled' : 'queued', createdAt: new Date().toISOString(), steps: [],
  });
  if (!scheduledAt) {
    // Publish now. Respond as soon as it finishes or after ~20s (videos keep processing in background).
    const done = runJob(job.id);
    await Promise.race([done, new Promise((r) => setTimeout(r, 20000))]);
  }
  res.json(store.get('jobs', job.id));
}));

app.get('/api/jobs', requireUser, (req, res) => {
  res.json(store.list('jobs', req.user.id).sort((a, b) => (b.scheduledAt || b.createdAt).localeCompare(a.scheduledAt || a.createdAt)).slice(0, 100));
});
app.delete('/api/jobs/:id', requireUser, (req, res) => {
  const j = store.get('jobs', req.params.id);
  if (!j || j.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  if (!['scheduled', 'failed', 'published'].includes(j.status)) return res.status(409).json({ error: { message: 'This publication is being processed and cannot be removed now.' } });
  store.remove('jobs', j.id);
  res.json({ ok: true });
});
app.post('/api/jobs/:id/retry', requireUser, wrap(async (req, res) => {
  const j = store.get('jobs', req.params.id);
  if (!j || j.userId !== req.user.id) throw bad('Not found', 404);
  if (j.status !== 'failed') throw bad('Only failed publications can be retried.', 409);
  store.put('jobs', { id: j.id, status: 'queued', error: null, steps: [], scheduledAt: null });
  const done = runJob(j.id);
  await Promise.race([done, new Promise((r) => setTimeout(r, 20000))]);
  res.json(store.get('jobs', j.id));
}));

app.get('/api/publishing-limit', requireUser, wrap(async (req, res) => {
  const r = await call(req, 'GET', `${ig(req)}/content_publishing_limit`, { fields: 'config,quota_usage' }, PP);
  res.json(r.data?.[0] || {});
}));

const running = new Set();
async function runJob(id) {
  if (running.has(id)) return;
  running.add(id);
  const step = (j, text) => { j.steps = [...(j.steps || []), { at: new Date().toISOString(), text }]; store.put('jobs', { id: j.id, steps: j.steps }); };
  let j = store.get('jobs', id);
  try {
    const u = store.getUser(j.userId);
    if (!u || !store.userToken(u.id) || u.tokenInvalid) throw new Error('Instagram account is not connected anymore. Reconnect it and retry.');
    store.put('jobs', { id, status: 'processing', startedAt: new Date().toISOString() });
    const P = PP;
    const container = async (params) => (await callAs(u, 'POST', `/${u.id}/media`, params, P)).id;
    const waitReady = async (cid) => {
      for (let i = 0; i < 60; i++) {
        const s = await callAs(u, 'GET', `/${cid}`, { fields: 'status_code,status' }, P);
        if (s.status_code === 'FINISHED') return;
        if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Meta could not process the media (${s.status_code}): ${s.status || ''}`.trim());
        await new Promise((r) => setTimeout(r, i < 5 ? 3000 : 6000));
      }
      throw new Error('Media processing timed out on Meta.');
    };
    const itemParams = (m, extra = {}) => (m.kind === 'video' ? { media_type: extra.media_type || 'VIDEO', video_url: m.url, ...extra } : { image_url: m.url, ...extra });

    let creationId;
    if (j.type === 'CAROUSEL') {
      const children = [];
      for (const [i, m] of j.media.entries()) {
        const cid = await container(itemParams(m, { is_carousel_item: true }));
        step(j, `Carousel item ${i + 1} container created (${cid})`);
        if (m.kind === 'video') await waitReady(cid);
        children.push(cid);
      }
      creationId = await container({ media_type: 'CAROUSEL', children: children.join(','), caption: j.caption });
    } else if (j.type === 'REELS') {
      creationId = await container({ media_type: 'REELS', video_url: j.media[0].url, caption: j.caption, share_to_feed: true });
    } else if (j.type === 'STORIES') {
      const m = j.media[0];
      creationId = await container(m.kind === 'video' ? { media_type: 'STORIES', video_url: m.url } : { media_type: 'STORIES', image_url: m.url });
    } else {
      creationId = await container({ image_url: j.media[0].url, caption: j.caption });
    }
    step(j, `Media container created (${creationId}) — POST /{ig-user-id}/media`);
    await waitReady(creationId);
    step(j, 'Container status FINISHED');
    const pub = await callAs(u, 'POST', `/${u.id}/media_publish`, { creation_id: creationId }, P);
    step(j, `Published — POST /{ig-user-id}/media_publish → media ${pub.id}`);
    let permalink = null;
    try { permalink = (await callAs(u, 'GET', `/${pub.id}`, { fields: 'permalink' }, PB)).permalink; } catch { /* optional */ }
    store.put('jobs', { id, status: 'published', mediaId: pub.id, permalink, publishedAt: new Date().toISOString(), error: null });
  } catch (e) {
    j = store.get('jobs', id);
    if (j) store.put('jobs', { id, status: 'failed', error: e.message || 'Publication failed', failedAt: new Date().toISOString() });
  } finally {
    running.delete(id);
  }
}

// Scheduler: publishes scheduled posts at their time (survives restarts — jobs are persisted).
setInterval(() => {
  const now = Date.now();
  for (const j of store.list('jobs')) {
    if (j.status === 'scheduled' && Date.parse(j.scheduledAt) <= now) runJob(j.id);
    if (j.status === 'processing' && !running.has(j.id)) runJob(j.id); // resumed after a restart
  }
}, 20000).unref();

// ---------- instagram_manage_comments
const COMMENT_FIELDS = 'id,text,username,timestamp,like_count,hidden,from{id,username},replies{id,text,username,timestamp,like_count,hidden,from{id,username}}';
app.get('/api/media/:id/comments', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const r = await call(req, 'GET', `/${id}/comments`, { fields: COMMENT_FIELDS, limit: 50, after: req.query.after }, PC);
  for (const c of r.data || []) if (c.from?.id && c.from.username !== req.user.username) store.touchContact(req.user.id, String(c.from.id), { username: c.from.username, lastInteractionAt: c.timestamp, lastComment: String(c.text || '').slice(0, 200) }, 'comment');
  res.json({ data: r.data || [], after: r.paging?.next ? r.paging?.cursors?.after : null });
}));

// a new comment of the account on its own post
app.post('/api/media/:id/comments', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const message = String(req.body?.message || '').trim().slice(0, 2200);
  if (!message) throw bad('Write a comment first.');
  const r = await call(req, 'POST', `/${id}/comments`, { message }, PC);
  res.json({ id: r.id, text: message, username: req.user.username, timestamp: new Date().toISOString() });
}));

app.post('/api/comments/:id/reply', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const message = String(req.body?.message || '').trim().slice(0, 2200);
  if (!message) throw bad('Write a reply first.');
  const r = await call(req, 'POST', `/${id}/replies`, { message }, PC);
  res.json({ id: r.id, text: message, username: req.user.username, timestamp: new Date().toISOString() });
}));

app.post('/api/comments/:id/hide', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const hide = !!req.body?.hide;
  await call(req, 'POST', `/${id}`, { hide }, PC);
  res.json({ id, hidden: hide });
}));

app.delete('/api/comments/:id', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  await call(req, 'DELETE', `/${id}`, {}, PC);
  res.json({ ok: true });
}));

app.post('/api/media/:id/comments-enabled', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  await call(req, 'POST', `/${id}`, { comment_enabled: !!req.body?.enabled }, PC);
  res.json({ ok: true, enabled: !!req.body?.enabled });
}));

// Private reply: a Direct message linked to a comment (allowed once per comment, within 7 days).
app.post('/api/comments/:id/private-reply', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const text = String(req.body?.message || '').trim().slice(0, 1000);
  if (!text) throw bad('Write the message first.');
  const r = await call(req, 'POST', `${ig(req)}/messages`, {}, PM, { json: { recipient: { comment_id: id }, message: { text } } });
  if (r.recipient_id) store.addMessage(req.user.id, r.recipient_id, { mid: r.message_id, from: 'me', text, at: new Date().toISOString(), via: 'private_reply', commentId: id });
  res.json({ ok: true, recipientId: r.recipient_id, messageId: r.message_id });
}));

// ---------- instagram_manage_messages
// Message fields. Many Instagram message types (shared reels/posts, voice notes, stickers...) come back
// with is_unsupported=true and no content: the panel shows them as such, with a link to Instagram.
const MSG_FIELDS = 'id,message,created_time,from,attachments{mime_type,image_data{url,preview_url},video_data{url,preview_url},file_url,name},shares{link,name},story,is_unsupported';
function mapMessage(m, me) {
  const att = m.attachments?.data?.[0];
  const img = att?.image_data?.url || att?.image_data?.preview_url;
  const vid = att?.video_data?.url;
  const share = m.shares?.data?.[0];
  const story = m.story?.reply_to || m.story?.mention;
  const out = {
    mid: m.id, at: m.created_time, text: m.message || '',
    from: String(m.from?.id) === me.id || m.from?.username === me.username ? 'me' : 'them',
    username: m.from?.username,
    kind: 'text',
  };
  if (vid || (att?.mime_type || '').startsWith('video')) Object.assign(out, { kind: 'video', url: vid || att?.file_url, preview: att?.video_data?.preview_url });
  else if (img || (att?.mime_type || '').startsWith('image')) Object.assign(out, { kind: 'image', url: img || att?.file_url });
  else if (att) Object.assign(out, { kind: 'file', url: att.file_url, name: att.name });
  else if (share) Object.assign(out, { kind: 'share', url: share.link, name: share.name });
  if (story) Object.assign(out, { story: m.story?.mention ? 'mention' : 'reply', storyUrl: story.link || null });
  if (m.is_unsupported && !out.text && out.kind === 'text') out.kind = 'unsupported';
  return out;
}
const previewText = (m) => m.text || { image: 'Photo', video: 'Video', file: 'File', share: 'Shared a post', unsupported: 'Message not supported by the API' }[m.kind] || (m.story ? 'Story reply' : '');

// Server-side cache of Conversations API reads. Messages arriving by webhook are merged on every
// request, so the panel stays live while Meta is called at most once per TTL (dev-mode apps have a
// low hourly call limit — error #4). After a rate-limit error, the last data is served for 10 minutes.
const remoteCache = new Map();
async function cached(key, ttlMs, fn) {
  const hit = remoteCache.get(key);
  if (hit && (hit.until > Date.now() || (hit.blockedUntil && hit.blockedUntil > Date.now()))) return hit.value;
  try {
    const value = await fn();
    remoteCache.set(key, { value, until: Date.now() + ttlMs });
    return value;
  } catch (e) {
    if (e instanceof GraphError && e.rateLimited) {
      const value = hit?.value ?? { rateLimited: e.message };
      remoteCache.set(key, { value, until: 0, blockedUntil: Date.now() + 10 * 60e3 });
      return value;
    }
    throw e;
  }
}
const dropCache = (accountId) => { for (const [k, v] of remoteCache) if (k.startsWith(accountId + ':') && !(v.blockedUntil > Date.now())) remoteCache.delete(k); };

// Participant profile (name/picture). Meta only returns it after the person messaged the account
// while the app is connected (otherwise error #230), so results — including failures — are cached.
const profileCache = new Map();
// Messaging-family calls (User Profile, Send API) share the app-level hourly limit (error #4),
// which is low for apps in development. Never spend it on profile pictures while it is tight.
const msgBackoff = new Map(); // accountId -> until
const messagingBlocked = (id) => (msgBackoff.get(id) || 0) > Date.now();
async function participant(u, igsid, { fetch: allow = false } = {}) {
  const hit = profileCache.get(igsid);
  if (hit && hit.until > Date.now()) return hit.data;
  const ct = store.getContact(u.id, igsid);
  if (!allow || messagingBlocked(u.id) || !ct?.lastIncomingAt || Date.now() - Date.parse(ct.lastIncomingAt) > 7 * 864e5) return ct?.picture ? { picture: ct.picture, name: ct.name || null, username: ct.username || null } : null;
  let data = null, ttl = 24 * 3600e3;
  try {
    const r = await callAs(u, 'GET', `/${igsid}`, { fields: 'name,username,profile_pic' }, PM);
    data = { name: r.name || null, username: r.username || null, picture: r.profile_pic || null };
    ttl = 6 * 3600e3;
  } catch (e) { if (!(e instanceof GraphError)) throw e; if (e.rateLimited) { ttl = 30 * 60e3; msgBackoff.set(u.id, Date.now() + 30 * 60e3); } }
  profileCache.set(igsid, { data, until: Date.now() + ttl });
  return data;
}

app.get('/api/conversations', requireUser, wrap(async (req, res) => {
  let remote = [];
  let remoteError = null;
  try {
    const r = await cached(`${req.user.id}:convs`, 60e3, () => call(req, 'GET', `${ig(req)}/conversations`, { platform: 'instagram', fields: `id,updated_time,participants,messages.limit(1){${MSG_FIELDS}}`, limit: 25 }, PM));
    if (r.rateLimited) remoteError = { message: 'Meta rate limit reached — showing messages received by webhook. The list refreshes automatically in a few minutes.', code: 4 };
    remote = r.data || [];
  } catch (e) { if (!(e instanceof GraphError)) throw e; remoteError = { message: e.message, code: e.code }; }
  const me = req.user;
  const isMe = (p) => p && (String(p.id) === me.id || p.username === me.username);
  const map = new Map();
  for (const c of remote) {
    const other = (c.participants?.data || []).find((p) => !isMe(p)) || {};
    const last = c.messages?.data?.[0] ? mapMessage(c.messages.data[0], me) : null;
    map.set(String(other.id), { id: c.id, userId: other.id ? String(other.id) : null, username: other.username || null, updatedAt: c.updated_time, last: last ? { text: previewText(last), at: last.at, fromMe: last.from === 'me' } : null, source: 'api' });
    if (other.id) store.touchContact(me.id, String(other.id), { username: other.username, lastInteractionAt: c.updated_time, ...(last && last.from === 'them' ? { lastIncomingAt: last.at } : {}) }, 'dm');
  }
  // Merge threads only known from webhooks (e.g. API listing not available yet).
  for (const [uid, msgs] of Object.entries(store.threads(me.id))) {
    const last = msgs[msgs.length - 1];
    const cur = map.get(uid);
    const item = { id: cur?.id || null, userId: uid, username: cur?.username || msgs.find((m) => m.username)?.username || null, updatedAt: cur?.updatedAt || last?.at, last: cur?.last || (last ? { text: last.text, at: last.at, fromMe: last.from === 'me' } : null), source: cur ? 'api' : 'webhook' };
    if (last && (!item.updatedAt || last.at > item.updatedAt)) { item.updatedAt = last.at; item.last = { text: last.text, at: last.at, fromMe: last.from === 'me' }; }
    map.set(uid, item);
  }
  const list = [...map.values()].filter((c) => c.userId).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  await Promise.all(list.map(async (c) => { const p = await participant(me, c.userId); if (p) { Object.assign(c, { picture: p.picture, name: p.name, username: c.username || p.username }); store.touchContact(me.id, c.userId, { picture: p.picture, name: p.name }); } }));
  res.json({ data: list, remoteError });
}));

app.get('/api/conversations/:userId/messages', requireUser, wrap(async (req, res) => {
  const uid = safeId(req.params.userId);
  const me = req.user;
  let msgs = [];
  let remoteError = null;
  const conv = req.query.conversationId ? safeId(req.query.conversationId) : null;
  if (conv) {
    try {
      const r = await cached(`${me.id}:thread:${conv}`, 60e3, () => call(req, 'GET', `/${conv}`, { fields: `messages.limit(50){${MSG_FIELDS}}` }, PM));
      if (r.rateLimited) remoteError = 'Meta rate limit reached — older messages will load again in a few minutes. New messages keep arriving by webhook.';
      msgs = (r.messages?.data || []).map((m) => mapMessage(m, me));
    } catch (e) { if (!(e instanceof GraphError)) throw e; remoteError = e.message; }
  }
  const local = store.threads(me.id)[uid] || [];
  const seen = new Set(msgs.map((m) => m.mid));
  // Message ids from the Send API and from the Conversations API differ, so when the API list loaded,
  // local copies are only added if they are newer than its latest message (not delivered there yet).
  const newestRemote = msgs.reduce((a, m) => (String(m.at) > a ? String(m.at) : a), '');
  const sameText = (m) => msgs.some((r) => r.from === m.from && (r.text || '') === (m.text || '') && Math.abs(Date.parse(r.at) - Date.parse(m.at)) < 5 * 60e3);
  for (const m of local) {
    if (m.mid && seen.has(m.mid)) continue;
    if (newestRemote && (String(m.at) <= newestRemote || sameText(m))) continue;
    msgs.push({ kind: 'text', ...m });
  }
  msgs.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const lastIn = [...msgs].reverse().find((m) => m.from === 'them');
  if (lastIn) store.touchContact(me.id, uid, { lastIncomingAt: lastIn.at, username: lastIn.username }, 'dm');
  res.json({ data: msgs, remoteError, profile: await participant(me, uid, { fetch: true }), lastIncomingAt: lastIn?.at || null, windowOpen: lastIn ? Date.now() - Date.parse(lastIn.at) < 24 * 3600e3 : false });
}));

app.post('/api/messages', requireUser, wrap(async (req, res) => {
  const to = safeId(req.body?.recipientId);
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) throw bad('Write a message first.');
  const r = await call(req, 'POST', `${ig(req)}/messages`, {}, PM, { json: { recipient: { id: to }, message: { text } } });
  const msg = { mid: r.message_id, from: 'me', text, at: new Date().toISOString(), via: 'panel', kind: 'text' };
  store.addMessage(req.user.id, to, msg);
  res.json(msg);
}));

// ---------- webhooks (Instagram > Webhooks in the app dashboard)
const WEBHOOK_FIELDS = 'comments,messages';
async function subscribeWebhooks(u) {
  return callAs(u, 'POST', `/${u.id}/subscribed_apps`, { subscribed_fields: WEBHOOK_FIELDS }, PM);
}
app.get('/api/webhooks/status', requireUser, wrap(async (req, res) => {
  let subscription = null, error = null;
  try { subscription = (await call(req, 'GET', `${ig(req)}/subscribed_apps`, {}, PM)).data || []; }
  catch (e) { if (!(e instanceof GraphError)) throw e; error = e.message; }
  res.json({ callbackUrl: `${cfg.baseUrl}/webhooks/instagram`, verifyTokenSet: !!cfg.verifyToken, subscription, error, recent: store.webhookLog(req.user.id).slice(0, 30) });
}));
app.post('/api/webhooks/subscribe', requireUser, wrap(async (req, res) => {
  res.json(await subscribeWebhooks(req.user));
}));

app.get('/webhooks/instagram', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && cfg.verifyToken && req.query['hub.verify_token'] === cfg.verifyToken) return res.send(String(req.query['hub.challenge'] || ''));
  res.sendStatus(403);
});

app.post('/webhooks/instagram', (req, res) => {
  const sig = String(req.headers['x-hub-signature-256'] || '');
  const expected = 'sha256=' + crypto.createHmac('sha256', cfg.appSecret).update(req.rawBody || '').digest('hex');
  if (!cfg.appSecret || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return res.sendStatus(401);
  res.sendStatus(200); // answer fast; process after
  handleWebhook(req.body).catch((e) => console.error('[webhook]', e));
});

async function handleWebhook(body) {
  if (body?.object !== 'instagram') return;
  for (const entry of body.entry || []) {
    const accountId = String(entry.id);
    const u = store.getUser(accountId);
    // Direct messages
    for (const ev of entry.messaging || []) {
      const fromId = String(ev.sender?.id || '');
      const toId = String(ev.recipient?.id || '');
      const m = ev.message;
      store.logWebhook({ at: new Date().toISOString(), account: accountId, field: 'messages', summary: m?.is_echo ? 'message echo' : m ? `message from ${fromId}` : Object.keys(ev).filter((k) => !['sender', 'recipient', 'timestamp'].includes(k)).join(',') });
      if (!m || m.is_deleted) continue;
      const at = new Date(Number(ev.timestamp) || Date.now()).toISOString();
      const a = m.attachments?.[0];
      const kindOf = { image: 'image', video: 'video', share: 'share', ig_reel: 'share', reel: 'share', story_mention: 'share', file: 'file' };
      const extra = a ? { kind: kindOf[a.type] || (m.text ? 'text' : 'unsupported'), url: a.payload?.url || null, name: a.type === 'ig_reel' || a.type === 'reel' ? 'Shared reel' : a.type === 'story_mention' ? 'Mentioned you in a story' : null } : { kind: m.text ? 'text' : 'unsupported' };
      if (m.reply_to?.story) Object.assign(extra, { story: 'reply', storyUrl: m.reply_to.story.url || null });
      const text = m.text || '';
      if (m.is_echo) { store.addMessage(accountId, toId, { mid: m.mid, from: 'me', text, at, via: 'echo', ...extra }); store.touchContact(accountId, toId, { lastOutgoingAt: at }); continue; }
      store.addMessage(accountId, fromId, { mid: m.mid, from: 'them', text, at, ...extra });
      store.touchContact(accountId, fromId, { lastIncomingAt: at, lastInteractionAt: at, lastMessage: text || extra.name || null }, 'dm');
      store.bumpContact(accountId, fromId, 'messagesIn');
      dropCache(accountId);
      profileCache.delete(fromId); // the person just messaged: Meta may now return their profile picture
      if (u && !u.tokenInvalid && m.text) await runDmRules(u, fromId, m.text, m.mid);
    }
    // Comments
    for (const ch of entry.changes || []) {
      store.logWebhook({ at: new Date().toISOString(), account: accountId, field: ch.field, summary: ch.field === 'comments' ? `comment by @${ch.value?.from?.username || '?'}: ${String(ch.value?.text || '').slice(0, 60)}` : ch.field });
      if (ch.field !== 'comments' || !u || u.tokenInvalid) continue;
      const v = ch.value || {};
      if (String(v.from?.id) === accountId || v.from?.username === u.username) continue; // never react to our own replies
      if (v.from?.id) { store.touchContact(accountId, String(v.from.id), { username: v.from.username, lastInteractionAt: new Date().toISOString(), lastComment: String(v.text || '').slice(0, 200) }, 'comment'); store.bumpContact(accountId, String(v.from.id), 'comments'); }
      if (v.parent_id) continue; // only top-level comments trigger automations
      await runCommentRules(u, v);
    }
  }
}

// ---------- automations (keyword rules)
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
function matches(rule, text) {
  const t = norm(text);
  const kws = (rule.keywords || []).map(norm).filter(Boolean);
  if (!kws.length) return rule.trigger === 'comment' && rule.anyComment;
  return kws.some((k) => (rule.match === 'exact' ? t === k : new RegExp(`(^|[^\\p{L}\\p{N}])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u').test(t)));
}
const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const handled = new Set();
setInterval(() => handled.clear(), 6 * 3600e3).unref(); // dedupe window for webhook retries

// Active Direct campaigns behave like rules during their period, and keep their own stats.
const campaignLive = (c) => c.status === 'active' && (!c.startAt || Date.parse(c.startAt) <= Date.now()) && (!c.endAt || Date.parse(c.endAt) > Date.now());
function triggers(u, kind) {
  const camps = store.list('campaigns', u.id).filter((c) => c.type === kind && campaignLive(c)).map((c) => ({ ...c, trigger: kind, isCampaign: true }));
  // rules run when at least one member who owns this account has automations in the plan
  const owners = store.list('members').filter((m) => (m.igAccounts || []).includes(u.id));
  const allowed = !owners.length || owners.some((m) => effPlan(m).features.automations);
  const rules = !allowed ? [] : store.list('rules', u.id).filter((r) => r.active && r.trigger === kind);
  return [...camps, ...rules];
}
function recordRun(u, t, log, contactId) {
  if (t.isCampaign) {
    const c = store.get('campaigns', t.id);
    const st = { triggers: 0, sent: 0, failed: 0, people: 0, ...(c.stats || {}) };
    st.triggers++;
    st.sent += log.actions.filter((a) => a.ok && a.dm).length;
    st.failed += log.actions.filter((a) => !a.ok).length;
    const people = new Set(c.peopleIds || []);
    if (contactId) people.add(contactId);
    st.people = people.size;
    store.put('campaigns', { id: c.id, stats: st, peopleIds: [...people].slice(-5000), lastRunAt: log.at });
    if (contactId && c.tag) { const ct = store.getContact(u.id, contactId); if (ct && !ct.tags.includes(c.tag)) store.setContactTags(u.id, contactId, [...ct.tags, c.tag]); }
    if (contactId) store.touchContact(u.id, contactId, {}, `campaign:${c.id}`);
  } else {
    const r = store.get('rules', t.id) || t;
    const st = { triggers: 0, replied: 0, dm: 0, failed: 0, ...(r.stats || {}) };
    st.triggers++;
    st.replied += log.actions.filter((a) => a.ok && a.reply).length;
    st.dm += log.actions.filter((a) => a.ok && a.dm).length;
    st.failed += log.actions.filter((a) => !a.ok).length;
    const people = new Set(r.peopleIds || []);
    if (contactId) people.add(contactId);
    store.put('rules', { id: t.id, runs: (r.runs || 0) + 1, lastRunAt: log.at, stats: { ...st, people: people.size }, peopleIds: [...people].slice(-5000) });
  }
  store.logAuto({ ...log, campaign: !!t.isCampaign });
}

async function runCommentRules(u, v) {
  if (!v.id || handled.has('c' + v.id)) return;
  handled.add('c' + v.id);
  const fromId = v.from?.id ? String(v.from.id) : null;
  const list = triggers(u, 'comment').filter((r) => (r.mediaIds?.length ? r.mediaIds.includes(v.media?.id) : !r.mediaId || r.mediaId === v.media?.id));
  // "only once per person": someone who was already answered by this automation is skipped
  const rule = list.find((r) => matches(r, v.text) && !(r.oncePerPerson && fromId && (r.peopleIds || []).includes(fromId)));
  if (!rule) return;
  const vars = { username: v.from?.username || '', comment: v.text || '' };
  const log = { id: store.newId(), userId: u.id, ruleId: rule.id, ruleName: rule.name, at: new Date().toISOString(), trigger: `Comment by @${vars.username}: “${String(v.text || '').slice(0, 80)}”`, username: vars.username, comment: String(v.text || '').slice(0, 200), mediaId: v.media?.id || null, actions: [] };
  const replies = (rule.publicReplies?.length ? rule.publicReplies : [rule.publicReply]).filter(Boolean);
  if (replies.length) {
    const reply = replies[Math.floor(Math.random() * replies.length)]; // variations look less robotic to Instagram
    try { await callAs(u, 'POST', `/${v.id}/replies`, { message: fill(reply, vars) }, PC); log.actions.push({ type: 'Public reply', ok: true, reply: true }); }
    catch (e) { log.actions.push({ type: 'Public reply', ok: false, error: e.message }); }
  }
  if (rule.privateReply) {
    try {
      const text = fill(rule.privateReply, vars);
      const r = await callAs(u, 'POST', `/${u.id}/messages`, {}, PM, { json: { recipient: { comment_id: v.id }, message: { text } } });
      if (r.recipient_id) store.addMessage(u.id, r.recipient_id, { mid: r.message_id, from: 'me', text, at: new Date().toISOString(), via: 'private_reply', commentId: v.id, username: vars.username, kind: 'text' });
      log.actions.push({ type: 'Private reply (Direct)', ok: true, dm: true });
    } catch (e) { log.actions.push({ type: 'Private reply (Direct)', ok: false, error: e.message }); }
  }
  recordRun(u, rule, log, v.from?.id ? String(v.from.id) : null);
}

async function runDmRules(u, fromId, text, mid) {
  if (handled.has('m' + mid)) return;
  handled.add('m' + mid);
  const rule = triggers(u, 'dm').find((r) => matches(r, text));
  if (!rule || !rule.dmReply) return;
  const log = { id: store.newId(), userId: u.id, ruleId: rule.id, ruleName: rule.name, at: new Date().toISOString(), trigger: `Direct message: “${String(text).slice(0, 80)}”`, actions: [] };
  try {
    const ct = store.getContact(u.id, fromId);
    const reply = fill(rule.dmReply, { message: text, username: ct?.username || '' });
    const r = await callAs(u, 'POST', `/${u.id}/messages`, {}, PM, { json: { recipient: { id: fromId }, message: { text: reply } } });
    store.addMessage(u.id, fromId, { mid: r.message_id, from: 'me', text: reply, at: new Date().toISOString(), via: 'auto_reply', kind: 'text' });
    log.actions.push({ type: 'Auto reply (Direct)', ok: true, dm: true });
  } catch (e) { log.actions.push({ type: 'Auto reply (Direct)', ok: false, error: e.message }); }
  recordRun(u, rule, log, fromId);
}

function cleanRule(b) {
  const trigger = b.trigger === 'dm' ? 'dm' : 'comment';
  const keywords = (Array.isArray(b.keywords) ? b.keywords : String(b.keywords || '').split(',')).map((k) => String(k).trim()).filter(Boolean).slice(0, 20);
  const r = {
    name: String(b.name || '').trim().slice(0, 80) || (keywords[0] ? `Keyword “${keywords[0]}”` : 'Rule'),
    trigger, keywords, match: b.match === 'exact' ? 'exact' : 'contains',
    anyComment: trigger === 'comment' && !!b.anyComment,
    mediaId: trigger === 'comment' && b.mediaId ? safeId(b.mediaId) : null,
    mediaLabel: trigger === 'comment' && b.mediaId ? String(b.mediaLabel || '').slice(0, 80) : null,
    mediaIds: trigger === 'comment' ? [...new Set((Array.isArray(b.mediaIds) ? b.mediaIds : []).map(safeId).filter(Boolean))].slice(0, 50) : [],
    posts: trigger === 'comment' ? (Array.isArray(b.posts) ? b.posts : []).slice(0, 50).map((x) => ({ id: safeId(x.id), thumb: /^https:\/\//.test(String(x.thumb || '')) ? String(x.thumb).slice(0, 1500) : null, caption: String(x.caption || '').slice(0, 120), permalink: /^https:\/\//.test(String(x.permalink || '')) ? String(x.permalink).slice(0, 300) : null, type: String(x.type || '').slice(0, 20) })).filter((x) => x.id) : [],
    publicReplies: trigger === 'comment' ? (Array.isArray(b.publicReplies) ? b.publicReplies : [b.publicReply]).map((x) => String(x || '').trim().slice(0, 2200)).filter(Boolean).slice(0, 5) : [],
    oncePerPerson: b.oncePerPerson !== false,
    publicReply: trigger === 'comment' ? String((Array.isArray(b.publicReplies) && b.publicReplies.find((x) => String(x || '').trim())) || b.publicReply || '').trim().slice(0, 2200) : '',
    privateReply: trigger === 'comment' ? String(b.privateReply || '').slice(0, 1000) : '',
    dmReply: trigger === 'dm' ? String(b.dmReply || '').slice(0, 1000) : '',
    active: b.active !== false,
  };
  if (r.mediaIds.length) r.posts = r.posts.filter((x) => r.mediaIds.includes(x.id));
  if (!r.keywords.length && !r.anyComment) throw bad('Add at least one keyword.');
  if (trigger === 'comment' && !r.publicReply && !r.privateReply) throw bad('Add a public reply, a private reply, or both.');
  if (trigger === 'dm' && !r.dmReply) throw bad('Add the automatic reply.');
  return r;
}
const pubRule = ({ peopleIds, ...r }) => ({ ...r, stats: { triggers: 0, replied: 0, dm: 0, failed: 0, people: 0, ...(r.stats || {}) } });
app.get('/api/rules', requireUser, requireFeature('automations'), (req, res) => res.json({ rules: store.list('rules', req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(pubRule), log: store.autoLog(req.user.id).slice(0, 50) }));
app.get('/api/rules/:id', requireUser, requireFeature('automations'), (req, res) => {
  const r = store.get('rules', req.params.id);
  if (!r || r.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  res.json({ ...pubRule(r), log: store.autoLog(req.user.id).filter((l) => l.ruleId === r.id).slice(0, 100) });
});
app.post('/api/rules', requireUser, requireFeature('automations'), wrap(async (req, res) => res.json(store.put('rules', { id: store.newId(), userId: req.user.id, createdAt: new Date().toISOString(), runs: 0, ...cleanRule(req.body || {}) }))));
app.put('/api/rules/:id', requireUser, requireFeature('automations'), wrap(async (req, res) => {
  const r = store.get('rules', req.params.id);
  if (!r || r.userId !== req.user.id) throw bad('Not found', 404);
  const patch = Object.keys(req.body || {}).length === 1 && 'active' in req.body ? { active: !!req.body.active } : cleanRule({ ...r, ...req.body });
  res.json(store.put('rules', { id: r.id, ...patch }));
}));
app.delete('/api/rules/:id', requireUser, (req, res) => {
  const r = store.get('rules', req.params.id);
  if (!r || r.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  store.remove('rules', r.id);
  res.json({ ok: true });
});

// ---------- contacts & audiences
// Instagram only lets a business message people who already have a conversation with it, and only
// within 24 hours of the person's last message. Audiences therefore resolve to existing conversations;
// spreadsheet rows that never messaged the account are reported as "not reachable".
const WINDOW_MS = 24 * 3600e3;
const windowOpen = (c) => !!c.lastIncomingAt && Date.now() - Date.parse(c.lastIncomingAt) < WINDOW_MS;
const hasConversation = (c) => c.sources.includes('dm');
const pubContact = (c) => ({ ...c, windowOpen: windowOpen(c), windowEndsAt: c.lastIncomingAt ? new Date(Date.parse(c.lastIncomingAt) + WINDOW_MS).toISOString() : null });
function cleanFilter(f = {}) {
  return {
    sources: (Array.isArray(f.sources) ? f.sources : []).filter((x) => ['dm', 'comment'].includes(x)),
    tags: (Array.isArray(f.tags) ? f.tags : String(f.tags || '').split(',')).map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 10),
    withinDays: [0, 1, 7, 14, 30, 90].includes(Number(f.withinDays)) ? Number(f.withinDays) : 0,
    windowOpen: !!f.windowOpen,
    campaignId: f.campaignId ? String(f.campaignId) : null,
  };
}
function applyFilter(list, f) {
  return list.filter((c) => (!f.sources.length || f.sources.some((x) => c.sources.includes(x)))
    && (!f.tags.length || f.tags.every((t) => (c.tags || []).includes(t)))
    && (!f.withinDays || (c.lastInteractionAt && Date.now() - Date.parse(c.lastInteractionAt) < f.withinDays * 864e5))
    && (!f.windowOpen || windowOpen(c))
    && (!f.campaignId || c.sources.includes(`campaign:${f.campaignId}`)));
}
const normUser = (v) => {
  let s = String(v || '').trim().toLowerCase();
  const m = s.match(/instagram\.com\/([a-z0-9._]+)/);
  if (m) s = m[1];
  s = s.replace(/^@/, '').replace(/[/?#].*$/, '');
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
};
const ALL_DM = (userId) => ({ id: 'all-dm', userId, type: 'all_dm', name: 'All Direct conversations', builtIn: true, createdAt: '' });
function getAudience(userId, id) {
  if (id === 'all-dm') return ALL_DM(userId);
  const a = store.get('audiences', id);
  return a && a.userId === userId ? a : null;
}
function resolveAudience(userId, a) {
  const all = store.contacts(userId);
  if (a.type === 'all_dm') return { members: all.filter(hasConversation), notFound: [] };
  if (a.type === 'list') {
    const byUser = new Map(all.filter((c) => c.username).map((c) => [c.username.toLowerCase(), c]));
    const members = [], notFound = [];
    for (const u of a.usernames || []) { const c = byUser.get(u); if (c && hasConversation(c)) members.push(c); else notFound.push(u); }
    return { members, notFound };
  }
  return { members: applyFilter(all, cleanFilter(a.filter)), notFound: [] };
}
const audienceMembers = (userId, a) => resolveAudience(userId, a).members;
function audienceSummary(userId, a) {
  const { members, notFound } = resolveAudience(userId, a);
  return { ...a, usernames: undefined, rows: a.type === 'list' ? (a.usernames || []).length : undefined, size: members.length, windowOpen: members.filter(windowOpen).length, notFound: notFound.length };
}

app.get('/api/contacts', requireUser, (req, res) => {
  const f = cleanFilter({ sources: req.query.source ? [req.query.source] : [], tags: req.query.tag || '', withinDays: req.query.days, windowOpen: req.query.window === '1' });
  const q = String(req.query.q || '').toLowerCase().replace('@', '');
  const list = applyFilter(store.contacts(req.user.id), f).filter((c) => !q || String(c.username || '').toLowerCase().includes(q) || String(c.name || '').toLowerCase().includes(q))
    .sort((a, b) => String(b.lastInteractionAt || '').localeCompare(String(a.lastInteractionAt || '')));
  const all = store.contacts(req.user.id);
  res.json({ data: list.slice(0, 500).map(pubContact), total: list.length, totals: { all: all.length, dm: all.filter(hasConversation).length, comment: all.filter((c) => c.sources.includes('comment')).length, windowOpen: all.filter(windowOpen).length }, tags: [...new Set(all.flatMap((c) => c.tags || []))].sort(), lastSyncAt: store.getUser(req.user.id)?.conversationsSyncedAt || null });
});
app.post('/api/contacts/:uid/tags', requireUser, (req, res) => {
  const tags = [...new Set((Array.isArray(req.body?.tags) ? req.body.tags : []).map((t) => String(t).trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 20);
  const c = store.setContactTags(req.user.id, String(req.params.uid), tags);
  if (!c) return res.status(404).json({ error: { message: 'Contact not found' } });
  res.json(pubContact(c));
});

// Import every Direct conversation of the account (paginated Conversations API)
app.post('/api/contacts/sync', requireUser, wrap(async (req, res) => {
  const me = req.user;
  let after, pages = 0, found = 0, stoppedBy = null;
  do {
    let r;
    try { r = await call(req, 'GET', `${ig(req)}/conversations`, { platform: 'instagram', fields: 'id,updated_time,participants,messages.limit(1){created_time,from}', limit: 50, after }, PM); }
    catch (e) { if (e instanceof GraphError && e.rateLimited) { stoppedBy = 'rate limit'; break; } throw e; }
    for (const c of r.data || []) {
      const other = (c.participants?.data || []).find((p) => String(p.id) !== me.id && p.username !== me.username);
      if (!other?.id) continue;
      const last = c.messages?.data?.[0];
      const fromThem = last && String(last.from?.id) !== me.id && last.from?.username !== me.username;
      store.touchContact(me.id, String(other.id), { username: other.username, lastInteractionAt: c.updated_time, conversationId: c.id, ...(fromThem ? { lastIncomingAt: last.created_time } : {}) }, 'dm');
      found++;
    }
    after = r.paging?.next ? r.paging?.cursors?.after : null;
    pages++;
  } while (after && pages < 40);
  store.upsertUser(me.id, { conversationsSyncedAt: new Date().toISOString() });
  dropCache(me.id);
  res.json({ found, pages, stoppedBy, total: store.contacts(me.id).filter(hasConversation).length });
}));

app.get('/api/audiences', requireUser, (req, res) => {
  const saved = store.list('audiences', req.user.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json([ALL_DM(req.user.id), ...saved].map((a) => audienceSummary(req.user.id, a)));
});
app.post('/api/audiences', requireUser, wrap(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw bad('Give the audience a name.');
  const base = { id: b.id && store.get('audiences', b.id)?.userId === req.user.id ? b.id : store.newId(), userId: req.user.id, name, createdAt: new Date().toISOString() };
  if (b.type === 'list') {
    const source = b.source === 'sheet' || b.fileName ? 'sheet' : 'direct';
    if (source === 'sheet') needFeature(req.member, 'sheets');
    const usernames = [...new Set((Array.isArray(b.usernames) ? b.usernames : []).map(normUser).filter(Boolean))].slice(0, 20000);
    if (!usernames.length) throw bad('No valid Instagram usernames were found in the file.');
    const a = store.put('audiences', { ...base, type: 'list', source, usernames, fileName: String(b.fileName || '').slice(0, 120) || null });
    return res.json(audienceSummary(req.user.id, a));
  }
  res.json(audienceSummary(req.user.id, store.put('audiences', { ...base, type: 'filter', filter: cleanFilter(b.filter) })));
}));
app.delete('/api/audiences/:id', requireUser, (req, res) => {
  const a = store.get('audiences', req.params.id);
  if (!a || a.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  store.remove('audiences', a.id);
  res.json({ ok: true });
});
app.get('/api/audiences/:id/members', requireUser, (req, res) => {
  const a = getAudience(req.user.id, req.params.id);
  if (!a) return res.status(404).json({ error: { message: 'Not found' } });
  const { members, notFound } = resolveAudience(req.user.id, a);
  res.json({ audience: audienceSummary(req.user.id, a), members: members.sort((x, y) => String(y.lastInteractionAt || '').localeCompare(String(x.lastInteractionAt || ''))).slice(0, 2000).map(pubContact), notFound: notFound.slice(0, 2000) });
});

// ---------- contents (message sequences: text, image, video)
const isOwnMedia = (u) => typeof u === 'string' && u.startsWith(`${cfg.baseUrl}/media/`);
function cleanContent(b) {
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw bad('Give the content a name.');
  return { name, messages: cleanMessages(b.messages) };
}
function cleanMessages(list) {
  const messages = (Array.isArray(list) ? list : []).slice(0, 10).map((m) => {
    const type = ['text', 'image', 'video'].includes(m.type) ? m.type : 'text';
    if (type === 'text') { const text = String(m.text || '').trim().slice(0, 1000); return text ? { type, text } : null; }
    return isOwnMedia(m.url) || /^https:\/\/\S+$/.test(String(m.url || '')) ? { type, url: String(m.url), name: String(m.name || '').slice(0, 120) || null } : null;
  }).filter(Boolean);
  if (!messages.length) throw bad('Add at least one message (text, image or video).');
  return messages;
}
app.get('/api/contents', requireUser, (req, res) => res.json(store.list('contents', req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
app.post('/api/contents', requireUser, wrap(async (req, res) => res.json(store.put('contents', { id: store.newId(), userId: req.user.id, createdAt: new Date().toISOString(), ...cleanContent(req.body || {}) }))));
app.put('/api/contents/:id', requireUser, wrap(async (req, res) => {
  const c = store.get('contents', req.params.id);
  if (!c || c.userId !== req.user.id) throw bad('Not found', 404);
  res.json(store.put('contents', { id: c.id, updatedAt: new Date().toISOString(), ...cleanContent(req.body || {}) }));
}));
app.delete('/api/contents/:id', requireUser, (req, res) => {
  const c = store.get('contents', req.params.id);
  if (!c || c.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  if (store.list('campaigns', req.user.id).some((k) => k.contentId === c.id && ['scheduled', 'sending'].includes(k.status))) return res.status(409).json({ error: { message: 'A scheduled campaign uses this content. Cancel the campaign first.' } });
  store.remove('contents', c.id);
  res.json({ ok: true });
});

// ---------- campaigns: one content (message sequence) sent to an audience, now or at a scheduled time
function cleanCampaign(b, userId) {
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw bad('Give the campaign a title.');
  const audience = getAudience(userId, String(b.audienceId || ''));
  if (!audience) throw bad('Choose an audience.');
  // Messages are written in the campaign itself (or copied from a saved content)
  let messages;
  if (Array.isArray(b.messages) && b.messages.length) messages = cleanMessages(b.messages);
  else {
    const content = store.get('contents', String(b.contentId || ''));
    if (!content || content.userId !== userId) throw bad('Add the messages to send.');
    messages = content.messages;
  }
  const clamp = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  let scheduledAt = null;
  if (b.scheduledAt) {
    const t = Date.parse(b.scheduledAt);
    if (!Number.isFinite(t)) throw bad('Invalid start date.');
    if (t < Date.now() - 60e3) throw bad('The start date is in the past.');
    scheduledAt = new Date(t).toISOString();
  }
  return { name, type: 'broadcast', audienceId: audience.id, contentId: null, messages, scheduledAt, msgDelaySec: clamp(b.msgDelaySec, 1, 120, 2), personDelaySec: clamp(b.personDelaySec, 2, 3600, 5), tag: String(b.tag || '').trim().toLowerCase().slice(0, 30) || null };
}
const pubCampaign = (c) => {
  const { peopleIds, recipients, queue, eligibleIds, ...rest } = c;
  const a = c.audienceId ? getAudience(c.userId, c.audienceId) : null;
  const saved = c.contentId ? store.get('contents', c.contentId) : null;
  const content = c.messages ? { id: null, name: c.name, messages: c.messages } : saved;
  return {
    ...rest, phase: c.status,
    stats: { eligible: 0, sent: 0, skipped: 0, failed: 0, ...(c.stats || {}) },
    audience: a ? audienceSummary(c.userId, a) : null,
    content: content ? { id: content.id, name: content.name, messages: content.messages } : null,
    queued: (queue || []).length,
    recent: (recipients || []).slice(-100).reverse(),
  };
};
app.get('/api/campaigns', requireUser, (req, res) => res.json(store.list('campaigns', req.user.id).filter((c) => c.type === 'broadcast').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(pubCampaign)));
app.get('/api/campaigns/:id', requireUser, (req, res) => {
  const c = store.get('campaigns', req.params.id);
  if (!c || c.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  res.json(pubCampaign(c));
});
app.post('/api/campaigns', requireUser, wrap(async (req, res) => {
  const c = cleanCampaign(req.body || {}, req.user.id);
  const id = store.newId();
  if (c.scheduledAt || req.body?.start === 'now') checkCampaign(req.member, { ...c, id, userId: req.user.id });
  const saved = store.put('campaigns', { id, userId: req.user.id, createdAt: new Date().toISOString(), status: c.scheduledAt ? 'scheduled' : 'draft', stats: {}, ...c });
  let warning = null;
  if (!c.scheduledAt && req.body?.start === 'now') { const r = startCampaign(saved.id); warning = r.error || null; }
  res.json({ ...pubCampaign(store.get('campaigns', saved.id)), warning });
}));
app.put('/api/campaigns/:id', requireUser, wrap(async (req, res) => {
  const c = store.get('campaigns', req.params.id);
  if (!c || c.userId !== req.user.id) throw bad('Not found', 404);
  // On/off switch of the list: deactivate = unschedule (scheduled -> draft) or pause (sending -> paused);
  // activate = schedule again (future date) or start/resume sending now.
  if (req.body?.action === 'deactivate') {
    if (c.status === 'scheduled') return res.json(pubCampaign(store.put('campaigns', { id: c.id, status: 'draft' })));
    if (c.status === 'sending') return res.json(pubCampaign(store.put('campaigns', { id: c.id, status: 'paused', error: null })));
    throw bad('This campaign is not active.');
  }
  if (req.body?.action === 'activate') {
    if (!['draft', 'paused', 'failed'].includes(c.status)) throw bad('This campaign cannot be activated.');
    checkCampaign(req.member, c);
    if (c.status === 'draft' && c.scheduledAt && Date.parse(c.scheduledAt) > Date.now()) return res.json(pubCampaign(store.put('campaigns', { id: c.id, status: 'scheduled' })));
    const r = startCampaign(c.id);
    if (r.error) throw bad(r.error);
    return res.json(pubCampaign(store.get('campaigns', c.id)));
  }
  if (req.body?.action === 'cancel') {
    if (!['scheduled', 'sending', 'paused'].includes(c.status)) throw bad('Nothing to cancel.');
    return res.json(pubCampaign(store.put('campaigns', { id: c.id, status: c.stats?.sent ? 'stopped' : 'draft', queue: [] })));
  }
  if (!['draft', 'scheduled'].includes(c.status)) throw bad('A campaign that already started cannot be edited. Duplicate it instead.', 409);
  const next = cleanCampaign({ ...c, ...req.body }, req.user.id);
  if (next.scheduledAt || req.body?.start === 'now') checkCampaign(req.member, { ...c, ...next });
  store.put('campaigns', { id: c.id, ...next, status: next.scheduledAt ? 'scheduled' : 'draft' });
  let warning = null;
  if (!next.scheduledAt && req.body?.start === 'now') { const r = startCampaign(c.id); warning = r.error || null; }
  res.json({ ...pubCampaign(store.get('campaigns', c.id)), warning });
}));
app.delete('/api/campaigns/:id', requireUser, (req, res) => {
  const c = store.get('campaigns', req.params.id);
  if (!c || c.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  if (c.status === 'sending') return res.status(409).json({ error: { message: 'Stop the campaign before deleting it.' } });
  store.remove('campaigns', c.id);
  res.json({ ok: true });
});
app.post('/api/campaigns/:id/send', requireUser, wrap(async (req, res) => {
  const c = store.get('campaigns', req.params.id);
  if (!c || c.userId !== req.user.id) throw bad('Not found', 404);
  if (c.status === 'sending') throw bad('Already sending.', 409);
  checkCampaign(req.member, c);
  const r = startCampaign(c.id);
  if (r.error) throw bad(r.error);
  res.json(pubCampaign(store.get('campaigns', c.id)));
}));

// Builds the queue at send time: only members whose 24h reply window is open; the rest are counted as skipped.
function startCampaign(id) {
  const c = store.get('campaigns', id);
  const a = getAudience(c.userId, c.audienceId);
  const content = campaignMessages(c);
  if (!a || !content) { store.put('campaigns', { id, status: 'failed', error: !a ? 'The audience was deleted.' : 'The content was deleted.' }); return { error: 'The audience or the content of this campaign was deleted.' }; }
  const done = new Set((c.recipients || []).filter((r) => r.ok).map((r) => r.id));
  const members = audienceMembers(c.userId, a).filter((m) => !done.has(m.id));
  const eligible = members.filter(windowOpen);
  // Counts are per unique person: resuming a paused campaign must not count the same people twice
  const eligibleIds = new Set([...(c.eligibleIds || []), ...done, ...eligible.map((m) => m.id)]);
  const failedIds = new Set((c.recipients || []).filter((r) => !r.ok && !r.skipped && !eligible.some((m) => m.id === r.id)).map((r) => r.id));
  const st = { ...(c.stats || {}), eligible: eligibleIds.size, sent: done.size, failed: failedIds.size, skipped: members.length - eligible.length };
  if (!eligible.length) {
    store.put('campaigns', { id, status: done.size ? 'sent' : 'failed', stats: st, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), error: 'Nobody in the audience could receive messages at send time: Instagram only allows messages within 24 hours of the person\'s last message.' });
    return { error: 'Nobody in this audience can receive a message right now (Instagram allows messages only within 24 hours of the person\'s last message).' };
  }
  store.put('campaigns', { id, status: 'sending', queue: eligible.map((m) => m.id), eligibleIds: [...eligibleIds], stats: st, startedAt: c.startedAt || new Date().toISOString(), error: null });
  runBroadcast(id);
  return { ok: true };
}

const campaignMessages = (c) => (c.messages?.length ? { messages: c.messages } : c.contentId ? store.get('contents', c.contentId) : null);
const msgPayload = (m, username) => (m.type === 'text' ? { text: fill(m.text, { username: username || '' }) } : { attachment: { type: m.type, payload: { url: m.url } } });
const broadcasting = new Set();
async function runBroadcast(id) {
  if (broadcasting.has(id)) return;
  broadcasting.add(id);
  try {
    for (;;) {
      const c = store.get('campaigns', id);
      if (!c || c.status !== 'sending') break;
      const [next, ...rest] = c.queue || [];
      if (!next) { store.put('campaigns', { id, status: 'sent', finishedAt: new Date().toISOString(), queue: [] }); break; }
      const u = store.getUser(c.userId);
      const content = campaignMessages(c) || { messages: [] };
      const ct = store.getContact(c.userId, next);
      const rec = { id: next, username: ct?.username || null, at: new Date().toISOString() };
      const st = { eligible: 0, sent: 0, skipped: 0, failed: 0, ...(c.stats || {}) };
      let stop = null;
      if (!ct || !windowOpen(ct)) { rec.ok = false; rec.skipped = true; rec.error = 'Reply window closed before sending'; st.skipped++; }
      else {
        let okCount = 0;
        for (const m of content.messages) {
          try {
            const r = await callAs(u, 'POST', `/${u.id}/messages`, {}, PM, { json: { recipient: { id: next }, message: msgPayload(m, ct.username) } });
            store.addMessage(u.id, next, { mid: r.message_id, from: 'me', text: m.type === 'text' ? fill(m.text, { username: ct.username || '' }) : '', kind: m.type, url: m.url || null, at: new Date().toISOString(), via: 'campaign' });
            okCount++;
          } catch (e) {
            rec.error = e.message;
            if (e.rateLimited) msgBackoff.set(u.id, Date.now() + 30 * 60e3);
            if (e.rateLimited || e.tokenInvalid) stop = e.message;
            break;
          }
          await new Promise((r) => setTimeout(r, (c.msgDelaySec ?? 1) * 1000)); // wait between messages
        }
        rec.ok = okCount === content.messages.length;
        rec.partial = okCount > 0 && !rec.ok;
        if (rec.ok) { st.sent++; store.touchContact(u.id, next, { lastOutgoingAt: rec.at }, `campaign:${id}`); if (c.tag && !ct.tags.includes(c.tag)) store.setContactTags(u.id, next, [...ct.tags, c.tag]); }
        else st.failed++;
      }
      const patch = { id, queue: rest, recipients: [...(c.recipients || []), rec].slice(-5000), stats: st };
      if (stop) Object.assign(patch, { status: 'paused', error: `Paused: ${stop}. Click Resume to continue with the remaining people.`, queue: rest });
      store.put('campaigns', patch);
      if (stop) break;
      if (rest.length) await new Promise((r) => setTimeout(r, (c.personDelaySec ?? 2) * 1000)); // wait between people
    }
  } finally { broadcasting.delete(id); }
}
// Recount stats per unique person (older versions counted a resumed person twice)
for (const c of store.list('campaigns')) {
  if (c.status === 'sending' || !c.recipients?.length) continue;
  const last = new Map(); for (const r of c.recipients) last.set(r.id, r);
  const att = [...last.values()].filter((r) => !r.skipped);
  store.put('campaigns', { id: c.id, stats: { ...(c.stats || {}), eligible: att.length, sent: att.filter((r) => r.ok).length, failed: att.filter((r) => !r.ok).length } });
}
for (const c of store.list('campaigns')) if (c.status === 'sending') setTimeout(() => runBroadcast(c.id), 5000); // resume after restart
// Scheduler: start scheduled campaigns at their time
setInterval(() => { for (const c of store.list('campaigns')) if (c.status === 'scheduled' && c.scheduledAt && Date.parse(c.scheduledAt) <= Date.now()) startCampaign(c.id); }, 20000).unref();

// ---------- instagram_manage_insights
// Ask for several metrics at once; if Meta rejects the batch (e.g. one metric not available for
// this account), retry one by one so the screen still shows everything that is available.
async function metrics(req, p, list, params, permission = PI) {
  try {
    const r = await call(req, 'GET', p, { metric: list.join(','), ...params }, permission);
    return { data: r.data || [], unavailable: [] };
  } catch (e) {
    if (!(e instanceof GraphError) || e.tokenInvalid || e.rateLimited || list.length === 1) throw e;
    const out = { data: [], unavailable: [] };
    for (const m of list) {
      try { out.data.push(...((await call(req, 'GET', p, { metric: m, ...params }, permission)).data || [])); }
      catch (err) { if (!(err instanceof GraphError) || err.tokenInvalid || err.rateLimited) throw err; out.unavailable.push({ metric: m, message: err.message }); }
    }
    return out;
  }
}

const TOTAL_METRICS = ['reach', 'views', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'shares', 'saves', 'replies', 'profile_links_taps', 'follows_and_unfollows'];
app.get('/api/insights/account', requireUser, wrap(async (req, res) => {
  const days = [7, 14, 28, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 28;
  const until = Math.floor(Date.now() / 1000);
  const since = until - days * 86400;
  const [totals, series, followers] = await Promise.all([
    metrics(req, `${ig(req)}/insights`, TOTAL_METRICS, { period: 'day', metric_type: 'total_value', since, until }),
    metrics(req, `${ig(req)}/insights`, ['reach'], { period: 'day', since, until }).catch((e) => ({ data: [], unavailable: [{ metric: 'reach (daily)', message: e.message }] })),
    metrics(req, `${ig(req)}/insights`, ['follower_count'], { period: 'day', since: Math.max(since, until - 30 * 86400), until }).catch((e) => ({ data: [], unavailable: [{ metric: 'follower_count', message: e.message }] })),
  ]);
  const value = (m) => m.total_value?.value ?? (m.values || []).reduce((a, v) => a + (Number(v.value) || 0), 0);
  res.json({
    days,
    totals: Object.fromEntries(totals.data.map((m) => [m.name, { value: value(m), title: m.title, description: m.description, breakdowns: m.total_value?.breakdowns || null }])),
    reachDaily: series.data.find((m) => m.name === 'reach')?.values || [],
    followersDaily: followers.data.find((m) => m.name === 'follower_count')?.values || [],
    followerHistory: store.followerHistory(req.user.id),
    unavailable: [...totals.unavailable, ...series.unavailable, ...followers.unavailable],
  });
}));

app.get('/api/insights/audience', requireUser, wrap(async (req, res) => {
  const out = {};
  for (const b of ['country', 'city', 'age', 'gender']) {
    try {
      const r = await call(req, 'GET', `${ig(req)}/insights`, { metric: 'follower_demographics', period: 'lifetime', metric_type: 'total_value', timeframe: 'this_month', breakdown: b }, PI);
      out[b] = (r.data?.[0]?.total_value?.breakdowns?.[0]?.results || []).map((x) => ({ key: x.dimension_values?.[0], value: x.value })).sort((a, z) => z.value - a.value).slice(0, 10);
    } catch (e) { if (!(e instanceof GraphError) || e.tokenInvalid) throw e; out[b] = { unavailable: e.message }; }
  }
  res.json(out);
}));

// ---------- Live (manual stream key)
// The Instagram API cannot create or start a live. The user generates a stream URL + key in Instagram
// (instagram.com > Create > Live > streaming software) and the panel streams the chosen media in a loop
// with ffmpeg between the start and end time. The user still clicks "Go live" in Instagram.
const LIVE_HOSTS = process.env.LIVE_TEST_HOSTS === '1' ? /^rtmps?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\// : /^(rtmps?):\/\/([a-z0-9.-]+\.)?(fbcdn\.net|facebook\.com|instagram\.com)(:\d+)?\//i;
const hasAudio = (file) => { try { return !!spawnSync(process.env.FFPROBE_PATH || 'ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], { encoding: 'utf8', timeout: 15000 }).stdout.trim(); } catch { return false; } };
const procs = new Map(); // liveId -> { child, stopping }
const mediaPath = (url) => { const f = String(url || '').split('/media/')[1]; return f && /^[a-f0-9]{32}\.(jpg|png|gif|mp4|mov|mp3|m4a|aac|wav)$/.test(f) ? path.join(UPLOAD_DIR, f) : null; };
function cleanLive(b, prev = {}) {
  const name = String(b.name ?? prev.name ?? '').trim().slice(0, 80);
  if (!name) throw bad('Give the live a title.');
  const start = Date.parse(b.startAt), end = Date.parse(b.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw bad('Choose the start and end date and time.');
  if (end <= start) throw bad('The end must be after the start.');
  if (end - start > 4 * 3600e3) throw bad('Instagram lives last up to 4 hours.');
  if (end < Date.now()) throw bad('The end time is in the past.');
  const media = (Array.isArray(b.media) ? b.media : []).slice(0, 20).map((m) => ({ type: m.type === 'video' ? 'video' : 'image', url: String(m.url || ''), name: String(m.name || '').slice(0, 120) || null })).filter((m) => mediaPath(m.url));
  if (!media.length) throw bad('Add at least one image or video to play during the live.');
  const out = { name, startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(), media, imageSeconds: Math.min(300, Math.max(3, Math.round(Number(b.imageSeconds) || 10))) };
  const url = String(b.rtmpUrl ?? '').trim();
  if (url) { if (!LIVE_HOSTS.test(url)) throw bad('Paste the stream URL from Instagram (it starts with rtmps:// and points to Instagram/Facebook servers).'); out.rtmpUrl = url; }
  else if (!prev.rtmpUrl) out.rtmpUrl = null;
  const key = String(b.streamKey ?? '').trim();
  if (key) { if (key.length > 500 || /\s/.test(key)) throw bad('Invalid stream key.'); out.streamKey = store.encrypt(key); }
  return out;
}
const pubLive = (l) => { const { streamKey, logTail, ...rest } = l; return { ...rest, hasKey: !!streamKey, rtmpHost: l.rtmpUrl ? new URL(l.rtmpUrl).host : null, running: procs.has(l.id), log: (logTail || []).slice(-8) }; };

function ffmpegArgs(l, target) {
  const files = l.media.map((m) => ({ ...m, file: mediaPath(m.url) })).filter((m) => m.file && fs.existsSync(m.file));
  if (!files.length) throw new Error('The media files of this live are missing. Upload them again.');
  const video = files.find((m) => m.type === 'video');
  const vf = 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p,fps=30';
  const out = ['-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '2500k', '-maxrate', '2500k', '-bufsize', '5000k', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-f', 'flv', target];
  if (video) {
    // loop the video; add silent audio in case the file has none
    return ['-hide_banner', '-loglevel', 'warning', '-stats', '-re', '-stream_loop', '-1', '-i', video.file, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-filter_complex', hasAudio(video.file) ? `[0:v]${vf}[v];[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=0[a]` : `[0:v]${vf}[v];[1:a]anull[a]`, '-map', '[v]', '-map', '[a]', ...out];
  }
  // images: slideshow in a loop through the concat demuxer
  const list = path.join(UPLOAD_DIR, `live-${l.id}.txt`);
  const lines = files.flatMap((m) => [`file '${m.file}'`, `duration ${l.imageSeconds}`]);
  lines.push(`file '${files[files.length - 1].file}'`);
  fs.writeFileSync(list, lines.join('\n') + '\n');
  return ['-hide_banner', '-loglevel', 'warning', '-stats', '-re', '-stream_loop', '-1', '-f', 'concat', '-safe', '0', '-i', list, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-vf', vf, '-map', '0:v', '-map', '1:a', ...out];
}
function liveLog(id, line) { const l = store.get('lives', id); if (!l) return; const tail = [...(l.logTail || []), `${new Date().toISOString().slice(11, 19)} ${line}`].slice(-40); store.put('lives', { id, logTail: tail }); }

function startLive(id) {
  const l = store.get('lives', id);
  if (!l || procs.has(id)) return;
  const key = l.streamKey ? store.decrypt(l.streamKey) : null;
  if (!l.rtmpUrl || !key) { store.put('lives', { id, status: 'failed', error: 'Add the stream URL and key from Instagram before the start time.' }); return; }
  let args;
  try { args = ffmpegArgs(l, l.rtmpUrl.replace(/\/?$/, '/') + key); }
  catch (e) { store.put('lives', { id, status: 'failed', error: e.message }); return; }
  const child = spawn(process.env.FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  procs.set(id, { child, stopping: false });
  store.put('lives', { id, status: 'live', startedAt: l.startedAt || new Date().toISOString(), error: null });
  liveLog(id, 'Streaming started');
  let buf = '';
  child.stderr.on('data', (d) => {
    buf += d.toString();
    const parts = buf.split(/[\r\n]+/); buf = parts.pop();
    for (const ln of parts) {
      if (!ln.trim()) continue;
      if (ln.startsWith('frame=')) { const st = store.get('lives', id); if (st && Date.now() - (st.statsAt || 0) > 5000) store.put('lives', { id, stats: ln.replace(/\s+/g, ' ').trim().slice(0, 160), statsAt: Date.now() }); }
      else liveLog(id, ln.replace(key, '***').slice(0, 200)); // never log the stream key
    }
  });
  child.on('exit', (code) => {
    const p = procs.get(id); procs.delete(id);
    const cur = store.get('lives', id); if (!cur) return;
    if (p?.stopping || Date.parse(cur.endAt) <= Date.now() + 5000) { store.put('lives', { id, status: p?.stopping && cur.status === 'stopped' ? 'stopped' : 'ended', endedAt: new Date().toISOString() }); liveLog(id, 'Streaming finished'); return; }
    const retries = (cur.retries || 0) + 1;
    liveLog(id, `Stream stopped unexpectedly (code ${code}). ${retries <= 3 ? 'Retrying…' : 'Giving up.'}`);
    if (retries <= 3) { store.put('lives', { id, retries, status: 'scheduled' }); setTimeout(() => startLive(id), 5000); }
    else store.put('lives', { id, status: 'failed', retries, error: 'The stream could not stay connected. Check that the stream key is still valid (Instagram generates a new key for each live).' });
  });
}
function stopLive(id, status = 'stopped') {
  const p = procs.get(id);
  if (p) { p.stopping = true; store.put('lives', { id, status }); p.child.kill('SIGINT'); setTimeout(() => { try { p.child.kill('SIGKILL'); } catch {} }, 8000); }
  else store.put('lives', { id, status });
}
// Scheduler: start at startAt, stop at endAt
setInterval(() => {
  const now = Date.now();
  for (const l of store.list('lives')) {
    if (l.status === 'scheduled' && Date.parse(l.startAt) <= now && Date.parse(l.endAt) > now) startLive(l.id);
    if (l.status === 'scheduled' && Date.parse(l.endAt) <= now) store.put('lives', { id: l.id, status: 'failed', error: 'The end time passed before the live could start.' });
    if (l.status === 'live' && Date.parse(l.endAt) <= now) stopLive(l.id, 'ended');
    if (l.status === 'live' && !procs.has(l.id) && Date.parse(l.endAt) > now) startLive(l.id); // resume after a restart
  }
}, 10000).unref();
const stopAllLives = () => { for (const [, p] of procs) { p.stopping = true; try { p.child.kill('SIGINT'); } catch {} } };
process.on('SIGINT', () => { stopAllLives(); process.exit(0); });
process.on('SIGTERM', () => { stopAllLives(); process.exit(0); });

app.get('/api/lives', requireUser, (req, res) => res.json(store.list('lives', req.user.id).sort((a, b) => b.startAt.localeCompare(a.startAt)).map(pubLive)));
app.get('/api/lives/:id', requireUser, (req, res) => {
  const l = store.get('lives', req.params.id);
  if (!l || l.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  res.json({ ...pubLive(l), log: (l.logTail || []).slice(-30) });
});
app.post('/api/lives', requireUser, requireFeature('live'), wrap(async (req, res) => {
  const v = cleanLive(req.body || {});
  const l = store.put('lives', { id: store.newId(), userId: req.user.id, createdAt: new Date().toISOString(), status: req.body?.activate === false ? 'draft' : 'scheduled', ...v });
  res.json(pubLive(l));
}));
app.put('/api/lives/:id', requireUser, requireFeature('live'), wrap(async (req, res) => {
  const l = store.get('lives', req.params.id);
  if (!l || l.userId !== req.user.id) throw bad('Not found', 404);
  const a = req.body?.action;
  if (a === 'stop') { if (l.status !== 'live') throw bad('This live is not running.'); stopLive(l.id, 'stopped'); return res.json(pubLive(store.get('lives', l.id))); }
  if (a === 'deactivate') { if (l.status !== 'scheduled') throw bad('Only scheduled lives can be deactivated.'); return res.json(pubLive(store.put('lives', { id: l.id, status: 'draft' }))); }
  if (a === 'activate') {
    if (!['draft', 'failed', 'stopped'].includes(l.status)) throw bad('This live cannot be activated.');
    if (Date.parse(l.endAt) <= Date.now()) throw bad('The end time already passed. Edit the dates first.');
    if (!l.rtmpUrl || !l.streamKey) throw bad('Add the stream URL and key from Instagram first (Edit).');
    return res.json(pubLive(store.put('lives', { id: l.id, status: 'scheduled', retries: 0, error: null })));
  }
  if (l.status === 'live') throw bad('Stop the live before editing it.', 409);
  const v = cleanLive({ ...l, ...req.body, streamKey: req.body?.streamKey || '', rtmpUrl: req.body?.rtmpUrl ?? l.rtmpUrl ?? '' }, l);
  res.json(pubLive(store.put('lives', { id: l.id, ...v, status: l.status === 'scheduled' || req.body?.activate ? 'scheduled' : l.status === 'draft' ? 'draft' : 'scheduled', retries: 0, error: null })));
}));
app.delete('/api/lives/:id', requireUser, (req, res) => {
  const l = store.get('lives', req.params.id);
  if (!l || l.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  if (procs.has(l.id)) stopLive(l.id);
  store.remove('lives', l.id);
  res.json({ ok: true });
});

// ---------- dashboard (one request, cached 15 min per account and period to protect the API quota)
const DASH_TOTALS = ['reach', 'views', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'shares', 'saves', 'profile_links_taps', 'follows_and_unfollows'];
app.get('/api/dashboard', requireUser, wrap(async (req, res) => {
  const days = [7, 14, 28, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 28;
  const uid = req.user.id;
  const fresh = req.query.refresh === '1';
  if (fresh) remoteCache.delete(`${uid}:dash:${days}`);
  const remote = await cached(`${uid}:dash:${days}`, 15 * 60e3, async () => {
    const until = Math.floor(Date.now() / 1000);
    const since = until - days * 86400;
    const value = (m) => m.total_value?.value ?? (m.values || []).reduce((a, v) => a + (Number(v.value) || 0), 0);
    const toMap = (r) => Object.fromEntries(r.data.map((m) => [m.name, value(m)]));
    const safe = (p) => p.catch((e) => { if (e instanceof GraphError && !e.tokenInvalid) return { data: [], unavailable: [{ metric: '*', message: e.message }] }; throw e; });
    const [cur, prev, reach, fol, media, profile] = await Promise.all([
      safe(metrics(req, `${ig(req)}/insights`, DASH_TOTALS, { period: 'day', metric_type: 'total_value', since, until })),
      safe(metrics(req, `${ig(req)}/insights`, DASH_TOTALS, { period: 'day', metric_type: 'total_value', since: since - days * 86400, until: since })),
      safe(metrics(req, `${ig(req)}/insights`, ['reach'], { period: 'day', since, until })),
      safe(metrics(req, `${ig(req)}/insights`, ['follower_count'], { period: 'day', since: Math.max(since, until - 30 * 86400), until })),
      call(req, 'GET', `${ig(req)}/media`, { fields: 'id,caption,media_type,media_product_type,thumbnail_url,media_url,permalink,timestamp,like_count,comments_count', limit: 50 }, PB),
      call(req, 'GET', ig(req), { fields: 'followers_count,media_count' }, PB),
    ]);
    // Per-post reach/saves/shares for the 6 most engaging posts of the period (6 calls, cached with the rest)
    const inPeriod = (media.data || []).filter((m) => Date.parse(m.timestamp) >= since * 1000);
    const top = [...inPeriod].sort((a, b) => (b.like_count + b.comments_count) - (a.like_count + a.comments_count)).slice(0, 6);
    const topInsights = await Promise.all(top.map(async (m) => {
      const kind = m.media_product_type === 'REELS' ? 'REELS' : 'FEED';
      try { const r = await metrics(req, `/${m.id}/insights`, kind === 'REELS' ? ['reach', 'views', 'saved', 'shares'] : ['reach', 'views', 'saved', 'shares'], {}); return [m.id, Object.fromEntries(r.data.map((x) => [x.name, x.values?.[0]?.value ?? x.total_value?.value ?? 0]))]; }
      catch { return [m.id, {}]; }
    }));
    return { cur: toMap(cur), prev: toMap(prev), unavailable: [...cur.unavailable], reachDaily: reach.data.find((m) => m.name === 'reach')?.values || [], followersDaily: fol.data.find((m) => m.name === 'follower_count')?.values || [], media: media.data || [], profile, topInsights: Object.fromEntries(topInsights), fetchedAt: new Date().toISOString() };
  });
  if (remote.rateLimited) return res.status(429).json({ error: { message: 'Meta rate limit reached. The dashboard will load again in a few minutes.', code: 4, rateLimited: true } });

  // Local data (no API calls): Direct, contacts, campaigns, automations, publications
  const fromTs = Date.now() - days * 864e5;
  const msgs = Object.values(store.threads(uid)).flat().filter((m) => Date.parse(m.at) >= fromTs);
  const contacts = store.contacts(uid);
  const camps = store.list('campaigns', uid);
  const runs = store.autoLog(uid).filter((l) => Date.parse(l.at) >= fromTs);
  const jobs = store.list('jobs', uid);
  const inPeriod = remote.media.filter((m) => Date.parse(m.timestamp) >= fromTs);
  const byFormat = {};
  for (const m of inPeriod) {
    const k = m.media_product_type === 'REELS' ? 'Reels' : m.media_type === 'CAROUSEL_ALBUM' ? 'Carousels' : m.media_type === 'VIDEO' ? 'Videos' : 'Photos';
    const f = (byFormat[k] ||= { format: k, posts: 0, likes: 0, comments: 0 });
    f.posts++; f.likes += m.like_count || 0; f.comments += m.comments_count || 0;
  }
  const weekday = Array.from({ length: 7 }, (_, i) => ({ day: i, posts: 0, engagement: 0 }));
  for (const m of remote.media) { const d = new Date(m.timestamp).getDay(); weekday[d].posts++; weekday[d].engagement += (m.like_count || 0) + (m.comments_count || 0); }
  res.json({
    days, fetchedAt: remote.fetchedAt,
    totals: remote.cur, previous: remote.prev, unavailable: remote.unavailable,
    reachDaily: remote.reachDaily, followersDaily: remote.followersDaily, followerHistory: store.followerHistory(uid),
    profile: remote.profile,
    posts: { count: inPeriod.length, likes: inPeriod.reduce((a, m) => a + (m.like_count || 0), 0), comments: inPeriod.reduce((a, m) => a + (m.comments_count || 0), 0) },
    byFormat: Object.values(byFormat).sort((a, b) => (b.likes + b.comments) / b.posts - (a.likes + a.comments) / a.posts),
    weekday,
    topPosts: [...inPeriod].sort((a, b) => (b.like_count + b.comments_count) - (a.like_count + a.comments_count)).slice(0, 6).map((m) => ({ ...m, insights: remote.topInsights[m.id] || {} })),
    direct: {
      received: msgs.filter((m) => m.from === 'them').length, sent: msgs.filter((m) => m.from === 'me').length,
      conversations: new Set(Object.entries(store.threads(uid)).filter(([, l]) => l.some((m) => Date.parse(m.at) >= fromTs)).map(([k]) => k)).size,
      newContacts: contacts.filter((c) => Date.parse(c.firstSeenAt) >= fromTs).length, contacts: contacts.length, windowOpen: contacts.filter(windowOpen).length,
    },
    automation: { runs: runs.length, campaignRuns: runs.filter((l) => l.campaign).length, activeCampaigns: camps.filter(campaignLive).length, broadcastsSent: camps.filter((c) => c.type === 'broadcast' && c.finishedAt && Date.parse(c.finishedAt) >= fromTs).length, dmsSent: camps.reduce((a, c) => a + (c.stats?.sent || 0), 0) },
    publishing: { published: jobs.filter((j) => j.status === 'published' && Date.parse(j.publishedAt) >= fromTs).length, scheduled: jobs.filter((j) => j.status === 'scheduled').length, failed: jobs.filter((j) => j.status === 'failed').length },
  });
}));

const MEDIA_METRICS = {
  FEED: ['reach', 'views', 'likes', 'comments', 'shares', 'saved', 'total_interactions', 'profile_visits', 'follows'],
  REELS: ['reach', 'views', 'likes', 'comments', 'shares', 'saved', 'total_interactions', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time'],
  STORY: ['reach', 'views', 'replies', 'shares', 'total_interactions', 'navigation', 'follows', 'profile_visits'],
};
app.get('/api/insights/media/:id', requireUser, wrap(async (req, res) => {
  const id = safeId(req.params.id);
  const media = await call(req, 'GET', `/${id}`, { fields: 'id,media_type,media_product_type,timestamp,caption,permalink,like_count,comments_count' }, PB);
  const kind = media.media_product_type === 'REELS' ? 'REELS' : media.media_product_type === 'STORY' ? 'STORY' : 'FEED';
  const r = await metrics(req, `/${id}/insights`, MEDIA_METRICS[kind], {});
  res.json({ media, kind, metrics: Object.fromEntries(r.data.map((m) => [m.name, { value: m.values?.[0]?.value ?? m.total_value?.value ?? 0, title: m.title }])), unavailable: r.unavailable });
}));

// ---------- health / permissions / account
// calls of every account of the panel: only for the owner of the system
app.get('/api/health', requireUser, (req, res) => (req.member.role === 'admin' && !req.member.invited ? res.json(healthReport()) : res.status(403).json({ error: { message: 'This page is only for the owner of the system.' } })));

app.post('/api/account/delete', requireUser, wrap(async (req, res) => {
  store.put('members', { id: req.member.id, igAccounts: (req.member.igAccounts || []).filter((x) => x !== req.user.id) });
  store.deleteUser(req.user.id);
  const s = store.getSession(req.sid);
  if (!s) setCookie(res, 'wsid', '', 0);
  res.json({ ok: true, remaining: s?.accounts?.length || 0 });
}));

// ---------- Meta callbacks (Instagram > API setup with Instagram login > Business login settings)
function parseSignedRequest(sr) {
  if (!sr || !cfg.appSecret) return null;
  const [sig, payload] = String(sr).split('.');
  if (!sig || !payload) return null;
  const expected = crypto.createHmac('sha256', cfg.appSecret).update(payload).digest('base64url');
  if (sig.replace(/=+$/, '') !== expected) return null;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
}

app.post('/meta/deauthorize', (req, res) => {
  const data = parseSignedRequest(req.body.signed_request);
  if (!data) return res.status(400).json({ error: 'invalid signed_request' });
  if (data.user_id) for (const u of store.allUsers()) if (u.ownerId === String(data.user_id) || u.id === String(data.user_id)) store.upsertUser(u.id, { token: null, tokenInvalid: true });
  res.json({ ok: true });
});

app.post('/meta/data-deletion', (req, res) => {
  const data = parseSignedRequest(req.body.signed_request);
  if (!data) return res.status(400).json({ error: 'invalid signed_request' });
  const code = crypto.randomBytes(8).toString('hex');
  if (data.user_id) for (const u of store.allUsers()) if (u.ownerId === String(data.user_id) || u.id === String(data.user_id)) store.deleteUser(u.id);
  store.recordDeletion(code, { status: 'completed' });
  res.json({ url: `${cfg.baseUrl}/data-deletion?code=${code}`, confirmation_code: code });
});

// ---------- content agent (Slace): chat, brand kit, references (accounts, images, rules), daily automation, AI art
// State per Instagram account in store "agent"; generated posts in "agentPosts".
const AGENT_LANGS = { pt: 'Brazilian Portuguese', en: 'English', es: 'Spanish' };
const AUTO_DEFAULT = { on: false, freq: 'daily', hour: 9, format: 'feed', topics: '', lang: 'pt', lastRun: null, history: [] };
const agentOf = (igId) => {
  const a = store.get('agent', igId) || { id: igId, userId: igId };
  const out = { brand: null, references: [], refImages: [], rules: '', ...a, auto: { ...AUTO_DEFAULT, ...(a.auto || {}) } };
  // several conversations; the old single chat becomes the first one
  if (!Array.isArray(out.chats)) {
    const old = Array.isArray(a.chat) ? a.chat : [];
    out.chats = old.length ? [{ id: 'c' + crypto.randomBytes(6).toString('hex'), title: chatTitle(old), createdAt: old[0].at || new Date().toISOString(), updatedAt: old.at(-1).at || new Date().toISOString(), messages: old }] : [];
    if (old.length && store.get('agent', igId)) store.put('agent', { id: igId, chats: out.chats, chat: [] }); // keep the ids stable
  }
  delete out.chat;
  return out;
};
const chatTitle = (msgs) => { const u = msgs.find((m) => m.role === 'user'); const t = (u?.text || msgs.find((m) => m.title)?.title || 'New chat').replace(/\s+/g, ' ').trim(); return t.length > 48 ? t.slice(0, 46).trimEnd() + '…' : t; };
const pubChats = (a) => [...a.chats].sort((x, y) => String(y.updatedAt).localeCompare(String(x.updatedAt))).map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, count: c.messages.length }));
// adds messages to a conversation (creates it when chatId is empty or unknown); returns its id
function pushChat(igId, chatId, msgs) {
  const a = agentOf(igId), now = new Date().toISOString();
  let c = chatId && a.chats.find((x) => x.id === chatId);
  const chats = a.chats.filter((x) => x !== c);
  if (!c) c = { id: 'c' + crypto.randomBytes(6).toString('hex'), title: '', createdAt: now, messages: [] };
  c = { ...c, messages: [...c.messages, ...msgs].slice(-80), updatedAt: now };
  if (!c.title || c.title === 'New chat') c.title = chatTitle(c.messages);
  store.put('agent', { ...a, chats: [c, ...chats].sort((x, y) => String(y.updatedAt).localeCompare(String(x.updatedAt))).slice(0, 40) });
  return c.id;
}
const pubAgentPost = (p) => p && ({ id: p.id, status: p.status, format: p.format, lang: p.lang, source: p.source || 'manual', title: p.title, why: p.why, headline: p.headline, subline: p.subline, caption: p.caption, hashtags: p.hashtags || [], visual: p.visual, imageUrl: p.imageUrl || null, error: p.error || null, createdAt: p.createdAt, imageAt: p.imageAt || null });
const pubAuto = (au) => ({ on: !!au.on, freq: au.freq, hour: au.hour, format: au.format, topics: au.topics, lang: au.lang, lastRun: au.lastRun, history: (au.history || []).slice(0, 10) });
const cleanHandle = (v) => String(v || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').toLowerCase();
const engagement = (m) => (m.like_count || 0) + (m.comments_count || 0) * 3;
const thumbOfMedia = (m) => (m?.media_type === 'VIDEO' ? m.thumbnail_url : m?.media_url || m?.thumbnail_url) || null;
const kindOf = (m) => (m.media_product_type === 'REELS' ? 'reel' : m.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : m.media_type === 'VIDEO' ? 'video' : 'photo');
const ownMediaUrl = (u) => typeof u === 'string' && u.startsWith(`${cfg.baseUrl}/media/`) && /^[a-f0-9]{32}\.(jpg|png)$/.test(u.split('/media/')[1]);
const agentPosts = (igId) => store.list('agentPosts', igId).sort((x, y) => y.createdAt.localeCompare(x.createdAt));

// ---------- brand database: what the owner writes about the brand. It is added to what we read from the Instagram profile and wins when both disagree.
const KB_FIELDS = { about: ['The business', 1500], offer: ['Products, services and prices', 2500], audience: ['Ideal customer', 1200], proof: ['Differentials and proof', 1500], contact: ['Contact and links', 800], voice: ['How the brand speaks', 1200], visual: ['Visual style', 1200], extra: ['Other information', 2500] };
const KB_COLORS = { main: ['main colour', 'primary'], accent: ['highlight colour', 'accent'], background: ['background colour', 'background'], text: ['text colour', 'text'] };
const KB_LOOK = ['visual'];
const kbOf = (a) => ({ texts: {}, colors: {}, logo: null, ...(a.kb || {}) });
// scope "look": only what matters to draw (colours, visual style, rules)
function kbText(a, look = false) {
  const kb = kbOf(a);
  const texts = Object.entries(KB_FIELDS).filter(([k]) => kb.texts[k] && (!look || KB_LOOK.includes(k))).map(([k, [l]]) => `${l}: ${kb.texts[k]}`);
  const cols = Object.entries(KB_COLORS).filter(([k]) => kb.colors[k]).map(([k, [l]]) => `${l} ${kb.colors[k]}`);
  if (cols.length) texts.push(`Official colours: ${cols.join(', ')}`);
  return [texts.length && `BRAND DATABASE (written by the owner of this account; it complements what was read from the Instagram profile and WINS when they disagree. Use these facts, never invent prices, numbers, clients or contacts that are not here or in the posts):\n${texts.join('\n')}`,
    a.rules && `BRAND RULES (always follow):\n${a.rules}`].filter(Boolean).join('\n\n');
}
// the brand used to create: the analysis of the profile + the database. Never save this object.
function brandOf(a) {
  const kb = kbOf(a), b = a.brand || {};
  const own = Object.entries(KB_COLORS).filter(([k]) => kb.colors[k]).map(([k, [name, use]]) => ({ hex: kb.colors[k], name, use }));
  const roles = { main: /primary|main|principal/i, accent: /accent|secondary|destaque|gradient|gradiente/i, background: /background|fundo|base/i, text: /text|texto|ink/i };
  const rest = (b.palette || []).filter((c) => !Object.entries(roles).some(([k, re]) => kb.colors[k] && re.test(c.use || '')));
  return { ...b, palette: own.length ? [...own, ...rest] : b.palette || [], logo: kb.logo || b.logo || null, base: kbText(a), baseLook: kbText(a, true), refImages: a.refImages || [] };
}
app.get('/api/brand-base', requireUser, (req, res) => {
  const a = agentOf(req.user.id), kb = kbOf(a), b = a.brand;
  res.json({ texts: kb.texts, colors: kb.colors, logo: kb.logo, rules: a.rules, refImages: a.refImages, references: a.references, updatedAt: kb.updatedAt || null,
    limits: Object.fromEntries(Object.entries(KB_FIELDS).map(([k, [, n]]) => [k, n])),
    profile: b && { niche: b.niche, summary: b.summary, tone: b.tone, palette: b.palette || [], logo: b.logo || null, analyzedAt: b.analyzedAt || null } });
});
app.put('/api/brand-base', requireUser, (req, res) => {
  const b = req.body || {}, a = agentOf(req.user.id), old = kbOf(a);
  const texts = Object.fromEntries(Object.entries(KB_FIELDS).map(([k, [, n]]) => [k, String(b.texts?.[k] ?? '').trim().slice(0, n)]).filter(([, v]) => v));
  const colors = Object.fromEntries(Object.keys(KB_COLORS).map((k) => [k, String(b.colors?.[k] || '').toUpperCase()]).filter(([, v]) => /^#[0-9A-F]{6}$/.test(v)));
  const logo = ownMediaUrl(b.logo) ? b.logo : null;
  const refImages = [...new Set((Array.isArray(b.refImages) ? b.refImages : []).filter(ownMediaUrl))].slice(0, 6);
  const references = [...new Set((Array.isArray(b.references) ? b.references : []).map(cleanHandle).filter((u) => /^[a-z0-9._]{1,30}$/.test(u)))].slice(0, 5);
  const rules = String(b.rules || '').trim().slice(0, 1500);
  // a new look starts from the database, not from the style kept from older posts
  const newLook = JSON.stringify([old.colors, old.texts.visual || '', a.refImages]) !== JSON.stringify([colors, texts.visual || '', refImages]);
  const brand = a.brand && newLook ? { ...a.brand, style: undefined } : a.brand;
  if (JSON.stringify(references) !== JSON.stringify(a.references)) for (const k of remoteCache.keys()) if (k.startsWith(`${req.user.id}:agent:refs`)) remoteCache.delete(k);
  store.put('agent', { ...a, brand, rules, refImages, references, kb: { texts, colors, logo, updatedAt: new Date().toISOString() } });
  res.json({ ok: true, updatedAt: agentOf(req.user.id).kb.updatedAt });
});

app.get('/api/agent', requireUser, (req, res) => {
  const a = agentOf(req.user.id);
  // an art that was being created when the server restarted
  for (const p of store.list('agentPosts', req.user.id)) if (p.status === 'generating' && !agentRunning.has(p.id) && Date.now() - Date.parse(p.genAt || 0) > 5 * 60e3) store.put('agentPosts', { id: p.id, status: p.imageUrl ? 'ready' : 'idea', error: 'The art was interrupted. Try again.' });
  res.json({ configured: agentConfigured(), brand: a.brand, references: a.references, refImages: a.refImages, rules: a.rules, auto: pubAuto(a.auto), chats: pubChats(a), usage: usageOf(req.member), posts: agentPosts(req.user.id).slice(0, 80).map(pubAgentPost) });
});

// Brand kit from the profile picture and the latest posts
// Saves a remote image (the profile picture link from Meta expires) as our own /media file.
async function saveRemoteImage(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20e3) });
    const type = (r.headers.get('content-type') || '').split(';')[0];
    if (!r.ok || !/^image\/(jpeg|png)$/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) return null;
    const name = crypto.randomBytes(16).toString('hex') + (type === 'image/png' ? '.png' : '.jpg');
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf, { mode: 0o600 });
    return `${cfg.baseUrl}/media/${name}`;
  } catch { return null; }
}
const LIA_MSG = {
  pt: { title: 'Pronto, conheci sua marca!', text: (b) => `Estudei sua foto de perfil e seus últimos posts. ${b.summary}\n\nSe o logo não estiver certo, é só trocar. Agora já posso criar seus posts.`, create: 'Criar um post para hoje', createText: 'Crie um post com arte para hoje, sobre algo que está em alta no meu nicho.', logo: 'Trocar logo', auto: 'Ligar post diário' },
  en: { title: 'Done, I know your brand!', text: (b) => `I studied your profile picture and latest posts. ${b.summary}\n\nIf the logo is not right, just change it. I can create your posts now.`, create: 'Create a post for today', createText: 'Create a post with art for today, about something that is trending in my niche.', logo: 'Change logo', auto: 'Turn on daily post' },
};
LIA_MSG.es = LIA_MSG.en;
// Brand kit from the profile picture and the latest posts (runs by itself the first time the agent is opened)
async function analyzeBrand(user, lang = 'pt', opts = {}) {
  const [p, media] = await Promise.all([
    callAs(user, 'GET', `/${user.id}`, { fields: 'username,name,biography,profile_picture_url' }, PB),
    callAs(user, 'GET', `/${user.id}/media`, { fields: MEDIA_FIELDS, limit: 12 }, PB),
  ]);
  const posts = (media.data || []).filter((m) => thumbOfMedia(m));
  const kb = kbText(agentOf(user.id));
  if (!posts.length && !kbOf(agentOf(user.id)).texts.about) throw bad('Publish at least one post on Instagram so the agent can learn your style.');
  const text = `Business: @${p.username} — ${p.name || ''}\nBio: ${p.biography || '-'}\nRecent captions:\n${posts.slice(0, 8).map((m, i) => `${i + 1}. ${String(m.caption || '').slice(0, 300)}`).join('\n')}\n\nThe first image is the profile picture (logo); the others are recent posts. Language for the texts: ${AGENT_LANGS[lang]}.${kb ? `\n\n${kb}` : ''}`;
  const out = await askJSON(BRAND_SYSTEM, text, [p.profile_picture_url, ...posts.slice(0, 9).map(thumbOfMedia)]);
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toUpperCase() : null);
  const prev = agentOf(user.id).brand;
  const logo = prev?.logoCustom ? prev.logo : (p.profile_picture_url && await saveRemoteImage(p.profile_picture_url)) || p.profile_picture_url || null;
  const brand = {
    palette: (Array.isArray(out.palette) ? out.palette : []).map((c) => ({ hex: hex(c?.hex), name: String(c?.name || '').slice(0, 40), use: String(c?.use || '').slice(0, 20) })).filter((c) => c.hex).slice(0, 6),
    typography: String(out.typography || '').slice(0, 400), layout: String(out.layout || '').slice(0, 600), imagery: String(out.imagery || '').slice(0, 400),
    tone: String(out.tone || '').slice(0, 400), niche: String(out.niche || '').slice(0, 300), summary: String(out.summary || '').slice(0, 800),
    logo, logoCustom: !!prev?.logoCustom, styleRefs: posts.filter((m) => m.media_type !== 'VIDEO').sort((x, y) => engagement(y) - engagement(x)).slice(0, 3).map((m) => m.id),
    lang, analyzedAt: new Date().toISOString(),
  };
  const a = agentOf(user.id);
  const L = LIA_MSG[lang] || LIA_MSG.pt;
  const msg = { role: 'lia', title: L.title, text: L.text(brand), card: 'brand', at: new Date().toISOString(), postIds: [],
    buttons: [{ label: L.create, kind: 'send', value: L.createText }, { label: L.logo, kind: 'upload_logo' }, { label: L.auto, kind: 'tab', value: 'auto' }] };
  store.put('agent', { ...agentOf(user.id), brand });
  const chatId = pushChat(user.id, opts.chatId || pubChats(agentOf(user.id))[0]?.id, [msg]);
  return { brand, message: msg, chatId };
}
const analyzing = new Map();
const analyzeOnce = (user, lang, opts) => {
  if (!analyzing.has(user.id)) analyzing.set(user.id, analyzeBrand(user, lang, opts).then((r) => {
    if (!agentOf(user.id).references.length) discoverOnce(user).catch(() => {}); // niche profiles, in the background
    return r;
  }).finally(() => analyzing.delete(user.id)));
  return analyzing.get(user.id);
};
// Slace finds reference profiles of the niche on its own (checked one by one on Instagram)
async function discoverReferences(user) {
  const a = agentOf(user.id);
  if (!a.brand) return [];
  const out = await askJSON(REFS_SYSTEM, `Business: @${user.username || ''}\nNiche: ${a.brand.niche}\nStyle: ${a.brand.summary}\nTone: ${a.brand.tone}\nCountry/language: ${AGENT_LANGS[a.brand.lang] || 'Brazilian Portuguese'}${kbText(a) ? `\n\n${kbText(a)}` : ''}`);
  const cands = [...new Set((Array.isArray(out.usernames) ? out.usernames : []).map(cleanHandle).filter((u) => /^[a-z0-9._]{1,30}$/.test(u) && u !== String(user.username || '').toLowerCase()))].slice(0, 15);
  const ok = [];
  for (const u of cands) {
    if (ok.length >= 5) break;
    try {
      const r = await callAs(user, 'GET', `/${user.id}`, { fields: `business_discovery.username(${u}){username,followers_count,media_count}` }, PB);
      if (r.business_discovery?.media_count > 5) ok.push(r.business_discovery.username.toLowerCase());
    } catch { /* not found or not professional */ }
  }
  if (ok.length && !agentOf(user.id).references.length) store.put('agent', { ...agentOf(user.id), references: ok, referencesAuto: true });
  return ok;
}
const discovering = new Map();
const discoverOnce = (user) => {
  if (!discovering.has(user.id)) discovering.set(user.id, discoverReferences(user).finally(() => discovering.delete(user.id)));
  return discovering.get(user.id);
};
app.post('/api/agent/brand/analyze', requireUser, wrap(async (req, res) => {
  const lang = AGENT_LANGS[req.body?.lang] ? req.body.lang : 'pt';
  res.json(await analyzeOnce(req.user, lang, { chatId: String(req.body?.chatId || '') || null }));
}));
// The client can change the logo (upload) and adjust the colours
app.put('/api/agent/brand', requireUser, (req, res) => {
  const a = agentOf(req.user.id), b = req.body || {};
  if (!a.brand) return res.status(400).json({ error: { message: 'Analyze your brand first.' } });
  const brand = { ...a.brand };
  if (b.logo !== undefined) { if (!ownMediaUrl(b.logo)) return res.status(400).json({ error: { message: 'Upload the logo as a JPEG or PNG image.' } }); brand.logo = b.logo; brand.logoCustom = true; }
  if (Array.isArray(b.palette)) brand.palette = b.palette.map((c) => ({ hex: /^#[0-9a-f]{6}$/i.test(String(c?.hex)) ? String(c.hex).toUpperCase() : null, name: String(c?.name || '').slice(0, 40), use: String(c?.use || '').slice(0, 20) })).filter((c) => c.hex).slice(0, 8);
  store.put('agent', { ...a, brand });
  res.json({ brand });
});

// References: example accounts (Business Discovery), reference images and rules
app.put('/api/agent/references', requireUser, (req, res) => {
  const list = [...new Set((Array.isArray(req.body?.usernames) ? req.body.usernames : []).map(cleanHandle).filter((u) => /^[a-z0-9._]{1,30}$/.test(u)))].slice(0, 5);
  store.put('agent', { ...agentOf(req.user.id), references: list });
  for (const k of remoteCache.keys()) if (k.startsWith(`${req.user.id}:agent:refs`)) remoteCache.delete(k);
  res.json({ references: list });
});
app.put('/api/agent/ref-images', requireUser, (req, res) => {
  const list = [...new Set((Array.isArray(req.body?.urls) ? req.body.urls : []).filter(ownMediaUrl))].slice(0, 6);
  store.put('agent', { ...agentOf(req.user.id), refImages: list });
  res.json({ refImages: list });
});
app.put('/api/agent/rules', requireUser, (req, res) => {
  const rules = String(req.body?.rules || '').slice(0, 1500);
  store.put('agent', { ...agentOf(req.user.id), rules });
  res.json({ rules });
});

async function referencePosts(user) {
  const refs = agentOf(user.id).references || [];
  return cached(`${user.id}:agent:refs:${refs.join(',')}`, 6 * 3600e3, async () => {
    const accounts = [], posts = [];
    for (const u of refs) {
      try {
        const r = await callAs(user, 'GET', `/${user.id}`, { fields: `business_discovery.username(${u}){username,name,profile_picture_url,followers_count,media.limit(30){id,caption,like_count,comments_count,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp}}` }, PB);
        const d = r.business_discovery || {};
        accounts.push({ username: d.username || u, name: d.name || '', picture: d.profile_picture_url || null, followers: d.followers_count || 0, ok: true });
        for (const m of d.media?.data || []) posts.push({ ...m, account: d.username || u, followers: d.followers_count || 0, score: engagement(m) });
      } catch (e) {
        accounts.push({ username: u, ok: false, error: /does not exist|cannot be found|not.*business/i.test(e.message) ? 'Not found or not a professional (business/creator) account.' : e.message });
      }
    }
    // relative performance: engagement compared with that account's average
    const avg = {};
    for (const p of posts) (avg[p.account] ||= []).push(p.score);
    for (const k in avg) avg[k] = avg[k].reduce((a, b) => a + b, 0) / avg[k].length || 1;
    for (const p of posts) p.lift = Math.round((p.score / avg[p.account]) * 100) / 100;
    posts.sort((a, b) => b.lift - a.lift || b.score - a.score);
    return { accounts, posts: posts.slice(0, 24), fetchedAt: new Date().toISOString() };
  });
}
app.get('/api/agent/references/top', requireUser, wrap(async (req, res) => {
  if (req.query.refresh === '1') for (const k of remoteCache.keys()) if (k.startsWith(`${req.user.id}:agent:refs`)) remoteCache.delete(k);
  const r = await referencePosts(req.user);
  if (r.rateLimited) return res.status(429).json({ error: { message: 'Meta rate limit reached. Try again in a few minutes.', code: 4 } });
  res.json(r);
}));

const brandText = (a) => {
  const b = brandOf(a);
  const u = store.getUser(a.id);
  return [`ACCOUNT LOCK (most important rule): everything you create is ONLY for @${u?.username || ''}${u?.name ? ` (${u.name})` : ''}, whose business is: ${kbOf(a).texts.about?.slice(0, 400) || b.niche || b.summary}. Talk only about this niche, its products, services and customers. Never use subjects, examples, professions or offers of another business. If the person asks for a theme outside the niche, connect it to this business.`,
    `BRAND KIT\nNiche: ${b.niche}\nTone: ${b.tone}\nStyle: ${b.summary}\nLayout: ${b.layout}\nImagery: ${b.imagery}\nColours: ${(b.palette || []).map((c) => c.hex + ' ' + c.name).join(', ')}`,
    b.base].filter(Boolean).join('\n\n');
};

// Ideas with copy (text only). Used by the chat, the automation and the Arts tab.
async function createIdeas(user, member, { topic = '', format = 'feed', count = 3, lang, referenceIds = [], source = 'manual', avoid = [] }) {
  if (!agentConfigured()) throw bad('The content agent is not configured yet (OPENAI_API_KEY).', 503);
  if (!agentOf(user.id).brand) await analyzeOnce(user, AGENT_LANGS[lang] ? lang : 'pt');
  const a = agentOf(user.id);
  lang = AGENT_LANGS[lang] ? lang : a.brand.lang || 'pt';
  count = Math.min(Math.max(Number(count) || 3, 1), 4);
  format = format === 'story' ? 'story' : 'feed';
  const own = await callAs(user, 'GET', `/${user.id}/media`, { fields: MEDIA_FIELDS, limit: 25 }, PB).catch(() => ({ data: [] }));
  const best = (own.data || []).sort((x, y) => engagement(y) - engagement(x)).slice(0, 5);
  const refData = a.references.length ? await referencePosts(user).catch(() => ({ posts: [] })) : { posts: [] };
  const pick = referenceIds.length ? refData.posts.filter((p) => referenceIds.includes(p.id)) : (refData.posts || []).slice(0, 8);
  const text = [
    `Language: ${AGENT_LANGS[lang]}. Create ${count} ${format === 'story' ? 'Instagram story' : 'Instagram feed post'} ideas.`,
    topic && `Theme requested by the user: ${String(topic).slice(0, 600)}`,
    brandText(a),
    `OWN BEST POSTS\n${best.map((m, i) => `${i + 1}. [${m.like_count || 0} likes, ${m.comments_count || 0} comments] ${String(m.caption || '').slice(0, 280)}`).join('\n') || '-'}`,
    `TRENDING REFERENCE POSTS (same niche)\n${pick.map((m, i) => `${i + 1}. @${m.account} [${m.like_count || 0} likes, ${m.comments_count || 0} comments, ${m.lift}x the account average, ${kindOf(m)}] ${String(m.caption || '').slice(0, 280)}`).join('\n') || '- none: rely on the own posts and the niche'}`,
    avoid.length && `ALREADY CREATED RECENTLY (do not repeat these topics):\n${avoid.join('\n')}`,
  ].filter(Boolean).join('\n\n');
  const out = await askJSON(IDEAS_SYSTEM, text, [...pick.slice(0, 4).map(thumbOfMedia), ...a.refImages.slice(0, 2)]);
  const ideas = (Array.isArray(out.ideas) ? out.ideas : []).slice(0, count);
  if (!ideas.length) throw bad('The agent could not create ideas this time. Try again.', 502);
  const now = Date.now();
  return ideas.map((x, i) => store.put('agentPosts', {
    id: store.newId(), userId: user.id, memberId: member.id, status: 'idea', format, lang, source,
    title: String(x.title || '').slice(0, 120), why: String(x.why || '').slice(0, 400), headline: String(x.headline || '').slice(0, 120), subline: String(x.subline || '').slice(0, 140),
    caption: String(x.caption || '').slice(0, 2000), hashtags: (Array.isArray(x.hashtags) ? x.hashtags : []).map((h) => String(h).replace(/^#/, '').replace(/\s+/g, '')).filter(Boolean).slice(0, 15),
    visual: String(x.visual || '').slice(0, 1200), createdAt: new Date(now + i).toISOString(),
  }));
}
const recentTitles = (igId) => agentPosts(igId).slice(0, 15).map((p) => `- ${p.title || p.headline}`);

app.post('/api/agent/ideas', requireUser, wrap(async (req, res) => {
  const b = req.body || {};
  const posts = await createIdeas(req.user, req.member, { topic: b.topic, format: b.format, count: b.count, lang: b.lang, referenceIds: Array.isArray(b.referenceIds) ? b.referenceIds : [], avoid: recentTitles(req.user.id) });
  res.json({ posts: posts.map(pubAgentPost) });
}));

app.put('/api/agent/posts/:id', requireUser, (req, res) => {
  const p = store.get('agentPosts', req.params.id);
  if (!p || p.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  const b = req.body || {}, patch = { id: p.id };
  for (const [k, n] of [['headline', 120], ['subline', 140], ['caption', 2000], ['visual', 1200]]) if (typeof b[k] === 'string') patch[k] = b[k].slice(0, n);
  if (Array.isArray(b.hashtags)) patch.hashtags = b.hashtags.map((h) => String(h).replace(/^#/, '').replace(/\s+/g, '')).filter(Boolean).slice(0, 15);
  res.json(pubAgentPost(store.put('agentPosts', patch)));
});
app.delete('/api/agent/posts/:id', requireUser, (req, res) => {
  const p = store.get('agentPosts', req.params.id);
  if (!p || p.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  store.remove('agentPosts', p.id);
  res.json({ ok: true });
});

// The art (gpt-image, ~20-60 s): runs in the background; the page polls GET /api/agent.
const agentRunning = new Set();
function artQuota(member) {
  const m = store.get('members', member.id) || member, key = monthKey();
  const used = m.agentUsage?.[key] || 0, max = effPlan(m).limits.agentImagesPerMonth;
  if (max != null && used >= max) throw planError(`You used the ${max} AI arts of your plan this month. Upgrade to create more.`, effPlan(m).id === 'start' ? 'growth' : 'pro');
  return { m, key, used };
}
async function startArt(user, member, p) {
  if (!agentConfigured()) throw bad('The content agent is not configured yet (OPENAI_API_KEY).', 503);
  if (agentRunning.has(p.id)) return p;
  const { m, key, used } = artQuota(member);
  store.put('members', { id: m.id, agentUsage: { ...(m.agentUsage || {}), [key]: used + 1 } });
  const a = agentOf(user.id), brand = brandOf(a);
  // style references: logo, the images the client chose, then the brand's best posts (max 4)
  const refs = [brand.logo, ...a.refImages.slice(0, 2)];
  if (a.brand?.styleRefs?.length && refs.filter(Boolean).length < 4) {
    const media = await Promise.all(a.brand.styleRefs.slice(0, 3).map((id) => callAs(user, 'GET', `/${id}`, { fields: 'media_type,media_url,thumbnail_url' }, PB).catch(() => null)));
    refs.push(...media.filter(Boolean).map(thumbOfMedia));
  }
  const prompt = imagePrompt(brand, p, p.format, brand.baseLook);
  agentRunning.add(p.id);
  const cur = store.put('agentPosts', { id: p.id, status: 'generating', error: null, genAt: new Date().toISOString() });
  (async () => {
    try {
      const buf = await makeImage(prompt, { refs: refs.filter(Boolean).slice(0, 4), size: p.format === 'story' ? '1024x1536' : '1024x1024', art: { brand, idea: p, format: p.format, rules: brand.baseLook, username: user.username } });
      const name = crypto.randomBytes(16).toString('hex') + '.jpg';
      fs.writeFileSync(path.join(UPLOAD_DIR, name), buf, { mode: 0o600 });
      store.put('agentPosts', { id: p.id, status: 'ready', imageUrl: `${cfg.baseUrl}/media/${name}`, imageAt: new Date().toISOString() });
    } catch (e) {
      const mm = store.get('members', m.id);
      if (mm) store.put('members', { id: m.id, agentUsage: { ...(mm.agentUsage || {}), [key]: Math.max(0, (mm.agentUsage?.[key] || 1) - 1) } }); // failed art does not count
      store.put('agentPosts', { id: p.id, status: p.imageUrl ? 'ready' : 'idea', error: e.message || 'Could not create the art.' });
    } finally { agentRunning.delete(p.id); }
  })();
  return cur;
}
app.post('/api/agent/posts/:id/image', requireUser, wrap(async (req, res) => {
  const p = store.get('agentPosts', req.params.id);
  if (!p || p.userId !== req.user.id) throw bad('Not found', 404);
  res.json(pubAgentPost(await startArt(req.user, req.member, p)));
}));

// Chat with Slace: answers and, when asked, creates posts (and their arts)
app.post('/api/agent/chat', requireUser, wrap(async (req, res) => {
  if (!agentConfigured()) throw bad('The content agent is not configured yet (OPENAI_API_KEY).', 503);
  const text = String(req.body?.text || '').trim().slice(0, 1500);
  if (!text) throw bad('Write a message.');
  const lang = AGENT_LANGS[req.body?.lang] ? req.body.lang : 'pt';
  let chatId = String(req.body?.chatId || '') || null;
  if (!agentOf(req.user.id).brand) chatId = (await analyzeOnce(req.user, lang, { chatId })).chatId || chatId; // Slace studies the Instagram on its own
  const a = agentOf(req.user.id);
  const conv = (chatId && a.chats.find((c) => c.id === chatId)) || null;
  if (!conv) chatId = null;
  const history = (conv?.messages || []).slice(-12).map((m) => `${m.role === 'user' ? 'USER' : 'SLACE'}: ${m.text}`).join('\n');
  const ctx = [
    `Language: ${AGENT_LANGS[lang]}. Instagram account: @${req.user.username || ''}.`,
    brandText(a),
    `Reference accounts: ${a.references.map((r) => '@' + r).join(', ') || 'none'}. Daily automation: ${a.auto.on ? `on, ${a.auto.freq} at ${a.auto.hour}h` : 'off'}.`,
    `Posts already created:\n${recentTitles(req.user.id).join('\n') || '- none'}`,
    history && `CONVERSATION SO FAR\n${history}`,
    `USER: ${text}`,
  ].filter(Boolean).join('\n\n');
  const out = await askJSON(CHAT_SYSTEM, ctx);
  let reply = String(out.reply || '').slice(0, 3000) || '…';
  const act = out.action && typeof out.action === 'object' ? out.action : null;
  let created = [];
  if (act?.type === 'create_posts' && a.brand) {
    created = await createIdeas(req.user, req.member, { topic: act.topic || text, format: act.format, count: act.count || 1, lang, source: 'chat', avoid: recentTitles(req.user.id) });
    if (act.art !== false) {
      for (let i = 0; i < created.length; i++) {
        try { created[i] = await startArt(req.user, req.member, created[i]); } catch (e) { if (e.code === 'PLAN_LIMIT') { reply += `\n\n${e.message}`; break; } throw e; }
      }
    }
  }
  const now = new Date().toISOString();
  const KINDS = ['send', 'tab', 'upload_logo'], TABS = ['auto', 'arts', 'refs'];
  const buttons = (Array.isArray(out.buttons) ? out.buttons : []).filter((x) => x && KINDS.includes(x.kind) && x.label && (x.kind !== 'tab' || TABS.includes(x.value)))
    .slice(0, 3).map((x) => ({ label: String(x.label).slice(0, 40), kind: x.kind, value: x.kind === 'upload_logo' ? undefined : String(x.value || x.label).slice(0, 300) }));
  const title = String(out.title || '').slice(0, 80);
  const msgs = [{ role: 'user', text, at: now }, { role: 'lia', title, text: reply, at: now, postIds: created.map((p) => p.id), buttons }];
  chatId = pushChat(req.user.id, chatId, msgs);
  res.json({ chatId, messages: msgs, posts: created.map((p) => pubAgentPost(store.get('agentPosts', p.id))) });
}));
app.get('/api/agent/chats/:id', requireUser, (req, res) => {
  const c = agentOf(req.user.id).chats.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: { message: 'Conversation not found.' } });
  res.json({ id: c.id, title: c.title, messages: c.messages });
});
app.delete('/api/agent/chats/:id', requireUser, (req, res) => {
  const a = agentOf(req.user.id);
  store.put('agent', { ...a, chats: a.chats.filter((x) => x.id !== req.params.id) });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- Organic growth: weekly schedule, idea bank and video scripts (founder-led)
const ORG_FORMATS = ['reel', 'carousel', 'post', 'story', 'live'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const orgFormat = (v) => (ORG_FORMATS.includes(String(v).toLowerCase()) ? String(v).toLowerCase() : 'reel');
const organicOf = (igId) => { const o = store.get('organic', igId) || {}; return { settings: { face: '', goal: '', audience: '', ...(o.settings || {}) }, plan: o.plan || null, ideas: o.ideas || [], scripts: o.scripts || [] }; };
const putOrganic = (igId, patch) => store.put('organic', { id: igId, ...patch });
const orgLang = (v, a) => (AGENT_LANGS[v] ? v : a?.brand?.lang || 'pt');

// everything Slace needs to know about the account: numbers, what works, the niche
async function organicContext(req, lang) {
  const user = req.user;
  if (!agentOf(user.id).brand) await analyzeOnce(user, lang);
  const a = agentOf(user.id), o = organicOf(user.id);
  if (!a.brand.niche && !a.brand.summary && !kbOf(a).texts.about) throw bad('We do not know the niche of this account yet. Analyze the brand again.');
  if (!a.references.length) await discoverOnce(user).catch(() => {});
  const until = Math.floor(Date.now() / 1000), since = until - 28 * 86400;
  const [own, prof, tot, refs] = await Promise.all([
    callAs(user, 'GET', `/${user.id}/media`, { fields: MEDIA_FIELDS, limit: 40 }, PB).catch(() => ({ data: [] })),
    callAs(user, 'GET', `/${user.id}`, { fields: 'followers_count,media_count' }, PB).catch(() => ({})),
    metrics(req, `${ig(req)}/insights`, DASH_TOTALS, { period: 'day', metric_type: 'total_value', since, until }).catch(() => ({ data: [] })),
    agentOf(user.id).references.length ? referencePosts(user).catch(() => ({ posts: [] })) : { posts: [] },
  ]);
  const posts = own.data || [];
  const avg = (l) => (l.length ? Math.round(l.reduce((s, x) => s + x, 0) / l.length) : 0);
  const group = (fn) => { const g = {}; posts.forEach((m) => { (g[fn(m)] ||= []).push(engagement(m)); }); return Object.entries(g).map(([k, v]) => `${k}: ${v.length} posts, avg engagement ${avg(v)}`).join('; '); };
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const recent = posts.filter((m) => Date.now() - new Date(m.timestamp).getTime() < 28 * 86400e3).length;
  const totals = (tot.data || []).map((m) => `${m.name}=${m.total_value?.value ?? (m.values || []).reduce((s, v) => s + (Number(v.value) || 0), 0)}`).join(', ');
  const best = [...posts].sort((x, y) => engagement(y) - engagement(x)).slice(0, 6);
  const trend = (refs.posts || []).slice(0, 10);
  const s = o.settings;
  const text = [
    `Language: ${AGENT_LANGS[lang]}. Instagram account: @${user.username || ''}. Followers: ${prof.followers_count ?? '?'}. Total posts: ${prof.media_count ?? posts.length}.`,
    `LAST 28 DAYS: ${totals || 'insights not available'}. Posts published in the period: ${recent}.`,
    posts.length && `PERFORMANCE BY FORMAT: ${group(kindOf)}\nPERFORMANCE BY WEEKDAY: ${group((m) => WD[new Date(m.timestamp).getDay()])}\nPERFORMANCE BY HOUR (Brasília): ${group((m) => `${String((new Date(m.timestamp).getUTCHours() + 21) % 24).padStart(2, '0')}h`)}`,
    `FACE OF THE BRAND: ${s.face || 'the founder of the business'}.`,
    `BUSINESS GOAL: ${s.goal || 'grow the account organically and sell more'}.${s.audience ? `\nTARGET AUDIENCE: ${s.audience}` : ''}`,
    brandText(a),
    `OWN BEST POSTS\n${best.map((m, i) => `${i + 1}. [${kindOf(m)}, ${m.like_count || 0} likes, ${m.comments_count || 0} comments] ${String(m.caption || '').slice(0, 240)}`).join('\n') || '-'}`,
    `TRENDING POSTS OF COMPETITORS AND REFERENCES\n${trend.map((m, i) => `${i + 1}. @${m.account} [${kindOf(m)}, ${m.like_count || 0} likes, ${m.comments_count || 0} comments, ${m.lift}x the account average] ${String(m.caption || '').slice(0, 240)}`).join('\n') || '-'}`,
  ].filter(Boolean).join('\n\n');
  return { text, images: trend.slice(0, 3).map(thumbOfMedia).filter(Boolean), a, o };
}
const orgIdea = (x) => ({ id: store.newId(), title: clip(x.title, 120), format: orgFormat(x.format), pillar: clip(x.pillar, 60), hook: clip(x.hook, 300), why: clip(x.why, 300), createdAt: new Date().toISOString() });
// the format the person asks for in the text wins over the selector ("faz um carrossel sobre...")
const askedFormat = (t) => (/\b(carross?[eé]is|carross?el|carousel|carrusel)\b/i.test(t) ? 'carousel' : /\b(story|stories|storys)\b/i.test(t) ? 'story' : /\b(reels?|v[ií]deo)\b/i.test(t) ? 'reel' : /\bpost ([uú]nico|est[aá]tico)|\bsingle post\b/i.test(t) ? 'post' : null);
// slides, stories and arts never carry video times ("0-3s"), whatever the AI answered
const SCENE_LABEL = { carousel: (i) => `Slide ${i + 1}`, story: (i) => `Story ${i + 1}`, post: () => 'Art' };
function asFormat(sc, format) {
  sc.format = format;
  if (format === 'post') sc.scenes = sc.scenes.slice(0, 1);
  if (format === 'carousel') sc.scenes = sc.scenes.slice(0, 10);
  if (SCENE_LABEL[format]) sc.scenes = sc.scenes.map((c, i) => ({ ...c, time: SCENE_LABEL[format](i) }));
  if (format === 'carousel') sc.duration = `${sc.scenes.length} slides`;
  if (format === 'story') sc.duration = `${sc.scenes.length} stories`;
  if (format === 'post') sc.duration = '';
  if (format === 'reel') { // a reel has seconds, never slides
    sc.scenes = sc.scenes.map((c) => ({ ...c, time: /slide|story|stories|\bart\b/i.test(c.time) ? '' : c.time }));
    if (/slide|stor/i.test(sc.duration)) sc.duration = '';
  }
  return sc;
}
const orgScript = (x, from) => ({
  id: store.newId(), title: clip(x.title, 120), format: orgFormat(x.format), duration: clip(x.duration, 30), hook: clip(x.hook, 400),
  scenes: (Array.isArray(x.scenes) ? x.scenes : []).slice(0, 12).map((c) => ({ time: clip(c.time, 20), say: clip(c.say, 800), screen: clip(c.screen, 200), shot: clip(c.shot, 300) })),
  cta: clip(x.cta, 300), caption: clip(x.caption, 2200), hashtags: (Array.isArray(x.hashtags) ? x.hashtags : []).map((h) => String(h).replace(/^#/, '').replace(/\s+/g, '')).filter(Boolean).slice(0, 15),
  tips: (Array.isArray(x.tips) ? x.tips : []).slice(0, 4).map((t) => clip(t, 200)), from, createdAt: new Date().toISOString(),
});
const SCRIPT_KEYS = ['title', 'format', 'duration', 'hook', 'scenes', 'cta', 'caption', 'hashtags', 'tips'];
const snapOf = (sc) => Object.fromEntries(SCRIPT_KEYS.map((k) => [k, sc[k]]));
const chatMsg = (role, text, script) => ({ id: store.newId(), role, text: clip(text, 4000), ...(script ? { script: snapOf(script) } : {}), at: new Date().toISOString() });
const needAI = () => { if (!agentConfigured()) throw bad('The content agent is not configured yet.', 503); };

// latest video of each script (status shown next to the script)
const videoStatusOf = (igId) => {
  const out = {};
  videosOf(igId).forEach((v) => { if (v.scriptId && !out[v.scriptId]) out[v.scriptId] = { id: v.id, status: v.status, step: v.step || null }; });
  return out;
};
// the week can be planned 3 times, counted from Monday to Sunday (Brasília); only plans that came out right count
const PLANS_PER_WEEK = 3;
const planRunning = new Set();
const mondayOf = (day) => { const d = new Date(day + 'T00:00:00Z'); return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400e3).toISOString().slice(0, 10); };
function planLimit(igId) {
  const week = mondayOf(brNow().day), o = store.get('organic', igId) || {};
  const brDay = (iso) => new Date(Date.parse(iso) - 3 * 36e5).toISOString().slice(0, 10);
  const used = o.planRuns ? (o.planRuns.week === week ? o.planRuns.count : 0) : (o.plan?.createdAt && mondayOf(brDay(o.plan.createdAt)) === week ? 1 : 0); // plans made before this limit existed
  return { week, max: PLANS_PER_WEEK, used, left: Math.max(PLANS_PER_WEEK - used, 0) };
}
app.get('/api/organic', requireUser, (req, res) => {
  const o = organicOf(req.user.id);
  res.json({ configured: agentConfigured(), ...o, planLimit: planLimit(req.user.id), ideasToday: ideasToday(req.user.id), references: agentOf(req.user.id).references, videoStatus: videoStatusOf(req.user.id) });
});
app.put('/api/organic/settings', requireUser, (req, res) => {
  const b = req.body || {};
  const settings = { face: clip(b.face, 200), goal: clip(b.goal, 300), audience: clip(b.audience, 300) };
  putOrganic(req.user.id, { settings });
  res.json({ settings });
});
// polls of a story: question, answers and what to reply to who chose each answer
const POLLS_PER_STORY = 5;
const orgPolls = (list) => (Array.isArray(list) ? list : []).map((p) => {
  const pairs = (Array.isArray(p?.options) ? p.options : []).slice(0, 4).map((o, i) => ({ text: clip(o, 40), reply: clip(p.replies?.[i], 400) })).filter((o) => o.text);
  return { question: clip(p?.question, 120), options: pairs };
}).filter((p) => p.question && p.options.length >= 2).slice(0, POLLS_PER_STORY);
// a new week, starting on the next Monday (or this Monday when it is Monday)
app.post('/api/organic/plan', requireUser, wrap(async (req, res) => {
  needAI();
  const igId = req.user.id;
  if (planRunning.has(igId)) throw bad('We are already planning this week. Wait a moment.', 409);
  if (!planLimit(igId).left) throw bad('You already planned 3 times this week. You can plan again on Monday.', 429);
  planRunning.add(igId);
  try { await planWeek(req, res); } finally { planRunning.delete(igId); }
}));
async function planWeek(req, res) {
  const lang = orgLang(req.body?.lang, agentOf(req.user.id));
  const ctx = await organicContext(req, lang);
  const focus = clip(req.body?.focus, 400);
  const out = await askJSON(ORG_PLAN_SYSTEM, ctx.text + (focus ? `\n\nFOCUS OF THIS WEEK (asked by the user): ${focus}` : '') + `\n\nIdeas already used (do not repeat): ${ctx.o.plan?.items?.map((x) => x.title).join('; ') || 'none'}`, ctx.images);
  const today = new Date(brNow().day + 'T00:00:00Z'), wd = (today.getUTCDay() + 6) % 7; // 0 = Monday
  const monday = new Date(today.getTime() + (wd === 0 ? 0 : 7 - wd) * 86400e3);
  const items = (Array.isArray(out.items) ? out.items : []).slice(0, 14).map((x) => {
    const day = Math.min(Math.max(parseInt(x.day, 10) || 1, 1), 7);
    return { id: store.newId(), day, date: new Date(monday.getTime() + (day - 1) * 86400e3).toISOString().slice(0, 10), time: /^\d{1,2}:\d{2}$/.test(String(x.time)) ? String(x.time).padStart(5, '0') : '19:00',
      format: orgFormat(x.format), pillar: clip(x.pillar, 60), title: clip(x.title, 120), hook: clip(x.hook, 300), goal: clip(x.goal, 120), done: false,
      ...(orgFormat(x.format) === 'story' ? { polls: orgPolls(x.polls) } : {}) };
  }).sort((x, y) => x.day - y.day || x.time.localeCompare(y.time));
  if (!items.length) throw bad('We could not plan the week this time. Try again.', 502);
  const plan = { weekStart: monday.toISOString().slice(0, 10), summary: clip(out.summary, 600), insights: (Array.isArray(out.insights) ? out.insights : []).slice(0, 5).map((t) => clip(t, 240)), items, lang, createdAt: new Date().toISOString() };
  const l = planLimit(req.user.id);
  putOrganic(req.user.id, { plan, planRuns: { week: l.week, count: l.used + 1 } });
  res.json({ plan, planLimit: planLimit(req.user.id) });
}
app.put('/api/organic/plan/items/:id', requireUser, (req, res) => {
  const o = organicOf(req.user.id);
  if (!o.plan) return res.status(404).json({ error: { message: 'Not found' } });
  const items = o.plan.items.map((x) => (x.id === req.params.id ? { ...x, done: !!req.body?.done } : x));
  putOrganic(req.user.id, { plan: { ...o.plan, items } });
  res.json({ ok: true });
});
app.post('/api/organic/plan/items/:id/polls', requireUser, wrap(async (req, res) => {
  const find = () => organicOf(req.user.id).plan?.items.find((x) => x.id === req.params.id);
  const item = find();
  if (!item) return res.status(404).json({ error: { message: 'Not found' } });
  if (item.format !== 'story') throw bad('Polls are only for stories.');
  needAI();
  const ctx = await organicContext(req, orgLang(req.body?.lang, agentOf(req.user.id)));
  let polls = [];
  for (let i = 0; i < 2 && polls.length < POLLS_PER_STORY; i++) { // the second round only asks for what is missing
    const out = await askJSON(ORG_POLLS_SYSTEM, `${ctx.text}\n\nSTORY: ${item.title}\nOpening: ${item.hook || '-'}\nGoal: ${item.goal || '-'}\n\nCreate ${POLLS_PER_STORY} polls. Questions already created (do not repeat): ${[...(item.polls || []), ...polls].map((p) => p.question).join('; ') || 'none'}`);
    const seen = new Set(polls.map((p) => p.question.toLowerCase()));
    polls = [...polls, ...orgPolls(out.polls).filter((p) => !seen.has(p.question.toLowerCase()))].slice(0, POLLS_PER_STORY);
  }
  if (polls.length < POLLS_PER_STORY) throw bad('We could not create the polls this time. Try again.', 502);
  if (!find()) throw bad('This week was replaced. Open the schedule again.', 409); // planned again meanwhile
  const o = organicOf(req.user.id);
  putOrganic(req.user.id, { plan: { ...o.plan, items: o.plan.items.map((x) => (x.id === item.id ? { ...x, polls } : x)) } });
  res.json({ polls });
}));
// Ideas of the day: 8 per account, always 2 of each format. Made in the morning by the scheduler, or when the page is opened first.
const DAILY_IDEAS = ['reel', 'carousel', 'story', 'post'], IDEAS_PER_FORMAT = 2, IDEAS_TRIES = 3, IDEAS_HOUR = 6;
const ideasRunning = new Set();
function ideasToday(igId) {
  const day = brNow().day, o = store.get('organic', igId) || {}, run = o.ideasRun?.day === day && (o.ideasRun.done || o.ideasRun.engine === agentEngine()) ? o.ideasRun : { day, tries: 0, done: false, at: null };
  const status = ideasRunning.has(igId) ? 'running' : run.done ? 'done' : !agentConfigured() ? 'off' : !agentOnline() ? 'offline' : run.tries ? 'failed' : 'pending';
  // after a failure: wait 30 min before trying again, up to 3 times a day
  const canRun = !['running', 'done', 'off', 'offline'].includes(status) && run.tries < IDEAS_TRIES && (!run.at || Date.now() - Date.parse(run.at) > 30 * 60e3);
  return { day, status, canRun, tries: run.tries };
}
async function makeDailyIdeas(igId) {
  const t = ideasToday(igId), user = store.getUser(igId);
  if (!t.canRun || !user || user.tokenInvalid || !store.userToken(igId)) return;
  ideasRunning.add(igId);
  putOrganic(igId, { ideasRun: { day: t.day, engine: agentEngine(), tries: t.tries + 1, done: false, at: new Date().toISOString() } });
  try {
    const lang = orgLang(null, agentOf(igId));
    const ctx = await organicContext({ user, token: store.userToken(igId) }, lang);
    const picked = Object.fromEntries(DAILY_IDEAS.map((f) => [f, []]));
    const missing = () => DAILY_IDEAS.map((f) => [f, IDEAS_PER_FORMAT - picked[f].length]).filter(([, n]) => n > 0);
    for (let i = 0; i < 2 && missing().length; i++) { // the second round only asks for what is missing
      const used = [...Object.values(picked).flat(), ...organicOf(igId).ideas.slice(0, 60)].map((x) => x.title).join('; ');
      const out = await askJSON(ORG_IDEAS_SYSTEM, `${ctx.text}\n\nCREATE EXACTLY: ${missing().map(([f, n]) => `${n} with format "${f}"`).join(', ')}.\n\nIdeas already in the bank (do not repeat): ${used || 'none'}`, ctx.images);
      for (const x of Array.isArray(out.ideas) ? out.ideas : []) {
        const f = String(x?.format || '').toLowerCase();
        if (picked[f] && picked[f].length < IDEAS_PER_FORMAT && clip(x.title, 120)) picked[f].push({ ...orgIdea(x), day: t.day });
      }
    }
    if (missing().length) throw new Error('incomplete set of ideas');
    if (!store.getUser(igId)) return; // disconnected meanwhile
    putOrganic(igId, { ideas: [...Object.values(picked).flat(), ...organicOf(igId).ideas].slice(0, 80), ideasRun: { day: t.day, engine: agentEngine(), tries: t.tries + 1, done: true, at: new Date().toISOString() } });
  } catch (e) { console.error('[ideas]', igId, e.message); }
  finally { ideasRunning.delete(igId); }
}
app.post('/api/organic/ideas/today', requireUser, (req, res) => {
  makeDailyIdeas(req.user.id); // runs in the background; the page polls GET /api/organic
  res.json({ ideasToday: ideasToday(req.user.id) });
});
// Every morning, for the accounts of members who used the panel in the last 7 days (AI has a cost)
let ideasBusy = false;
setInterval(async () => {
  if (ideasBusy || !agentOnline() || brNow().hour < IDEAS_HOUR) return;
  ideasBusy = true;
  try {
    const recent = new Set(Object.values(store.allSessions()).filter((x) => x.memberId && Date.now() - (x.renewedAt || x.createdAt || 0) < 7 * 864e5).map((x) => x.memberId));
    const ids = new Set(store.list('members').filter((m) => recent.has(m.id)).flatMap((m) => m.igAccounts || []));
    for (const id of ids) await makeDailyIdeas(id);
  } finally { ideasBusy = false; }
}, 5 * 60e3).unref();
app.delete('/api/organic/ideas/:id', requireUser, (req, res) => {
  putOrganic(req.user.id, { ideas: organicOf(req.user.id).ideas.filter((x) => x.id !== req.params.id) });
  res.json({ ok: true });
});
// a script from an idea of the bank, an item of the schedule or a free theme
app.post('/api/organic/scripts', requireUser, wrap(async (req, res) => {
  needAI();
  const b = req.body || {}, lang = orgLang(b.lang, agentOf(req.user.id));
  const o = organicOf(req.user.id);
  const src = (b.ideaId && o.ideas.find((x) => x.id === b.ideaId)) || (b.itemId && o.plan?.items.find((x) => x.id === b.itemId)) || null;
  const topic = src ? `${src.title}\nFormat: ${src.format}. Pillar: ${src.pillar}. Hook idea: ${src.hook}` : clip(b.topic, 600);
  if (!topic) throw bad('Write the theme of the script.');
  const ctx = await organicContext(req, lang);
  const format = src ? (src.format === 'live' ? 'reel' : orgFormat(src.format)) : askedFormat(topic) || orgFormat(b.format);
  const out = await askJSON(orgScriptSystem(format), `${ctx.text}\n\nWRITE THE CONTENT FOR: ${topic}\n\nAlso add to the JSON "reply": one short friendly sentence in ${AGENT_LANGS[lang] || lang}, in the first person plural, as the Slace platform (no personal name), presenting the content.`);
  const script = asFormat(orgScript(out, src ? { kind: b.ideaId ? 'idea' : 'plan', id: src.id } : null), format);
  if (!script.scenes.length) throw bad('We could not write the script this time. Try again.', 502);
  script.messages = [chatMsg('user', src ? src.title : clip(b.topic, 600)), chatMsg('lia', clip(out.reply, 400) || '', script)];
  const fresh = organicOf(req.user.id);
  const patch = { scripts: [script, ...fresh.scripts].slice(0, 50) };
  if (b.itemId && fresh.plan) patch.plan = { ...fresh.plan, items: fresh.plan.items.map((x) => (x.id === b.itemId ? { ...x, scriptId: script.id } : x)) };
  if (b.ideaId) patch.ideas = fresh.ideas.map((x) => (x.id === b.ideaId ? { ...x, scriptId: script.id } : x));
  putOrganic(req.user.id, patch);
  res.json({ script });
}));
// chat with Slace about one script: it changes it or answers
app.post('/api/organic/scripts/:id/chat', requireUser, wrap(async (req, res) => {
  needAI();
  const b = req.body || {}, text = clip(b.text, 1500);
  if (!text) throw bad('Write a message.');
  const lang = orgLang(b.lang, agentOf(req.user.id));
  const cur = organicOf(req.user.id).scripts.find((x) => x.id === req.params.id);
  if (!cur) throw bad('Script not found.', 404);
  const history = (cur.messages || []).slice(-8).map((m) => `${m.role === 'user' ? 'PERSON' : 'SLACE'}: ${m.text || (m.script ? '(showed the script)' : '')}`).join('\n');
  const ctx = await organicContext(req, lang);
  const out = await askJSON(orgScriptChatSystem(cur.format), `${ctx.text}\n\nCURRENT CONTENT:\n${JSON.stringify(snapOf(cur))}\n\nCONVERSATION SO FAR:\n${history || '-'}\n\nMESSAGE: ${text}\n\nWrite in ${AGENT_LANGS[lang] || lang}.`);
  const next = out.script && Array.isArray(out.script.scenes) && out.script.scenes.length ? orgScript({ ...out.script, format: out.script.format || cur.format }, cur.from) : null;
  if (next) asFormat(next, next.format);
  const fresh = organicOf(req.user.id);
  const base = fresh.scripts.find((x) => x.id === cur.id);
  if (!base) throw bad('Script not found.', 404);
  const updated = { ...base, ...(next ? { ...snapOf(next), updatedAt: new Date().toISOString() } : {}) };
  const first = base.messages?.length ? base.messages : [{ ...chatMsg('user', base.title), at: base.createdAt }, { ...chatMsg('lia', '', base), at: base.createdAt }];
  const msgs = [...first, chatMsg('user', text), chatMsg('lia', clip(out.reply, 1500) || (next ? '' : '…'), next ? updated : null)].slice(-60);
  updated.messages = msgs;
  putOrganic(req.user.id, { scripts: fresh.scripts.map((x) => (x.id === cur.id ? updated : x)) });
  res.json({ script: updated });
}));
app.delete('/api/organic/scripts/:id', requireUser, (req, res) => {
  putOrganic(req.user.id, { scripts: organicOf(req.user.id).scripts.filter((x) => x.id !== req.params.id) });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- Videos by Slace: edit recorded clips or build an animated brand video (one at a time, in the background)
const VIDEO_EXT = /\.(mp4|mov)$/, SOUND_EXT = /\.(mp3|m4a|wav|aac|mp4|mov)$/;
const pubVideo = (v) => v && ({ id: v.id, scriptId: v.scriptId || null, mode: v.mode, kind: v.kind || null, images: v.images || null, tts: v.tts || null, hasVoice: !!(v.voice || v.tts), status: v.status, step: v.step || null, error: v.error || null, videoUrl: v.videoUrl || null, thumbUrl: v.thumbUrl || null, duration: v.duration || null, caption: v.caption || '', hashtags: v.hashtags || [], createdAt: v.createdAt, doneAt: v.doneAt || null });
const videosOf = (igId) => store.list('videos', igId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
async function fetchTo(url, file) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20e3) });
  if (!r.ok) throw new Error(`download ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 20 * 1048576) throw new Error('file too large');
  fs.writeFileSync(file, buf);
  return file;
}
// own uploads are on disk; anything else (Instagram CDN) is downloaded to the temp folder
async function localCopy(url, tmp, name) {
  if (!url) return null;
  const p = mediaPath(url);
  if (p && fs.existsSync(p)) return p;
  try { return await fetchTo(url, path.join(tmp, name)); } catch { return null; }
}
async function editPlan({ words, duration, lang, brand, script, username, images = [] }) {
  const said = script ? [script.hook, ...script.scenes.map((c) => c.say), script.cta].filter(Boolean).join(' ') : '';
  const fallback = { keep: [], script: said, hook: headline(script?.hook || '', 8, 52), cta: headline(script?.cta || '', 10, 60), caption: script?.caption || '', hashtags: script?.hashtags || [] };
  if (!words.length || !agentConfigured()) return fallback;
  const tx = words.map((w, i) => { const gap = i ? w.s - words[i - 1].e : 0; return `${gap > 0.5 ? `[pause ${gap.toFixed(1)}s] ` : ''}${i}:${w.w}`; }).join(' ');
  const text = [
    `Language: ${AGENT_LANGS[lang] || lang}. Instagram account: @${username}.`,
    brand && `BRAND: niche ${brand.niche || '-'}; tone ${brand.tone || '-'}; typography ${brand.typography || '-'}.`,
    brand?.base,
    brand?.style && `STYLE USED BEFORE IN THIS ACCOUNT (keep it unless the posts show something else): ${JSON.stringify(brand.style)}`,
    script && `SCRIPT THE PERSON FOLLOWED\nHook: ${script.hook}\n${script.scenes.map((c) => `- ${c.say}`).join('\n')}\nCTA: ${script.cta}`,
    `TRANSCRIPT (${duration.toFixed(1)} s, ${words.length} words)\n${tx}`,
  ].filter(Boolean).join('\n\n');
  try {
    const out = await askJSON(VIDEO_EDIT_SYSTEM, text, images);
    const keep = (Array.isArray(out.keep) ? out.keep : []).map((r) => [parseInt(r?.[0], 10), parseInt(r?.[1], 10)]).filter(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && b >= a);
    return { ...fallback, ...out, script: said, keep, hook: clip(out.hook, 60) || fallback.hook, cta: clip(out.cta, 60) || fallback.cta, caption: clip(out.caption, 2200) || fallback.caption, hashtags: Array.isArray(out.hashtags) ? out.hashtags : fallback.hashtags };
  } catch { return fallback; }
}
// which colour of the brand is in each variable of the kit
const varsNote = (brand) => { const c = colorsOf(brand); return `COLOUR VARIABLES IN THIS ACCOUNT: --bg ${c.bg}, --ink ${c.ink}, --card ${c.card}, --accent ${c.accent}, --accent2 ${c.accent2}, --on-accent ${c.onAccent}.`; };
// answers with several items: each one goes to its own number ("n"); without numbers the order counts only when none is missing
const byNumber = (list, nums) => { list = Array.isArray(list) ? list : []; const has = list.some((x) => Number.isFinite(Number(x?.n)) && x.n !== null); return nums.map((n, i) => (has ? list.find((x) => Number(x?.n) === n) : list.length === nums.length ? list[i] : null) || null); };
const NUMBERED = 'Every item of "scenes" also has "n": the number of its scene (#).';
// logo + best posts of the account: the AI looks at them, and photo N of the kit is the image N+2 it received
const photosNote = (n, brand) => photosOf(n) + (brand?.refsAt ? ` Images ${brand.refsAt} to ${brand.refsAt + brand.refImages.length - 1} = STYLE REFERENCES chosen by the owner: follow their look (composition, colours, mood), never copy their texts or logos and never use them as data-photo.` : '');
const photosOf = (n) => (n ? `Images attached: 1 = logo; ${Array.from({ length: n }, (_, i) => `${i + 2} = photo ${i} (data-photo="${i}")`).join(', ')}: real posts of the account.` : 'No posts available as photos: do not use data-photo.');
async function accountImages(user, brand, tmp) {
  const own = await callAs(user, 'GET', `/${user.id}/media`, { fields: MEDIA_FIELDS, limit: 30 }, PB).catch(() => ({ data: [] }));
  const list = (own.data || []).filter((m) => thumbOfMedia(m)).sort((x, y) => engagement(y) - engagement(x));
  // pictures first; covers of videos only when there are few pictures
  const pics = [...list.filter((m) => m.media_type !== 'VIDEO'), ...list.filter((m) => m.media_type === 'VIDEO')].slice(0, 5);
  const got = (await Promise.all(pics.map(async (m, i) => ({ url: thumbOfMedia(m), file: await localCopy(thumbOfMedia(m), tmp, `p${i}.jpg`) })))).filter((x) => x.file);
  // without a logo the numbers of the photos would shift: the first photo takes its place
  const images = got.length ? [brand.logo || got[0].url, ...got.map((x) => x.url)] : [brand.logo].filter(Boolean);
  if (brand.refImages?.length) brand.refsAt = images.length + 1; // the references of the brand database come last
  return { photos: got.map((x) => x.file), images: [...images, ...(brand.refImages || [])] };
}
// the look chosen for the account is kept, so every post and video speaks the same visual language
const keepStyle = (igId, style) => { const a = store.get('agent', igId); if (a?.brand && style) store.put('agent', { id: igId, brand: { ...a.brand, style } }); };

// the slides of a carousel (or the single art of a post / the screens of a story), designed from the posts of the account
async function carouselDesign({ script, kind, brand, lang, username, photos, images }) {
  if (!agentConfigured()) return { design: cleanCarousel({ style: brand.style }, script), fix: null };
  const sys = CAROUSEL_SYSTEM.replace('ICONS', ICON_HINTS).replace('BRANDS', BRAND_NAMES.join(', '));
  const head = [
    `Language: ${AGENT_LANGS[lang] || lang}. Instagram account: @${username}. ${photosNote(photos, brand)}`,
    kind === 'post' && 'THIS TIME: ONE single image (1 slide only), a complete post: headline, small supporting line and one strong visual. No call to swipe.',
    kind === 'story' && 'THIS TIME: STORIES, 1080x1920 px each, 2 to 5 screens. Text stays between y 250 and y 1600 (.k-stage goes from 640 to 1500, the signature is at the top). Leave an empty area of about 760x300 px where the person will place the sticker (poll, question, link) when the content asks for one: do not draw a fake sticker.',
    `BRAND: business ${brand.niche || '-'}; tone ${brand.tone || '-'}; typography ${brand.typography || '-'}; layout ${brand.layout || '-'}; imagery ${brand.imagery || '-'}; colours ${(brand.palette || []).map((c) => `${c.hex} ${c.use || ''}`).join(', ') || '-'}.\n${varsNote(brand)}`,
    brand.base,
    brand.style && `STYLE USED BEFORE IN THIS ACCOUNT (keep it unless the posts show something else): ${JSON.stringify(brand.style)}`,
  ].filter(Boolean).join('\n');
  const content = `CONTENT (${script.format === 'reel' ? 'a VIDEO SCRIPT: turn it into texts to read' : 'already written for images: use these texts'})\nTitle: ${script.title}\nHook: ${script.hook}\n${script.scenes.map((c, i) => `${i + 1}. ${script.format === 'reel' ? `SPOKEN: ${c.say}${c.screen ? ` | ON SCREEN: ${c.screen}` : ''}` : `HEADLINE: ${c.screen}${c.say ? ` | TEXT: ${c.say}` : ''}${c.shot ? ` | IMAGE IDEA: ${c.shot}` : ''}`}`).join('\n')}\nCall to action: ${script.cta}`;
  const opt = { timeout: 540e3, model: process.env.CLAUDE_ART_MODEL || 'sonnet' };
  let raw = null;
  try { raw = await askJSON(sys, `${head}\n\n${content}`, images, opt); } catch (e) { if (e.code === 'AGENT_OFFLINE') throw e; console.error('[carousel] design failed:', e.message); }
  const design = cleanCarousel(raw || { style: brand.style }, script, kind);
  if (kind === 'post') design.slides = design.slides.slice(0, 1);
  const fix = async (items) => {
    const r = await askJSON(sys, `${head}\n\nFIX ONLY THESE SLIDES of the carousel. A measure of the final image found problems. Redesign each one: aligned, balanced, nothing overlapping, nothing cut, boxes that grow with their text. Keep the texts and the look of the other slides. STYLE: ${JSON.stringify(design.style)}\nBASE CSS (kept, do not repeat it): ${design.base}\n\n${items.map((x) => `SLIDE ${x.k + 1}\nPROBLEMS: ${x.issues.join('; ')}\nHTML: ${String(x.html).slice(0, 6000)}\nCSS: ${String(x.css).replace(design.base || '\u0000', '').slice(0, 6000)}`).join('\n\n')}\n\nAnswer {"slides":[{"n":number of the slide, "html":"...", "css":"...", "onAccent":true|false}]} with exactly ${items.length} item(s): ${items.map((x) => x.k + 1).join(', ')}.`, images, opt);
    // every correction goes to its own slide, even when the answer comes in another order or with one missing
    return byNumber(r?.slides, items.map((it) => it.k + 1)).map((x) => (x?.html ? { html: String(x.html), css: String(x.css || ''), onAccent: x.onAccent === true } : null));
  };
  return { design, fix };
}
// The AI designs the animated scenes of a script (falls back to simple title scenes)
async function motionPlan({ script, brand, lang, username, photos, images = [] }) {
  const plain = () => cleanDesign({ style: brand.style }, script);
  if (!agentConfigured()) return plain();
  const text = [
    `Language: ${AGENT_LANGS[lang] || lang}. Instagram account: @${username}. ${photosNote(photos, brand)}`,
    brand.style && `STYLE USED BEFORE IN THIS ACCOUNT (keep it unless the posts show something else): ${JSON.stringify(brand.style)}`,
    `BRAND: niche ${brand.niche || '-'}; tone ${brand.tone || '-'}; typography ${brand.typography || '-'}; colours ${(brand.palette || []).map((c) => `${c.hex} ${c.use || ''}`).join(', ') || '-'}.`,
    brand.base,
    `SCRIPT\nTitle: ${script.title}\nHook: ${script.hook}\n${script.scenes.map((c, i) => `${i + 1}. SAY: ${c.say}${c.screen ? ` | ON SCREEN: ${c.screen}` : ''}`).join('\n')}\nCTA: ${script.cta}`,
  ].filter(Boolean).join('\n\n');
  const sys = VIDEO_MOTION_SYSTEM.replace('ICONS', ICON_NAMES.join(', '));
  try { return cleanDesign(await askJSON(sys, text, images), script); } catch (e) { console.error('[video] plan failed:', e.message); return plain(); }
}
// Slace draws and animates every scene (HTML + CSS) once the narration timing is known; 2 parts at the same time
const artOf = ({ design, brand, username, photos, images = [] }) => async (beats) => {
  const sys = VIDEO_ART_SYSTEM.replace('ICONS', ICON_HINTS).replace('BRANDS', BRAND_NAMES.join(', '));
  const head = `BRAND: niche ${brand.niche || '-'}; tone ${brand.tone || '-'}; Instagram @${username}. ${photosNote(photos, brand)}\n${varsNote(brand)}${brand.baseLook ? `\n${brand.baseLook}` : ''}\nSTYLE OF THE TITLES AND CARDS: ${JSON.stringify(design.style)}\nART DIRECTION OF THIS VIDEO: ${design.look || 'clean, modern, rhythmic explainer made for this subject'}`;
  // up to 4 parts drawn at the same time (each about 3 scenes)
  const n = Math.max(1, Math.min(4, Math.ceil(beats.length / 3))), size = Math.ceil(beats.length / n);
  const groups = Array.from({ length: n }, (_, i) => beats.slice(i * size, (i + 1) * size)).filter((g) => g.length);
  const parts = await Promise.all(groups.map((g, gi) => askJSON(sys, `${head}\n${NUMBERED}\n\nSCENES - ${gi === 0 ? `part 1 of ${groups.length} of the video (scene 1 is the hook: make it striking)` : `part ${gi + 1} of ${groups.length} of the video (other parts are drawn by other designers with the same art direction: surprise with your own compositions)`}:\n${g.map((b, i) => `#${i + 1} - duration ${b.dur}s\nSAY: ${b.say}\nWORD TIMES (s): ${b.words.map(([w, t]) => `${w}@${t}`).join(' ') || '-'}`).join('\n\n')}`, images, { timeout: 540e3, model: process.env.CLAUDE_ART_MODEL || 'sonnet' })
    .then((r) => byNumber(r?.scenes, g.map((_, i) => i + 1))).catch((e) => { console.error('[video] art part failed:', e.message); return []; })));
  return groups.flatMap((g, gi) => g.map((_, i) => parts[gi][i] || null));
};
// second look: Slace corrects only the scenes where the measure found problems
const artFixOf = ({ design, brand, username, photos, images = [] }) => async (items) => {
  const sys = VIDEO_ART_SYSTEM.replace('ICONS', ICON_HINTS).replace('BRANDS', BRAND_NAMES.join(', '));
  const size = Math.ceil(items.length / Math.min(4, items.length));
  const groups = Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
  const parts = await Promise.all(groups.map((g) => askJSON(sys, `BRAND: niche ${brand.niche || '-'}; Instagram @${username}. ${photosNote(photos, brand)}\n${varsNote(brand)}${brand.baseLook ? `\n${brand.baseLook}` : ''}\nSTYLE OF THE TITLES AND CARDS: ${JSON.stringify(design.style)}\nART DIRECTION: ${design.look || '-'}\n${NUMBERED}\n\nFIX THESE SCENES. A measure of the final frame found layout problems. Redesign each one so it is clean, aligned, airy and beautiful: fewer elements, nothing overlapping text, nothing cut, everything inside the safe area. Keep the idea, the timing and the kit. Same JSON format, one item per scene, same order.\n\n${g.map((x, i) => `#${i + 1} - duration ${x.beat.dur}s\nSAY: ${x.beat.say}\nWORD TIMES (s): ${x.beat.words.map(([w, t]) => `${w}@${t}`).join(' ') || '-'}\nPROBLEMS: ${x.issues.join('; ')}\nCURRENT HTML: ${String(x.scene.html).slice(0, 6000)}\nCURRENT CSS: ${String(x.scene.css).slice(0, 8000)}`).join('\n\n')}`, images.slice(0, 3), { timeout: 300e3, model: process.env.CLAUDE_ART_MODEL || 'sonnet' })
    .then((r) => byNumber(r?.scenes, g.map((_, i) => i + 1))).catch((e) => { console.error('[video] art fix failed:', e.message); return []; })));
  return groups.flatMap((g, gi) => g.map((_, i) => parts[gi][i] || null));
};
async function runVideo(v) {
  const user = store.getUser(v.userId);
  if (!user) throw new Error('Instagram account not found.');
  const a = agentOf(user.id), brand = brandOf(a), lang = v.tts ? 'pt' : brand.lang || 'pt';
  const script = v.scriptId ? organicOf(user.id).scripts.find((s) => s.id === v.scriptId) : null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slace-in-'));
  const onStep = (step) => store.put('videos', { id: v.id, step });
  try {
    const logoFile = await localCopy(brand.logo, tmp, 'logo.jpg');
    const music = v.music ? mediaPath(v.music) : null;
    let r;
    if (v.mode === 'carousel') {
      if (!script) throw new Error('The script of this carousel was deleted.');
      onStep('prepare');
      const { photos, images: seen } = await accountImages(user, brand, tmp);
      onStep('edit');
      const kind = v.kind || (['post', 'story'].includes(script.format) ? script.format : 'carousel');
      const { design, fix } = await carouselDesign({ script, kind, brand, lang, username: user.username, photos: photos.length, images: seen });
      onStep('render');
      const { files, plain } = await renderCarousel({ design, fix, kind, colors: colorsOf(brand), logo: dataUrlOf(logoFile), username: user.username, photos: photos.map(dataUrlOf), dir: tmp, log: (m) => console.log('[carousel]', m) });
      if (plain < files.length) keepStyle(user.id, design.style);
      const images = files.slice(0, 10).map((f) => { const name = crypto.randomBytes(16).toString('hex') + '.jpg'; fs.copyFileSync(f, path.join(UPLOAD_DIR, name)); return `${cfg.baseUrl}/media/${name}`; });
      store.put('videos', { id: v.id, status: 'ready', step: 'done', images, thumbUrl: images[0], caption: clip(script.caption, 2200), hashtags: (script.hashtags || []).slice(0, 15), doneAt: new Date().toISOString() });
      return;
    }
    if (v.mode === 'edit') {
      const { images: seen } = await accountImages(user, brand, tmp);
      r = await editVideo({ clips: v.clips.map(mediaPath), music, lang, brand, username: user.username, logoFile, onStep,
        plan: (words, duration) => editPlan({ words, duration, lang, brand, script, username: user.username, images: seen }) });
      if (r.plan?.style) keepStyle(user.id, cleanStyle(r.plan.style, brand.style?.font));
    } else {
      if (!script) throw new Error('The script of this video was deleted.');
      onStep('prepare');
      const { photos, images: seen } = await accountImages(user, brand, tmp);
      onStep('edit');
      const design = await motionPlan({ script, brand, lang, username: user.username, photos: photos.length, images: seen });
      const art = agentConfigured() ? artOf({ design, brand, username: user.username, photos: photos.length, images: seen }) : null;
      if (art) art.fix = artFixOf({ design, brand, username: user.username, photos: photos.length, images: seen });
      r = await motionVideo({ design, voice: !v.tts && v.voice ? mediaPath(v.voice) : null, tts: v.tts || null, music, lang, brand, username: user.username, logoFile, photos, onStep, art });
      keepStyle(user.id, design.style);
    }
    const name = crypto.randomBytes(16).toString('hex');
    fs.copyFileSync(r.video, path.join(UPLOAD_DIR, name + '.mp4'));
    fs.copyFileSync(r.thumb, path.join(UPLOAD_DIR, name + '.jpg'));
    fs.rmSync(r.dir, { recursive: true, force: true });
    store.put('videos', { id: v.id, status: 'ready', step: 'done', videoUrl: `${cfg.baseUrl}/media/${name}.mp4`, thumbUrl: `${cfg.baseUrl}/media/${name}.jpg`, duration: Math.round(r.duration * 10) / 10,
      caption: clip(r.plan?.caption || script?.caption, 2200), hashtags: (r.plan?.hashtags || script?.hashtags || []).map((h) => String(h).replace(/^#/, '').replace(/\s+/g, '')).filter(Boolean).slice(0, 15), doneAt: new Date().toISOString() });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
let videoBusy = false;
async function videoTick() {
  if (videoBusy || (agentConfigured() && !agentOnline())) return; // the queue waits for the Mac
  const next = store.list('videos').filter((v) => v.status === 'queued').sort((x, y) => String(x.createdAt).localeCompare(String(y.createdAt)))[0];
  if (!next) return;
  videoBusy = true;
  store.put('videos', { id: next.id, status: 'processing', step: 'prepare', startedAt: new Date().toISOString() });
  try { await runVideo(next); }
  catch (e) {
    console.error('[video]', next.id, e.message, e.detail || '');
    store.put('videos', { id: next.id, status: 'error', error: e instanceof VideoError ? clip(e.message, 300) : ['carousel', 'post', 'story'].includes(next.kind) ? 'The images could not be made this time. Click Try again.' : 'The video could not be made this time. Click Try again.', doneAt: new Date().toISOString() });
  } finally { videoBusy = false; setImmediate(videoTick); }
}
// a restart in the middle of a video puts it back in the queue
for (const v of store.list('videos')) if (v.status === 'processing') store.put('videos', { id: v.id, status: 'queued' });
setInterval(videoTick, 5000).unref();

// the narration is always in Brazilian Portuguese, with Brazilian voices that run on this server
const BR_VOICES = VOICES.pt.map(([id, , , name, gender, mood]) => ({ id, name, gender, mood }));
app.get('/api/organic/videos', requireUser, (req, res) => {
  const list = videosOf(req.user.id).filter((v) => !req.query.scriptId || v.scriptId === req.query.scriptId).slice(0, 30);
  const queue = store.list('videos').filter((v) => v.status === 'queued' || v.status === 'processing').sort((x, y) => String(x.createdAt).localeCompare(String(y.createdAt))).map((v) => v.id);
  res.json({ videos: list.map((v) => ({ ...pubVideo(v), position: queue.indexOf(v.id) })), voices: BR_VOICES });
});
app.post('/api/organic/videos', requireUser, wrap(async (req, res) => {
  const b = req.body || {};
  const mode = b.mode === 'edit' ? 'edit' : b.mode === 'carousel' ? 'carousel' : 'generate';
  const own = (u, re) => { const p = mediaPath(u); return p && re.test(p) && fs.existsSync(p) ? u : null; };
  const scripts = organicOf(req.user.id).scripts;
  if (b.scriptId && !scripts.some((s) => s.id === b.scriptId)) throw bad('Script not found.');
  if (mode !== 'edit' && !b.scriptId) throw bad('Choose a script.');
  const clips = (Array.isArray(b.clips) ? b.clips : []).map((u) => own(u, VIDEO_EXT)).filter(Boolean).slice(0, 10);
  if (mode === 'edit' && !clips.length) throw bad('Send at least one recorded video.');
  if (b.music && !own(b.music, SOUND_EXT)) throw bad('The music file is not valid.');
  if (b.voice && !own(b.voice, SOUND_EXT)) throw bad('The narration file is not valid.');
  if (b.tts && !BR_VOICES.some((x) => x.id === b.tts)) throw bad('Choose one of the voices.');
  if (videosOf(req.user.id).filter((v) => v.status === 'queued' || v.status === 'processing').length >= 3) throw bad('You already have 3 videos being made. Wait for one to finish.');
  const ofScript = mode === 'carousel' && organicOf(req.user.id).scripts.find((x) => x.id === b.scriptId)?.format;
  const kind = mode === 'carousel' ? (['post', 'story'].includes(ofScript) && !b.asCarousel ? ofScript : 'carousel') : null;
  const v = store.put('videos', { id: store.newId(), userId: req.user.id, memberId: req.member.id, scriptId: b.scriptId || null, mode, kind, clips, voice: b.tts ? null : b.voice || null, tts: mode === 'generate' && b.tts ? b.tts : null, music: mode === 'carousel' ? null : b.music || null, status: 'queued', createdAt: new Date().toISOString() });
  setImmediate(videoTick);
  res.json({ video: pubVideo(v) });
}));
// a short sample of each AI voice (made once, then cached)
const SAMPLE_TEXT = { pt: 'Oi! Tudo bem? Olha só... eu sou a voz que vai contar as histórias dos seus vídeos. Bora fazer seu Instagram bombar?', en: 'Hey! How are you? So... I am the voice that will tell the stories of your videos. Ready to make your Instagram pop?', es: '¡Hola! ¿Qué tal? Mira... soy la voz que va a contar las historias de tus videos. ¿Vamos a hacer explotar tu Instagram?' };
const sampling = new Map();
app.get('/api/organic/voices/:id/sample', requireUser, wrap(async (req, res) => {
  const id = String(req.params.id);
  if (hfVoice(id)) return res.redirect(hfVoice(id).preview);
  const lang = voiceLang(id);
  if (!lang) return res.status(404).json({ error: { message: 'Not found' } });
  const dir = path.resolve('data', 'voice-samples'); fs.mkdirSync(dir, { recursive: true });
  const mp3 = path.join(dir, `${id}-br3.mp3`);
  if (!fs.existsSync(mp3)) {
    if (!sampling.has(id)) sampling.set(id, (async () => {
      const wav = path.join(dir, `${id}.wav`);
      await speak({ texts: [SAMPLE_TEXT[lang]], voice: id, out: wav });
      await new Promise((ok, ko) => spawn(process.env.FFMPEG_BIN || 'ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-b:a', '96k', mp3]).on('close', (c) => (c ? ko(new Error('ffmpeg')) : ok())));
      fs.rmSync(wav, { force: true });
    })().finally(() => sampling.delete(id)));
    await sampling.get(id);
  }
  res.sendFile(mp3, { maxAge: '7d' });
}));
// try a failed video again with the same files and choices
app.post('/api/organic/videos/:id/retry', requireUser, wrap(async (req, res) => {
  const v = videosOf(req.user.id).find((x) => x.id === req.params.id);
  if (!v) throw bad('Video not found.');
  if (v.status !== 'error') throw bad('This video is not in error.');
  store.put('videos', { id: v.id, status: 'queued', step: null, error: null, startedAt: null, doneAt: null, createdAt: new Date().toISOString() });
  setImmediate(videoTick);
  res.json({ video: pubVideo(store.get('videos', v.id)) });
}));
app.delete('/api/organic/videos/:id', requireUser, wrap(async (req, res) => {
  const v = store.get('videos', req.params.id);
  if (!v || v.userId !== req.user.id) return res.status(404).json({ error: { message: 'Not found' } });
  if (v.status === 'processing') throw bad('This video is being made right now. Wait for it to finish.');
  store.remove('videos', v.id);
  res.json({ ok: true });
}));

// Automation: one post with art per day (or on chosen days), created by Slace at the chosen hour (Brasília time)
app.put('/api/agent/auto', requireUser, (req, res) => {
  const a = agentOf(req.user.id), b = req.body || {};
  // simple on purpose: every day at 9h, feed post, language of the brand; Slace decides the rest
  const auto = { ...a.auto, on: !!b.on, freq: 'daily', hour: 9, format: 'feed', topics: '', lang: a.brand?.lang || a.auto.lang || 'pt', memberId: req.member.id };
  store.put('agent', { ...a, auto });
  res.json({ auto: pubAuto(auto) });
});
const brNow = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: +parts.hour, dow: parts.weekday };
};
const autoDayOk = (freq, dow) => freq === 'weekdays' ? !['Sat', 'Sun'].includes(dow) : freq === '3x' ? ['Mon', 'Wed', 'Fri'].includes(dow) : true;
async function runAuto(igId, { manual = false } = {}) {
  const a = agentOf(igId), au = a.auto, u = store.getUser(igId);
  const member = store.get('members', au.memberId) || store.list('members').find((m) => (m.igAccounts || []).includes(igId));
  const log = (entry) => { const cur = agentOf(igId); store.put('agent', { ...cur, auto: { ...cur.auto, history: [{ at: new Date().toISOString(), manual, ...entry }, ...(cur.auto.history || [])].slice(0, 20) } }); };
  try {
    if (!u || u.tokenInvalid || !store.userToken(igId)) throw bad('Instagram is disconnected. Reconnect the account.');
    if (!member || !(member.igAccounts || []).includes(igId)) throw bad('Account not linked to a member.');
    artQuota(member); // no art left this month: do not spend on the idea either
    if (!agentOf(igId).brand) await analyzeOnce(u, au.lang || 'pt');
    if (!agentOf(igId).references.length) await discoverOnce(u).catch(() => []);
    const topics = String(au.topics || '').split('\n').map((t) => t.trim()).filter(Boolean);
    const idx = au.topicIdx || 0;
    const topic = topics.length ? topics[idx % topics.length] : '';
    const format = au.format === 'mix' ? (Math.random() < 0.3 ? 'story' : 'feed') : au.format;
    const [p] = await createIdeas(u, member, { topic, format, count: 1, lang: au.lang, source: 'auto', avoid: recentTitles(igId) });
    const cur = agentOf(igId);
    store.put('agent', { ...cur, auto: { ...cur.auto, topicIdx: idx + 1 } });
    try { await startArt(u, member, p); log({ status: 'ok', postId: p.id }); }
    catch (e) { log({ status: e.code === 'PLAN_LIMIT' ? 'limit' : 'error', postId: p.id, error: e.message }); }
    return p;
  } catch (e) { log({ status: e.code === 'PLAN_LIMIT' ? 'limit' : 'error', error: e.message }); throw e; }
}
app.post('/api/agent/auto/run', requireUser, wrap(async (req, res) => {
  if (!agentOf(req.user.id).auto.memberId) store.put('agent', { ...agentOf(req.user.id), auto: { ...agentOf(req.user.id).auto, memberId: req.member.id } });
  const p = await runAuto(req.user.id, { manual: true });
  res.json({ post: pubAgentPost(store.get('agentPosts', p.id)), auto: pubAuto(agentOf(req.user.id).auto) });
}));
let autoBusy = false;
setInterval(async () => {
  if (autoBusy || !agentOnline()) return;
  autoBusy = true;
  try {
    const now = brNow();
    for (const s of store.list('agent')) {
      const au = agentOf(s.id).auto;
      if (!au.on || au.lastRun === now.day || now.hour < au.hour || !autoDayOk(au.freq, now.dow)) continue;
      store.put('agent', { ...agentOf(s.id), auto: { ...au, lastRun: now.day } }); // once per day, even if it fails
      await runAuto(s.id).catch(() => {});
    }
  } finally { autoBusy = false; }
}, 5 * 60e3).unref();

// ---------- legal pages
for (const page of ['privacy', 'terms', 'data-deletion']) {
  app.get(`/${page}`, (req, res) => res.type('html').send(legalPage(page, { baseUrl: cfg.baseUrl, deletion: req.query.code ? store.getDeletion(String(req.query.code)) : null, code: req.query.code })));
}

app.use(express.static(path.resolve('public'), { extensions: ['html'] }));
app.get('*', (_req, res) => res.sendFile(path.resolve('public', 'index.html')));

// ---------- background: follower snapshots, clean old uploads
async function autoSync() {
  for (const u of store.allUsers()) {
    const token = store.userToken(u.id);
    if (!token || u.tokenInvalid) continue;
    try {
      const me = await callAs(u, 'GET', `/${u.id}`, { fields: 'id,followers_count,media_count' }, PB);
      store.snapFollowers(u.id, me.followers_count);
    } catch (e) {
      if (e.tokenInvalid) store.upsertUser(u.id, { tokenInvalid: true });
    }
  }
  const active = new Set([
    ...store.list('jobs').filter((j) => ['scheduled', 'queued', 'processing'].includes(j.status)).flatMap((j) => j.media.map((m) => m.url.split('/').pop())),
    ...store.list('contents').flatMap((c) => c.messages.filter((m) => m.url).map((m) => m.url.split('/').pop())),
    ...store.list('lives').flatMap((l) => (l.media || []).map((m) => m.url.split('/').pop())),
    ...store.list('campaigns').flatMap((c) => (c.messages || []).filter((m) => m.url).map((m) => m.url.split('/').pop())),
    ...store.list('agentPosts').filter((p) => p.imageUrl).map((p) => p.imageUrl.split('/').pop()),
    ...store.list('videos').flatMap((v) => [v.videoUrl, v.thumbUrl, ...(v.images || []), ...(['queued', 'processing'].includes(v.status) ? [...(v.clips || []), v.voice, v.music] : [])].filter(Boolean).map((u) => u.split('/').pop())),
    ...store.list('agent').flatMap((a) => [...(a.refImages || []), a.brand?.logo || '', a.kb?.logo || ''].filter((u) => u.includes('/media/')).map((u) => u.split('/').pop())),
  ]);
  for (const f of fs.readdirSync(UPLOAD_DIR)) {
    const st = fs.statSync(path.join(UPLOAD_DIR, f));
    if (!active.has(f) && Date.now() - st.mtimeMs > 7 * 864e5) fs.rmSync(path.join(UPLOAD_DIR, f), { force: true });
  }
}
if (cfg.autoSyncMinutes > 0) setInterval(autoSync, cfg.autoSyncMinutes * 60000).unref();

if (agentEngine() === 'mac') startBridge();
app.listen(cfg.port, () => {
  console.log(`Slace running on ${cfg.baseUrl} (port ${cfg.port})`);
  console.log(`OAuth redirect URI: ${REDIRECT_URI}`);
  console.log(`Webhook callback:   ${cfg.baseUrl}/webhooks/instagram`);
  if (!cfg.appId || !cfg.appSecret || !cfg.configId) console.warn('!! META_APP_ID / META_APP_SECRET / META_LOGIN_CONFIG_ID missing — copy .env.example to .env');
});
