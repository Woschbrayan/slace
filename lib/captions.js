// Captions, hook and end card for recorded videos, drawn by Chrome in the font, colours and shapes of each brand
// (before: 4 fonts and the same look for every account).
import fs from 'node:fs';
import path from 'node:path';
import { openPage } from './agent.js';
import { fontOf } from './layout.js';
import { pageHtml, headline, esc } from './motion.js';

const W = 1080, H = 1920;
export const BAND = { y: 1010, h: 400 }; // captions sit at the bottom of this strip, above the buttons of the Reels
const b64 = (f) => fs.readFileSync(path.resolve('assets', 'fonts', f)).toString('base64');
const lumOf = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// up to 3 words or 18 letters at a time, always closing at a pause or punctuation
export function chunkWords(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    const len = [...cur, w].map((x) => clean(x.w)).join(' ').length;
    if (cur.length && len > 18) { out.push(cur); cur = []; }
    cur.push(w);
    const gap = words[i + 1] ? words[i + 1].s - w.e : 9;
    if (cur.length >= 3 || /[.,!?;:…]$/.test(clean(w.w)) || gap > 0.45) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out;
}
// what is on screen at each moment: [{ from, to, chunk, on }] (chunk null = nothing)
export function captionTimeline(words, total) {
  const chunks = chunkWords(words.filter((w) => clean(w.w))), out = []; let t = 0;
  const add = (from, to, chunk, on) => { if (to - from > 0.02) out.push({ from, to, chunk, on }); };
  chunks.forEach((c, k) => {
    const next = Math.min(total, chunks[k + 1]?.[0].s ?? total);
    c.forEach((w, i) => {
      const s = Math.max(t, Math.min(w.s, total)), e = Math.min(total, i < c.length - 1 ? c[i + 1].s : Math.min(next, w.e + 0.45));
      if (e <= s) return;
      add(t, s, i ? c : null, i ? i - 1 : -1); add(s, e, c, i); t = e;
    });
  });
  add(t, total, null, -1);
  return out;
}

export async function drawCaptions({ words, total, hook, cta, style, colors, logo, username, lang, dir }) {
  const f = fontOf(style, b64), weight = Math.max(f.weight, 600), radius = { square: 6, soft: 22, round: 44 }[style.corners] ?? 22;
  const A = colors.accent, dim = lumOf(A) < 0.36; // a dark brand colour cannot be read as letters over a video: it becomes the band behind the word
  const tape = style.highlight === 'tape' || dim, size = Math.round(92 * f.size), up = f.upper ? 'text-transform:uppercase;' : '';
  const page = await openPage();
  try {
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8">${f.links}<style>@font-face{font-family:U;src:url(data:font/ttf;base64,${b64('Poppins-SemiBold.ttf')})}${f.css}
      *{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;background:transparent;overflow:hidden}
      #c{position:absolute;left:70px;right:70px;top:${BAND.y}px;height:${BAND.h}px;display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-end;gap:${Math.round(size * 0.14)}px ${Math.round(size * 0.26)}px;padding-bottom:20px;
        font:${weight} ${size}px/1.12 ${f.title};letter-spacing:${f.ls};${up}color:#fff}
      #c span{paint-order:stroke fill;-webkit-text-stroke:${f.name === 'Cormorant Garamond' ? 9 : 12}px rgba(0,0,0,.82);text-shadow:0 6px 18px rgba(0,0,0,.45)}
      #c .on{${tape ? `position:relative;z-index:0;color:${colors.onAccent};-webkit-text-stroke:0;text-shadow:none` : `color:${A}`}}
      ${tape ? `#c .on:before{content:'';position:absolute;z-index:-1;inset:-.06em -.16em;background:${A};border-radius:${Math.min(radius, 26)}px;box-shadow:0 8px 24px rgba(0,0,0,.3)}` : ''}
      #h{text-wrap:balance;position:absolute;left:90px;right:90px;top:250px;text-align:${style.align || 'center'};font:${f.weight} ${Math.round(88 * f.size)}px/1.42 ${f.title};letter-spacing:${f.ls};${up}color:${colors.onAccent}}
      #h span{background:${A};padding:.1em .3em .14em;border-radius:${Math.min(radius, 30)}px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
      </style></head><body><div id="c"></div><div id="h" hidden></div><script>${f.load}</script></body></html>`, { waitUntil: 'load', timeout: 45e3 });
    await page.evaluate(() => window.fontsOk);
    const shot = async (name, y, h) => { const p = path.join(dir, name); fs.writeFileSync(p, await page.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y, width: W, height: h } })); return p; };
    const blank = await shot('cap-blank.png', BAND.y, BAND.h), list = []; let n = 0;
    for (const x of captionTimeline(words, total)) {
      let file = blank;
      if (x.chunk) {
        await page.evaluate((html) => { // a very long word shrinks instead of leaving the screen
          const c = document.getElementById('c'); c.style.fontSize = ''; c.innerHTML = html;
          const fs = parseFloat(getComputedStyle(c).fontSize), w = Math.max(...[...c.children].map((e) => e.offsetWidth)); if (w > 900) c.style.fontSize = `${(fs * 900) / w}px`;
        }, x.chunk.map((w, i) => `<span${i === x.on ? ' class="on"' : ''}>${esc(clean(w.w))}</span>`).join(''));
        file = await shot(`cap-${n++}.png`, BAND.y, BAND.h);
      }
      list.push(`file '${file}'\nduration ${(x.to - x.from).toFixed(3)}`);
    }
    list.push(`file '${blank}'`);
    const track = path.join(dir, 'caps.txt'); fs.writeFileSync(track, `ffconcat version 1.0\n${list.join('\n')}\n`);
    let hookPng = null;
    if (clean(hook)) {
      await page.evaluate((html) => { document.getElementById('c').innerHTML = ''; const h = document.getElementById('h'); h.hidden = false; h.innerHTML = `<span>${html}</span>`; }, esc(headline(hook, 8, 52)));
      hookPng = await shot('hook.png', 0, 1000);
    }
    // the end card is the closing scene of the animated videos
    const title = headline(cta || { en: 'Follow for more', es: 'Síguenos para más' }[lang] || 'Siga para ver mais', 10, 60);
    const html = pageHtml({ scenes: [], cta: { title, accent: '', at: 0, dur: 3 }, style, colors, logo, username, photos: [], lang, words: [] });
    await page.setContent(html, { waitUntil: 'load', timeout: 45e3 });
    await page.evaluate(async () => { await window.ready(); window.seek(1.85); document.querySelectorAll('.cur').forEach((e) => { e.style.display = 'none'; }); });
    const card = path.join(dir, 'end.png'); fs.writeFileSync(card, await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } }));
    return { track, hook: hookPng, card };
  } finally { await page.close().catch(() => {}); }
}
