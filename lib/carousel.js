// Carousels (Instagram, 4:5): the AI designs the slides looking at the real posts of the account,
// headless Chrome draws them, and every slide is measured before it is delivered.
import fs from 'node:fs';
import path from 'node:path';
import { artScene, KIT_CSS, readable, esc } from './motion.js';
import { LAYOUT_JS, fontOf, cleanStyle, lookCss, BACKDROP } from './layout.js';

const W = 1080, M = 84;
// [height, safe area (l,t,r,b), top of the title, area of the visual (top, bottom)]
const SIZE = { carousel: [1350, [56, 56, 1024, 1294], M + 20, 470, 180], post: [1350, [56, 56, 1024, 1294], M + 20, 470, 180], story: [1920, [56, 130, 1024, 1700], 270, 640, 420] };
const FONTS_DIR = path.resolve('assets', 'fonts');
const b64 = (f) => fs.readFileSync(path.join(FONTS_DIR, f)).toString('base64');
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };

const sign = (logo, username) => `${logo ? '<b class="k-slogo"></b>' : ''}<span>@${esc(username)}</span>`;
function pageOf({ kind, slides, style, colors, logo, username, photos }) {
  const tf = fontOf(style, b64), c = colors, [H, safe, top, st, sb] = SIZE[kind];
  const arts = slides.map((s, k) => artScene({ ...s, html: String(s.html || '').replace(/(<div[^>]*class="[^"]*\bk-sign\b[^"]*"[^>]*>)[\s\S]*?<\/div>/g, `$1${sign(logo, username)}</div>`) }, `cx${k}`, photos));
  return `<!doctype html><html><head><meta charset="utf-8">${tf.links}<style>${tf.css}
@font-face{font-family:U;font-weight:600;src:url(data:font/ttf;base64,${b64('Poppins-SemiBold.ttf')})}
@font-face{font-family:U;font-weight:700;src:url(data:font/ttf;base64,${b64('Poppins-Bold.ttf')})}
@font-face{font-family:U;font-weight:800;src:url(data:font/ttf;base64,${b64('Poppins-ExtraBold.ttf')})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
:root{--bg:${c.bg};--ink:${c.ink};--muted:${c.light ? 'color-mix(in srgb,var(--ink) 66%,var(--bg))' : 'color-mix(in srgb,var(--ink) 74%,var(--bg))'};--card:${c.card};--line:color-mix(in srgb,var(--ink) 12%,transparent);--accent:${c.accent};--accent2:${c.accent2};--accent-ink:${c.accentInk || readable(c.accent, c.bg)};--on-accent:${c.onAccent};--grad:${c.grad || 'var(--accent)'};
--title-font:${tf.title};--body-font:${tf.body};--title-weight:${tf.weight};--title-k:${tf.size};--title-ls:${tf.ls};--title-lh:${tf.upper ? 1.2 : 1.08};--title-case:${tf.upper ? 'uppercase' : 'none'}${logo ? `;--logo:url('${logo}')` : ''}}
body{font-family:var(--body-font);font-weight:500;color:var(--ink);background-color:var(--bg)}
.scene{position:absolute;inset:0;display:none;font-size:36px;line-height:1.35;overflow:hidden;background-color:var(--bg);${BACKDROP[style.backdrop] || ''}}.scene.on{display:block}
.scene *{animation:none!important;transition:none!important}
.scene[data-onacc]{background:var(--accent)}
${KIT_CSS}
.k-col{left:${M}px;right:${M}px;top:${top}px;gap:26px}.k-stage{left:${M}px;right:${M}px;top:${st}px;bottom:${sb}px}
.k-title{font-size:calc(92px*var(--title-k))}.k-title.xl{font-size:calc(124px*var(--title-k))}.k-title.md{font-size:calc(74px*var(--title-k))}.k-title.sm{font-size:calc(56px*var(--title-k))}
.k-sub{font-size:40px;line-height:1.4}.k-text{font-weight:500;font-size:42px;line-height:1.45;color:var(--ink)}
.k-sign{position:absolute;left:${M}px;right:${M}px;${kind === 'story' ? 'top:150px' : 'bottom:72px'};display:flex;align-items:center;gap:16px;font-weight:600;font-size:28px;color:var(--ink)}.k-sign.center{justify-content:center}.k-sign.right{justify-content:flex-end}
.scene.custom[data-onacc] .k-sign,.scene.custom[data-onacc] .k-text{color:var(--on-accent)}
.k-sign.top{top:${kind === 'story' ? 150 : 64}px;bottom:auto}
.k-slogo{width:52px;height:52px;border-radius:50%;background:#fff var(--logo) center/cover;flex-shrink:0}
.k-photo.full{position:absolute;inset:0;width:100%;height:100%;border-radius:0}.k-scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.18),rgba(0,0,0,.2) 40%,rgba(0,0,0,.78))}
${lookCss(style, logo, colors)}
${arts.map((a) => a.css).join('\n')}</style></head><body>
${arts.map((a, k) => `<section class="scene custom cx${k}"${a.onAccent ? ' data-onacc="1"' : ''}>${a.html}</section>`).join('\n')}
<script>${LAYOUT_JS}
${tf.load}
const all=[...document.querySelectorAll('.scene')];
window.ready=async()=>{await window.fontsOk;await Promise.all([...document.images].map((i)=>i.decode?.().catch(()=>{})));return true};
window.show=(k)=>{all.forEach((s,i)=>s.classList.toggle('on',i===k));SL.fix(all[k]);return SL.issues(all[k],{safe:${JSON.stringify(safe)},minFont:26,maxTexts:18})};
</script></body></html>`;
}

// the slides without the help of the AI (it is off, or a slide could not be fixed): typographic, aligned, in the look of the brand
// the short texts of a slide that could not be fixed (its cards or list), so the plain one does not lose content
export function itemsOf(s) {
  const flat = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
  const html = String(s.html || '').replace(/<svg[\s\S]*?<\/svg>/gi, ''), from = html.search(/class="[^"]*k-title/); if (from < 0) return [];
  const said = ` ${flat(`${s.title} ${s.text}`)} `, out = [];
  for (const t of html.slice(from).split(/<[^>]+>/).map((x) => x.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/^[^<]*>/, '').trim())) { const f = flat(t); if (f.length > 2 && t.length <= 44 && !said.includes(` ${f} `) && !t.startsWith('@') && !out.some((x) => flat(x) === f)) out.push(t); }
  return out.length >= 2 && out.length <= 6 ? out : [];
}
// top = signature at the top; photo = number of the photo behind the text, when the other slides are photos too
export function plainSlide(s, k, n, center = false, { top = false, photo = -1, items = [] } = {}) {
  const words = clip(s.title, 90), acc = String(s.accent || '').toLowerCase();
  const title = words.split(' ').map((w) => (acc && w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === acc.replace(/[^\p{L}\p{N}]/gu, '') ? `<span class="k-hl">${esc(w)}</span>` : esc(w))).join(' ');
  const size = words.length > 72 ? 'md' : words.length > 42 ? '' : 'xl';
  const cover = k === 0, pic = photo >= 0, last = n > 1 && k === n - 1 && !pic;
  const body = `${pic ? `<img class="k-photo full" data-photo="${photo}"><div class="k-scrim"></div>` : ''}<div class="b"><i class="r"></i><div class="k-title ${size}">${title}</div>${s.text ? `<div class="${cover || last ? 'k-sub big' : 'k-text big'}">${esc(clip(s.text, 260))}</div>` : ''}${items.length ? `<div class="ls">${items.map((x) => `<div class="it"><i data-icon="check"></i><span>${esc(x)}</span></div>`).join('')}</div>` : ''}</div><div class="k-sign${center ? ' center' : ''}${top ? ' top' : ''}"></div>`;
  return { onAccent: last, html: body, css: `.SC .b{position:absolute;left:${M}px;right:${M}px;top:${M}px;bottom:${pic && top ? M : 180}px;display:flex;flex-direction:column;justify-content:${pic ? 'flex-end' : 'center'};gap:36px${center ? ';align-items:center;text-align:center' : ''}}.SC .big{font-size:46px}.SC .ls{display:flex;flex-direction:column;gap:22px;text-align:left;margin-top:8px}.SC .it{display:flex;align-items:center;gap:22px;font-size:42px;font-weight:600;color:${last ? 'var(--on-accent)' : pic ? '#fff' : 'var(--ink)'}}.SC .it i{font-size:44px;color:${last ? 'var(--on-accent)' : pic ? '#fff' : 'var(--accent-ink)'}}.SC .r{display:block;width:110px;height:12px;background:${last ? 'var(--on-accent)' : 'var(--accent)'};margin-bottom:8px}${last ? '.SC .k-hl{color:inherit}.SC .k-sub{color:var(--on-accent)}' : ''}${pic ? '.SC .k-title,.SC .k-text,.SC .k-sub,.SC .k-sign,.SC .k-hl{color:#fff}' : ''}` };
}

// texts of the slides: from the script itself (a carousel script already is a list of slides)
export function slidesOfScript(script) {
  const list = (script.scenes || []).map((c, i) => ({ title: c.screen || (i === 0 ? script.hook : '') || c.say, text: c.screen ? c.say : '', visual: c.shot || '' }));
  const last = list.at(-1), has = last && script.cta && `${last.title} ${last.text}`.toLowerCase().includes(String(script.cta).toLowerCase().slice(0, 18));
  if (script.cta && !has && list.length < 10) list.push({ title: script.cta, text: '', visual: '' });
  return list.slice(0, 10);
}

// design = { style, base, slides:[{ title, text, accent, onAccent, html, css }] }; fix(items) asks the AI to redo the slides with problems
export async function renderCarousel({ kind = 'carousel', design, colors, logo, username, photos = [], dir, fix = null, log = () => {} }) {
  if (!SIZE[kind]) kind = 'carousel';
  const style = cleanStyle(design.style), H = SIZE[kind][0], n = design.slides.length;
  // centred like the rest of the slides when the feed is centred
  const center = style.align ? style.align === 'center' : design.slides.filter((x) => /k-sign[^"]*center/.test(x.html || '')).length > n / 2;
  const many = (re) => design.slides.filter((x) => re.test(x.html || '')).length > n / 2;
  const top = many(/k-sign[^"]*\btop\b/), onPics = photos.length > 0 && many(/k-photo[^"]*\bfull\b/);
  const plainOf = (s, k) => plainSlide(s, k, n, center, { top, photo: onPics ? k % photos.length : -1, items: itemsOf(s) });
  const withBase = (s) => ({ ...s, css: `${design.base || ''}\n${s.css || ''}` });
  // the plain slide needs words; without them the drawn one stays
  const plainOr = (s, k) => { const b = design.slides[k]; return b.title || b.text ? { ...s, ...plainOf(b, k), plain: true } : { ...s, plain: true }; };
  let slides = design.slides.map((s, k) => (s.html ? withBase(s) : { ...s, ...plainOf(s, k), plain: true }));
  const { default: puppeteer } = await import('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, protocolTimeout: 120e3, args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    const draw = async () => {
      await page.goto('about:blank'); // a clean page: setContent alone keeps the old scripts and draws nothing
      await page.setContent(pageOf({ kind, slides, style, colors, logo, username, photos }), { waitUntil: 'load', timeout: 60e3 });
      await page.evaluate(() => window.ready());
      const out = {};
      for (let k = 0; k < n; k++) { const x = await page.evaluate((i) => window.show(i), k); if (x.length) out[k] = x; }
      return out;
    };
    let issues = await draw();
    for (let round = 0; round < 3; round++) {
      const bad = Object.keys(issues).map(Number).filter((k) => !slides[k].plain);
      if (!bad.length) break;
      log(`layout problems: ${JSON.stringify(issues).slice(0, 1200)}`);
      const fixed = fix && round < 2 ? await fix(bad.map((k) => ({ k, slide: design.slides[k], html: slides[k].html, css: slides[k].css, issues: issues[k] }))).catch(() => []) : [];
      // no correction (or two that did not work): the plain slide, always aligned
      slides = slides.map((s, k) => { const i = bad.indexOf(k); if (i < 0) return s; return whole(fixed[i]?.html) ? { ...s, ...fixed[i], html: whole(fixed[i].html), css: `${design.base || ''}\n${fixed[i].css || ''}` } : plainOr(s, k); });
      issues = await draw();
    }
    const files = [];
    for (let k = 0; k < n; k++) {
      await page.evaluate((i) => { window.show(i); }, k);
      const file = path.join(dir, `slide${k + 1}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
      files.push(file);
    }
    return { files, issues, plain: slides.filter((s) => s.plain).length };
  } finally { await browser.close().catch(() => {}); }
}

// the drawing of a slide: an answer cut in the middle does not count, and the signature is never missing
const whole = (h) => { h = typeof h === 'string' ? h.trim() : ''; if (!h.includes('<') || !h.endsWith('>')) return null; return /\bk-sign\b/.test(h) ? h : `${h}<div class="k-sign"></div>`; };
// cleans what the AI sent (any field can be missing or wrong)
export function cleanCarousel(raw, script, kind = 'carousel') {
  const src = slidesOfScript(script);
  const list = (Array.isArray(raw?.slides) ? raw.slides : []).filter((s) => s && (typeof s.html === 'string' || typeof s.title === 'string')).slice(0, 10);
  // slides that did not come (the answer stopped early) are written from the script
  if (kind === 'carousel' && script.format === 'carousel' && list.length && list.length < src.length - 2) list.push(...src.slice(list.length));
  const slides = (list.length ? list : src).map((s, i) => ({ title: clip(s.title || src[i]?.title, 110), text: clip(s.text ?? src[i]?.text, 320), accent: clip(s.accent, 30), onAccent: s.onAccent === true, html: whole(s.html), css: typeof s.css === 'string' ? s.css : '' }));
  return { style: cleanStyle(raw?.style), base: typeof raw?.base === 'string' ? raw.base.slice(0, 20000) : '', slides };
}
