// Instagram Graph API client (graph.instagram.com, Instagram API with Instagram Login).
// Every call is logged (endpoint, HTTP status, Meta error code/subcode, fbtrace_id, latency)
// WITHOUT tokens, so you can track call volume and error rate before App Review.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const LOG_FILE = path.resolve('data', 'api-calls.jsonl');
const MAX_MEMORY = 20000;
let calls = [];
let cfg = {};

export function initGraph(config) {
  cfg = config;
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
  if (fs.existsSync(LOG_FILE)) {
    const lines = fs.readFileSync(LOG_FILE, 'utf8').trim().split('\n').filter(Boolean);
    calls = lines.slice(-MAX_MEMORY).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  }
}

export class GraphError extends Error {
  constructor(info) {
    super(info.message || 'Meta API error');
    Object.assign(this, info);
  }
}

// Errors that are permanent: never retry them (retrying only inflates the error rate).
const PERMANENT_CODES = new Set([10, 100, 102, 104, 190, 200, 294, 803, 2500]);
const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80000, 80001, 80002, 80003, 80004, 80005, 80006, 80008, 80009, 80014]);

function proof(token) {
  return crypto.createHmac('sha256', cfg.appSecret).update(token).digest('hex');
}

// Replace numeric ids with ":id" so endpoints can be grouped in the health report.
export function normalizeEndpoint(p) {
  return p.replace(/\/\d{5,}/g, '/:id').replace(/\/[A-Za-z0-9_=-]{30,}/g, '/:id');
}

function record(entry) {
  calls.push(entry);
  if (calls.length > MAX_MEMORY) calls = calls.slice(-MAX_MEMORY);
  fs.appendFile(LOG_FILE, JSON.stringify(entry) + '\n', () => {});
  if (!entry.ok) {
    console.warn(`[meta] ${entry.method} ${entry.endpoint} -> ${entry.status} code=${entry.code} sub=${entry.subcode ?? '-'} trace=${entry.fbtrace_id ?? '-'} ${entry.message}`);
  }
}

/**
 * graph('GET', '/me/adaccounts', { token, params, userId, permission })
 * permission is only metadata for the logs/UI ("ads_read", ...).
 */
export async function graph(method, p, { token, params = {}, userId = null, permission = null, retry = 1, base = null, versioned = true, json: jsonBody = null } = {}) {
  const root = base || cfg.graphBase;
  const url = new URL(`${root}${versioned ? '/' + cfg.version : ''}${p.startsWith('/') ? p : '/' + p}`);
  const body = new URLSearchParams();
  const target = method === 'GET' || method === 'DELETE' ? url.searchParams : body;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    target.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  if (token && jsonBody) {
    url.searchParams.set('access_token', token);
    if (cfg.appsecretProof) url.searchParams.set('appsecret_proof', proof(token));
  } else if (token) {
    target.set('access_token', token);
    if (cfg.appsecretProof) target.set('appsecret_proof', proof(token));
  }

  const started = Date.now();
  let res, json, networkError = null;
  try {
    res = await fetch(url, {
      method,
      body: method === 'GET' || method === 'DELETE' ? undefined : jsonBody ? JSON.stringify(jsonBody) : body,
      headers: method === 'GET' || method === 'DELETE' ? {} : jsonBody ? { 'content-type': 'application/json' } : { 'content-type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(25000),
    });
    json = await res.json().catch(() => ({}));
  } catch (e) {
    networkError = e;
  }

  const err = json?.error;
  const entry = {
    ts: new Date().toISOString(),
    method,
    endpoint: (base ? url.host : '') + normalizeEndpoint(url.pathname.replace(`/${cfg.version}`, '')),
    status: res?.status ?? 0,
    ok: !!res?.ok && !err,
    ms: Date.now() - started,
    permission,
    userId,
    code: err?.code ?? (networkError ? 'NETWORK' : undefined),
    subcode: err?.error_subcode,
    type: err?.type,
    message: err ? (err.error_user_msg || err.message) : networkError?.message,
    fbtrace_id: err?.fbtrace_id || res?.headers?.get('x-fb-trace-id') || undefined,
    appUsage: res?.headers?.get('x-app-usage') || undefined,
    bucUsage: res?.headers?.get('x-business-use-case-usage') ? true : undefined,
  };
  record(entry);

  if (entry.ok) return json;

  const transient = networkError || err?.is_transient || [1, 2].includes(err?.code) || res?.status >= 500;
  const permanent = PERMANENT_CODES.has(err?.code) || RATE_LIMIT_CODES.has(err?.code);
  if (retry > 0 && transient && !permanent) {
    await new Promise((r) => setTimeout(r, 1200));
    return graph(method, p, { token, params, userId, permission, base, versioned, json: jsonBody, retry: retry - 1 });
  }
  throw new GraphError({
    status: entry.status || 502,
    code: entry.code,
    subcode: entry.subcode,
    type: entry.type,
    message: entry.message || 'Meta API request failed',
    fbtrace_id: entry.fbtrace_id,
    tokenInvalid: err?.code === 190,
    rateLimited: RATE_LIMIT_CODES.has(err?.code),
  });
}

/** GET with cursor pagination. */
export async function graphAll(p, opts = {}, maxPages = 5) {
  const out = [];
  let after;
  for (let i = 0; i < maxPages; i++) {
    const json = await graph('GET', p, { ...opts, params: { limit: 100, ...(opts.params || {}), after } });
    out.push(...(json.data || []));
    after = json.paging?.cursors?.after;
    if (!json.paging?.next || !after) break;
  }
  return out;
}

// ---- health report
export function healthReport() {
  const now = Date.now();
  const d15 = now - 15 * 864e5;
  const last15 = calls.filter((c) => Date.parse(c.ts) >= d15);
  const last500 = calls.slice(-500);
  const ok500 = last500.filter((c) => c.ok).length;

  const days = [];
  for (let i = 14; i >= 0; i--) {
    const day = new Date(now - i * 864e5).toISOString().slice(0, 10);
    const list = last15.filter((c) => c.ts.startsWith(day));
    days.push({ day, total: list.length, errors: list.filter((c) => !c.ok).length });
  }

  const groups = {};
  for (const c of last500.filter((x) => !x.ok)) {
    const k = `${c.code}|${c.subcode ?? ''}|${c.method} ${c.endpoint}`;
    groups[k] ||= { code: c.code, subcode: c.subcode, endpoint: `${c.method} ${c.endpoint}`, message: c.message, count: 0, lastTrace: c.fbtrace_id, lastAt: c.ts };
    groups[k].count++;
    groups[k].lastTrace = c.fbtrace_id || groups[k].lastTrace;
    groups[k].lastAt = c.ts;
  }

  const byEndpoint = {};
  for (const c of last15) {
    const k = `${c.method} ${c.endpoint}`;
    byEndpoint[k] ||= { endpoint: k, permission: c.permission, total: 0, errors: 0, avgMs: 0 };
    const e = byEndpoint[k];
    e.avgMs = Math.round((e.avgMs * e.total + c.ms) / (e.total + 1));
    e.total++;
    if (!c.ok) e.errors++;
  }

  return {
    total15d: last15.length,
    success15d: last15.filter((c) => c.ok).length,
    last500: { total: last500.length, ok: ok500, errorRate: last500.length ? +(100 - (ok500 / last500.length) * 100).toFixed(2) : 0 },
    days,
    errorGroups: Object.values(groups).sort((a, b) => b.count - a.count),
    endpoints: Object.values(byEndpoint).sort((a, b) => b.total - a.total),
    recent: calls.slice(-60).reverse(),
    lastAppUsage: [...calls].reverse().find((c) => c.appUsage)?.appUsage || null,
  };
}
