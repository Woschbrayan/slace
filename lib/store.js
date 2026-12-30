// Tiny JSON-file store. Tokens are encrypted at rest with AES-256-GCM.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve('data');
const FILE = path.join(DATA_DIR, 'store.json');

let state = {
  users: {},      // Instagram professional accounts (key = Instagram user id)
  sessions: {},
  deletions: {},
  jobs: {},       // publications (published now or scheduled)
  rules: {},      // automation rules (comment keyword -> reply / private reply, DM keyword -> reply)
  inbox: {},      // messages received by webhook, per account: { [igId]: { [threadUserId]: [...] } }
  webhookLog: [], // last webhook deliveries (no tokens)
  followers: {},  // daily follower snapshots: { [igId]: { 'YYYY-MM-DD': n } }
  autoLog: [],    // automation executions
  contacts: {},   // people who interacted: { [igId]: { [userId]: contact } }
  audiences: {},  // saved audiences (filters over contacts)
  campaigns: {},  // Direct campaigns (scheduled message sequences to an audience)
  contents: {},   // reusable message sequences (text, image, video)
  lives: {},      // scheduled live broadcasts (RTMPS stream of looped media)
  members: {},    // panel users (email + password); own the connected Instagram accounts
  agent: {},      // content agent per Instagram account (brand kit, reference accounts)
  agentPosts: {}, // posts created by the content agent (idea, copy, AI art)
  organic: {},    // organic growth per Instagram account (strategy, weekly schedule, ideas, scripts)
  videos: {},     // videos made by Slace (edited recordings, animated brand videos)
};
let key = null;

export function initStore(secret) {
  key = crypto.createHash('sha256').update(String(secret)).digest();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) {
    try { state = { ...state, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch { /* start fresh */ }
  }
}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, FILE);
  }, 50);
}

export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}

export function decrypt(blob) {
  if (!blob) return null;
  try {
    const [iv, tag, data] = blob.split('.').map((p) => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch { return null; }
}

// ---- users
export function getUser(id) { return state.users[id] || null; }
export function allUsers() { return Object.values(state.users); }

export function upsertUser(id, patch) {
  state.users[id] = { ...(state.users[id] || { id, createdAt: new Date().toISOString(), selection: {} }), ...patch };
  save();
  return state.users[id];
}

export function setSelection(id, sel) {
  const u = state.users[id];
  if (!u) return null;
  u.selection = { ...(u.selection || {}), ...sel };
  save();
  return u.selection;
}

export function userToken(id) {
  const u = state.users[id];
  return u?.token ? decrypt(u.token) : null;
}

export function deleteUser(id) {
  delete state.users[id];
  for (const [k, j] of Object.entries(state.jobs)) if (j.userId === id) delete state.jobs[k];
  for (const [k, r] of Object.entries(state.rules)) if (r.userId === id) delete state.rules[k];
  delete state.inbox[id];
  delete state.contacts[id];
  for (const [k, a] of Object.entries(state.audiences)) if (a.userId === id) delete state.audiences[k];
  for (const [k, c] of Object.entries(state.campaigns)) if (c.userId === id) delete state.campaigns[k];
  for (const [k, c] of Object.entries(state.contents)) if (c.userId === id) delete state.contents[k];
  for (const [k, c] of Object.entries(state.lives)) if (c.userId === id) delete state.lives[k];
  delete state.followers[id];
  state.webhookLog = state.webhookLog.filter((w) => w.account !== id);
  state.autoLog = state.autoLog.filter((a) => a.userId !== id);
  for (const [sid, s] of Object.entries(state.sessions)) {
    s.accounts = (s.accounts || []).filter((a) => a !== id);
    if (s.userId === id) s.userId = s.accounts[0] || null;
    if (!s.userId && !s.memberId) delete state.sessions[sid]; // logged-in members stay logged in
  }
  save();
}

// ---- sessions
export function createSession(userId) {
  const sid = crypto.randomBytes(24).toString('hex');
  state.sessions[sid] = { userId, createdAt: Date.now() };
  save();
  return sid;
}
export function getSession(sid) { return sid ? state.sessions[sid] || null : null; }
export function updateSession(sid, patch) { if (state.sessions[sid]) { Object.assign(state.sessions[sid], patch); save(); } return state.sessions[sid]; }
export function allSessions() { return state.sessions; }
export function destroySession(sid) { delete state.sessions[sid]; save(); }

// ---- data deletion requests (Meta data deletion callback)
export function recordDeletion(code, info) { state.deletions[code] = { ...info, at: new Date().toISOString() }; save(); }
export function getDeletion(code) { return state.deletions[code] || null; }

// ---- generic collections (jobs, rules)
export const newId = () => crypto.randomBytes(8).toString('hex');
export function list(col, userId) { return Object.values(state[col]).filter((x) => !userId || x.userId === userId); }
export function get(col, id) { return state[col][id] || null; }
export function put(col, item) { state[col][item.id] = { ...(state[col][item.id] || {}), ...item }; save(); return state[col][item.id]; }
export function remove(col, id) { delete state[col][id]; save(); }

// ---- inbox (messages received via webhook or sent from the panel)
export function addMessage(accountId, threadUserId, msg) {
  const acc = (state.inbox[accountId] ||= {});
  const t = (acc[threadUserId] ||= []);
  if (msg.mid && t.some((m) => m.mid === msg.mid)) return false;
  t.push(msg);
  if (t.length > 300) t.splice(0, t.length - 300);
  save();
  return true;
}
export function threads(accountId) { return state.inbox[accountId] || {}; }

// ---- logs
export function logWebhook(entry) { state.webhookLog.unshift(entry); state.webhookLog.length = Math.min(state.webhookLog.length, 200); save(); }
export function webhookLog(accountId) { return state.webhookLog.filter((w) => !accountId || w.account === accountId); }
export function logAuto(entry) { state.autoLog.unshift(entry); state.autoLog.length = Math.min(state.autoLog.length, 3000); save(); }
export function autoLog(userId) { return state.autoLog.filter((a) => a.userId === userId); }

// ---- follower history
export function snapFollowers(id, count) {
  if (count === undefined || count === null) return;
  const day = new Date().toISOString().slice(0, 10);
  (state.followers[id] ||= {})[day] = Number(count);
  save();
}
export function followerHistory(id) { return state.followers[id] || {}; }

// ---- contacts (people who messaged or commented)
export function touchContact(accountId, userId, patch = {}, source = null) {
  if (!accountId || !userId) return null;
  const acc = (state.contacts[accountId] ||= {});
  const now = new Date().toISOString();
  const c = (acc[userId] ||= { id: String(userId), firstSeenAt: now, sources: [], tags: [], messagesIn: 0, comments: 0 });
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === null || v === '') continue;
    if (k.endsWith('At') && c[k] && String(c[k]) > String(v)) continue; // keep the most recent date
    c[k] = v;
  }
  if (source && !c.sources.includes(source)) c.sources.push(source);
  save();
  return c;
}
export function bumpContact(accountId, userId, field) { const c = state.contacts[accountId]?.[userId]; if (c) { c[field] = (c[field] || 0) + 1; save(); } }
export function contacts(accountId) { return Object.values(state.contacts[accountId] || {}); }
export function getContact(accountId, userId) { return state.contacts[accountId]?.[userId] || null; }
export function setContactTags(accountId, userId, tags) { const c = state.contacts[accountId]?.[userId]; if (c) { c.tags = tags; save(); } return c; }

// ---- panel members
export function memberByEmail(email) { const e = String(email || '').trim().toLowerCase(); return Object.values(state.members).find((m) => m.email === e) || null; }
