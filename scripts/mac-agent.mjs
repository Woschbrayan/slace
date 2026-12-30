// Slace AI worker: answers Slace's requests with the Claude Code of this Mac.  Usage: make agent
// Opens an SSH tunnel to the server and keeps asking for work. Claude runs with NO tools, no MCP servers, no settings and
// no memory, in an empty folder: text written by customers can never read files or run commands here.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SERVER = process.env.SLACE_SERVER || '', REMOTE = process.env.BRIDGE_PORT || '3042', LOCAL = process.env.LOCAL_PORT || '4042';
const URL_ = process.env.BRIDGE_URL || `http://127.0.0.1:${LOCAL}`;
const CLAUDE = process.env.CLAUDE_BIN || 'claude', WORKERS = Number(process.env.CLAUDE_MAX) || 3;
const H = { 'x-slace-worker': '1' };
const env = Object.fromEntries(['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'TMPDIR'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let stop = false, tunnel = null;
const kids = new Set();

function openTunnel() {
  if (!SERVER || stop) return;
  tunnel = spawn('ssh', ['-N', '-o', 'BatchMode=yes', '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=2', '-L', `127.0.0.1:${LOCAL}:127.0.0.1:${REMOTE}`, SERVER], { stdio: ['ignore', 'ignore', 'inherit'] });
  tunnel.on('exit', () => { if (!stop) { log('conexão caiu, reconectando…'); setTimeout(openTunnel, 5000); } });
}
function claude({ prompt, images = [], model, timeout }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slace-lia-'));
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--tools', '', '--safe-mode', '--strict-mcp-config', '--no-session-persistence',
    '--system-prompt', 'You are the content engine of a social media panel. Work only with the text and images of the message and answer exactly in the requested format.'];
  if (model) args.push('--model', model);
  return new Promise((ok, ko) => {
    const ch = spawn(CLAUDE, args, { cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe'] });
    kids.add(ch);
    let buf = '', err = '', result = null;
    const t = setTimeout(() => { ch.kill('SIGKILL'); ko(new Error('Claude took too long to answer. Try again.')); }, timeout || 300e3);
    const line = (l) => { try { const j = JSON.parse(l); if (j.type === 'result') result = j; } catch { /* not json */ } };
    ch.stdout.setEncoding('utf8');
    ch.stdout.on('data', (d) => { buf += d; const p = buf.split('\n'); buf = p.pop(); p.forEach(line); });
    ch.stderr.on('data', (d) => { err += d; });
    ch.stdin.on('error', () => {});
    ch.on('error', () => { clearTimeout(t); ko(new Error('Claude Code is not installed on the Mac.')); });
    ch.on('close', () => {
      clearTimeout(t); kids.delete(ch); line(buf);
      if (result && !result.is_error) return ok(String(result.result || ''));
      const m = String(result?.result || err || 'unknown error').slice(0, 250);
      ko(new Error(/log ?in|api key|authenticat/i.test(m) ? 'Claude is not logged in on the Mac.' : /limit/i.test(m) ? 'The Claude usage limit was reached. Try again later.' : `Claude could not answer: ${m}`));
    });
    const content = [{ type: 'text', text: prompt }, ...images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } }))];
    ch.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n');
  }).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}
// Session mode (INBOX=folder): no Claude login. Each request becomes a file, the Claude session open in the app answers it
// by writing <id>.out.json; one line is printed per request so the session is notified.
const INBOX = process.env.INBOX || '';
const ONLY = process.env.ONLY_ACCOUNT || ''; // session mode: '*' answers every account of the panel, a username answers only that one
async function session(job) {
  // the account named by the panel itself comes first in the prompt, before any text typed by a person
  const who = job.prompt.match(/(?:ONLY for|Instagram account:|Business:|Instagram) @([\w.]+?)(?=[\s.,;(]*(?:\s|$))/)?.[1];
  if (!ONLY || (ONLY !== '*' && who !== ONLY)) { console.log('RECUSADO: pedido de outra conta'); throw new Error('Slace is not available for this account right now.'); }
  const base = path.join(INBOX, job.id), out = `${base}.out.json`;
  const imgs = (job.images || []).map((x, i) => { const f = `${base}-${i + 1}.${x.type.split('/')[1]}`; fs.writeFileSync(f, Buffer.from(x.data, 'base64')); return f; });
  fs.writeFileSync(`${base}.txt`, job.prompt);
  console.log(`PEDIDO @${who || 'conta-nao-informada'} ${base}.txt imagens=${imgs.length} responder em ${out}`);
  try {
    for (const end = Date.now() + (job.timeout || 300e3) + 100e3; Date.now() < end; await sleep(500)) {
      if (!fs.existsSync(out)) continue;
      const text = fs.readFileSync(out, 'utf8');
      try { JSON.parse(text); return text; } catch { /* still being written */ }
    }
    throw new Error('Claude took too long to answer. Try again.');
  } finally { for (const f of [`${base}.txt`, out, ...imgs]) fs.rmSync(f, { force: true }); }
}
if (INBOX) fs.mkdirSync(INBOX, { recursive: true, mode: 0o700 });
async function worker() {
  while (!stop) {
    let job;
    try {
      const r = await fetch(`${URL_}/next`, { headers: H, signal: AbortSignal.timeout(40e3) });
      if (r.status === 204) continue;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      job = await r.json();
    } catch { await sleep(3000); continue; }
    const t0 = Date.now(); let out;
    if (!INBOX) log('pedido recebido');
    try { out = { id: job.id, text: await (INBOX ? session(job) : claude(job)) }; log(`respondido em ${Math.round((Date.now() - t0) / 1000)}s`); }
    catch (e) { out = { id: job.id, error: e.message }; log('falhou:', e.message); }
    for (let i = 0; i < 5; i++) { try { const r = await fetch(`${URL_}/result`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(out), signal: AbortSignal.timeout(20e3) }); if (r.ok) break; } catch { /* again */ } await sleep(3000); }
  }
}
let online = null;
async function ping() {
  let ok = false;
  try { ok = (await fetch(`${URL_}/ping`, { headers: H, signal: AbortSignal.timeout(8000) })).ok; } catch { /* offline */ }
  if (ok !== online) log(ok ? (INBOX ? 'Slace online: respondida pela sessao aberta no app.' : 'Slace online: usando o Claude deste Mac. Deixe esta janela aberta (Ctrl+C para parar).') : 'sem conexão com o servidor, tentando…');
  online = ok;
}
const quit = () => { stop = true; tunnel?.kill(); for (const k of kids) k.kill('SIGKILL'); process.exit(0); };
process.on('SIGINT', quit); process.on('SIGTERM', quit); process.on('SIGHUP', quit);
openTunnel(); await sleep(SERVER ? 2500 : 0); await ping(); setInterval(ping, 15e3);
for (let i = 0; i < WORKERS; i++) worker();
