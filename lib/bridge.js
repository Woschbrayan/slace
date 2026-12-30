// AI bridge (AGENT_ENGINE=mac): the Claude requests of the panel are answered by a worker running on the owner's Mac.
// It listens ONLY on 127.0.0.1 of the server: the Mac reaches it through its own SSH tunnel (scripts/mac-agent.mjs),
// so nothing is exposed to the internet. The worker never receives tokens or files, only the prompt and its images.
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = () => Number(process.env.BRIDGE_PORT || 3042);
const ALIVE_MS = 45e3; // the worker pings every 15 s
let lastSeen = 0;
const queue = [], waiters = [], running = new Map();

export const bridgeOnline = () => Date.now() - lastSeen < ALIVE_MS;
const offline = () => Object.assign(new Error('AI creation is paused right now. Try again in a few minutes.'), { httpStatus: 503, code: 'AGENT_OFFLINE' });

export function bridgeRun({ prompt, images = [], model = null, timeout = 300e3 }) {
  if (!bridgeOnline()) return Promise.reject(offline());
  return new Promise((resolve, reject) => {
    const job = { id: crypto.randomUUID(), prompt, images, model, timeout };
    const finish = (fn) => (v) => { clearTimeout(job.timer); running.delete(job.id); const i = queue.indexOf(job); if (i >= 0) queue.splice(i, 1); fn(v); };
    job.ok = finish(resolve); job.fail = finish(reject);
    // time in the queue + time to answer
    job.timer = setTimeout(() => job.fail(Object.assign(new Error('Claude took too long to answer. Try again.'), { httpStatus: 504 })), timeout + 120e3);
    queue.push(job); dispatch();
  });
}
function dispatch() {
  while (queue.length && waiters.length) {
    const w = waiters.shift(), job = queue.shift();
    running.set(job.id, job);
    w.send(200, { id: job.id, prompt: job.prompt, images: job.images, model: job.model, timeout: job.timeout });
  }
}
// the Mac was closed in the middle of the work: do not leave the page waiting
setInterval(() => { if (!bridgeOnline()) for (const j of [...queue, ...running.values()]) j.fail(offline()); }, 5000).unref();

export function startBridge() {
  http.createServer((req, res) => {
    const send = (status, body) => { if (!res.writableEnded) { res.writeHead(status, { 'content-type': 'application/json' }); res.end(body ? JSON.stringify(body) : undefined); } };
    // a web page open on the Mac could reach the tunnel port: only the worker sends this header
    if (req.headers['x-slace-worker'] !== '1') return send(403);
    lastSeen = Date.now();
    if (req.method === 'GET' && req.url === '/ping') return send(200, { ok: true });
    if (req.method === 'GET' && req.url === '/next') {
      const w = { send }, drop = () => { clearTimeout(t); const i = waiters.indexOf(w); if (i >= 0) waiters.splice(i, 1); };
      const t = setTimeout(() => { drop(); send(204); }, 25e3);
      res.on('close', drop);
      waiters.push(w); return dispatch();
    }
    if (req.method === 'POST' && req.url === '/result') {
      const parts = []; let size = 0;
      req.on('data', (c) => { size += c.length; if (size > 5e6) req.destroy(); else parts.push(c); });
      req.on('end', () => {
        let b; try { b = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return send(400); }
        const job = running.get(b.id);
        if (job) { if (b.error) job.fail(Object.assign(new Error(String(b.error).slice(0, 300)), { httpStatus: 502 })); else job.ok(String(b.text || '')); }
        send(200, { ok: !!job });
      });
      return undefined;
    }
    return send(404);
  }).on('error', (e) => console.error('[bridge]', e.message)).listen(PORT(), '127.0.0.1', () => console.log(`AI bridge waiting for the Mac on 127.0.0.1:${PORT()}`));
}
