// Motion-design videos (Reels): every scene is an animated HTML composition in the brand look
// (kicker, title with an accent word, an animated element in the middle, captions), recorded frame by frame by Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { LAYOUT_JS, fontOf, cleanStyle, lookCss, BACKDROP } from './layout.js';

const W = 1080, H = 1920, FPS = Number(process.env.VIDEO_FPS) || 24;
const FONTS_DIR = path.resolve('assets', 'fonts');
const ICONS = JSON.parse(fs.readFileSync(path.resolve('assets', 'icons.json'), 'utf8'));
export const VISUALS = ['window', 'checklist', 'ring', 'counter', 'bars', 'compare', 'cards', 'post', 'steps', 'quote', 'icons', 'notify'];
export const ICON_NAMES = Object.keys(ICONS);
// full icon set (Lucide, ISC) and brand logos (Simple Icons, CC0) for the scenes
const LUCIDE = JSON.parse(fs.readFileSync(path.resolve('assets', 'lucide.json'), 'utf8'));
const BRANDS = JSON.parse(fs.readFileSync(path.resolve('assets', 'brands.json'), 'utf8'));
export const BRAND_NAMES = Object.keys(BRANDS);
export const ICON_HINTS = 'check, check-circle-2, x, x-circle, circle-alert, triangle-alert, clock, timer, hourglass, calendar, calendar-check, bell, bell-ring, message-circle, message-square, messages-square, send, mail, phone, phone-call, smartphone, monitor, laptop, globe, link, search, zoom-in, mouse-pointer-2, mouse-pointer-click, hand, thumbs-up, heart, star, eye, eye-off, user, users, user-check, user-x, user-plus, briefcase, building-2, store, shopping-cart, shopping-bag, package, truck, credit-card, wallet, banknote, dollar-sign, receipt, piggy-bank, trending-up, trending-down, chart-bar, chart-line, chart-pie, activity, gauge, target, rocket, zap, sparkles, lightbulb, brain, bot, cpu, database, server, cloud, code, file-text, files, clipboard-check, list-checks, list-todo, layout-dashboard, layers, settings, wrench, cog, lock, shield-check, key, refresh-cw, repeat, rotate-ccw, arrow-right, arrow-up-right, move-right, undo-2, loader, wifi-off, ban, frown, smile, meh, party-popper, trophy, medal, flag, map-pin, navigation, camera, image, video, play, mic, headphones, megaphone, share-2, bookmark, tag, percent, calculator, pen-line, notebook-pen, sticky-note, inbox, filter, sliders-horizontal, workflow, git-branch, handshake, graduation-cap, house, car, plane, coffee, utensils, scissors, stethoscope, dumbbell, shirt, gem, crown, gift';
const lucideOf = (n) => {
  n = String(n || '').toLowerCase().replace(/[_\s]+/g, '-');
  if (LUCIDE[n]) return LUCIDE[n];
  const k = Object.keys(LUCIDE).find((x) => x.startsWith(n) || n.startsWith(x)) || Object.keys(LUCIDE).find((x) => x.includes(n));
  return LUCIDE[k] || LUCIDE.sparkles;
};
const lucideSvg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideOf(n)}</svg>`;
const brandSvg = (n) => { const b = BRANDS[String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '')]; return b ? `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${b.d}"/></svg>` : null; };
const GUESS = [[/whats ?app|zap\b/, 'b:whatsapp'], [/instagram|insta\b|reels|stories/, 'b:instagram'], [/facebook/, 'b:facebook'], [/youtube/, 'b:youtube'], [/tiktok/, 'b:tiktok'], [/google|pesquis/, 'b:google'], [/\bpix\b/, 'b:pix'], [/gmail/, 'b:gmail'], [/telegram/, 'b:telegram'],
  [/mensag|convers|chat|falar|fala com|respond|comenta/, 'message-circle'], [/telefon|ligar|liga[cç]|ligou|\(\d\d\)/, 'phone'], [/e-?mail/, 'mail'], [/or[cç]amento|pre[cç]o|valor|r\$|pagar|pagamento/, 'receipt'],
  [/depoiment|avalia|estrela|review/, 'star'], [/foto|imagem|galeria/, 'image'], [/celular|mobile|telinha|smartphone/, 'smartphone'], [/lent|demor|segundo|tempo|carreg|espera/, 'clock'],
  [/cliente|pessoa|visitant|usu[aá]rio|p[uú]blico|gente|lead/, 'user'], [/equipe|time\b|pessoas/, 'users'], [/venda|compra|carrinho|loja/, 'shopping-cart'], [/lucro|fatur|cresc|resultado|mais vendas/, 'trending-up'],
  [/site|p[aá]gina|web|link|dom[ií]nio/, 'globe'], [/bot[aã]o|clique|clica|toque/, 'mouse-pointer-click'], [/menu|servi[cç]o/, 'layout-dashboard'], [/abandon|velho|antig|desatualiz|2017|2015|2016/, 'calendar'],
  [/erro|quebr|falh|cortad|n[aã]o |nunca|sem |zero/, 'circle-alert'], [/ok\b|pronto|certo|feito|resolv/, 'check'], [/ideia|dica/, 'lightbulb'], [/seguran|proteg/, 'shield-check'], [/autom|rob[oô]|ia\b|intelig/, 'bot']];
const guessMark = (text) => {
  const t = String(text || '').toLowerCase();
  const g = GUESS.find(([re]) => re.test(t));
  const n = g ? g[1] : 'sparkles';
  return n.startsWith('b:') ? `<i class="bx" style="--bc:${brandColor(n.slice(2))}">${brandSvg(n.slice(2))}</i>` : `<i class="ix">${lucideSvg(n)}</i>`;
};
const brandColor = (n) => BRANDS[String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '')]?.c || '#111';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cut = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
const arr = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x != null && x !== '').slice(0, n);
const icon = (n) => `<svg viewBox="0 0 24 24" class="ic">${ICONS[n] || ICONS.sparkle}</svg>`;
const font64 = (file) => fs.readFileSync(path.join(FONTS_DIR, file)).toString('base64');
const hexOk = (h) => /^#[0-9a-f]{6}$/i.test(h || '');
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgbOf(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// ---------- one scene: the animated element in the middle
// d = when the element starts (s, absolute), dur = how long the scene lasts
function visualHtml(v, { d, dur, photos, logo, username, lang }) {
  const type = VISUALS.includes(v?.type) ? v.type : null;
  if (!type) return '';
  const step = (n) => Math.max(0.28, Math.min(0.75, (dur - 1.6) / Math.max(1, n)));
  const at = (x) => `style="--d:${(d + x).toFixed(2)}s"`;
  if (type === 'window') {
    const msgs = arr(v.messages, 4).map((m) => ({ me: m.from === 'user', text: cut(m.text || m, 90) }));
    if (!msgs.length) return '';
    const st = step(msgs.length);
    return `<div class="win card a-pop" ${at(0)}><div class="wbar"><i></i><i></i><i></i><span>${esc(cut(v.title || username, 28))}</span></div>
      <div class="wbody">${msgs.map((m, i) => `<div class="msg ${m.me ? 'me' : 'it'} a-rise" ${at(0.35 + i * st)}>${!m.me && logo ? `<b style="background-image:url('${logo}')"></b>` : ''}<p>${esc(m.text)}</p></div>`).join('')}</div></div>`;
  }
  if (type === 'checklist') {
    const items = arr(v.items, 5).map((x) => cut(x?.title || x?.text || x?.label || x, 42)); const st = step(items.length);
    return `<div class="chk card a-pop" ${at(0)}><div class="chh">${esc(cut(v.title, 30))}</div>
      <ul>${items.map((x, i) => `<li class="a-left" ${at(0.4 + i * st)}><span class="tick a-pop" ${at(0.55 + i * st)}>${icon('check')}</span>${esc(x)}</li>`).join('')}</ul></div>`;
  }
  if (type === 'ring') {
    const val = Math.max(0, Math.min(100, num(v.value, 75))), C = 2 * Math.PI * 230;
    return `<div class="ring a-pop" ${at(0)}><svg viewBox="0 0 520 520"><circle cx="260" cy="260" r="230" class="trk"/><circle cx="260" cy="260" r="230" class="prg a-ring" ${at(0.3)} style="--d:${(d + 0.3).toFixed(2)}s;--c:${C.toFixed(1)};--to:${(C * (1 - val / 100)).toFixed(1)}"/></svg>
      <div class="rin"><small>${esc(cut(v.label, 24))}</small><b data-count="${val}" data-t0="${d + 0.3}" data-dur="1.6" data-suf="${esc(v.suffix ?? '%')}">0</b></div></div>`;
  }
  if (type === 'counter') {
    const val = num(v.value, 100), dec = Math.min(2, Math.max(0, parseInt(v.decimals, 10) || (Number.isInteger(val) ? 0 : 1)));
    return `<div class="cnt"><div class="cbars">${[38, 52, 45, 66, 58, 80, 100].map((h, i) => `<i class="a-grow-y" ${at(0.2 + i * 0.09)} style="--d:${(d + 0.2 + i * 0.09).toFixed(2)}s;height:${h}%"></i>`).join('')}</div>
      <b class="a-pop" ${at(0)} data-count="${val}" data-t0="${d + 0.15}" data-dur="1.5" data-dec="${dec}" data-pre="${esc(v.prefix || '')}" data-suf="${esc(v.suffix || '')}">0</b><p class="a-rise" ${at(0.5)}>${esc(cut(v.label, 46))}</p></div>`;
  }
  if (type === 'bars') {
    const items = arr(v.items, 5).map((x) => ({ l: cut(x.label, 14), v: Math.max(0, num(x.value)) }));
    const max = Math.max(...items.map((x) => x.v), 1), st = step(items.length) * 0.6;
    return `<div class="bars card a-pop" ${at(0)}>${v.title ? `<div class="bt">${esc(cut(v.title, 34))}</div>` : ''}<div class="bw">${items.map((x, i) => `<div class="bc"><span data-count="${x.v}" data-t0="${d + 0.4 + i * st}" data-dur="1.1" data-suf="${esc(v.unit || '')}" data-dec="${Number.isInteger(x.v) ? 0 : 1}">0</span>
      <i class="a-grow-y ${i === items.length - 1 || x.v === max ? 'hi' : ''}" style="--d:${(d + 0.4 + i * st).toFixed(2)}s;height:${Math.max(6, (x.v / max) * 100)}%"></i><em>${esc(x.l)}</em></div>`).join('')}</div></div>`;
  }
  if (type === 'compare') {
    const side = (s, good, x) => `<div class="cmp ${good ? 'good' : 'bad'} card a-${good ? 'right' : 'left'}" ${at(x)}><div class="ch">${esc(cut(s?.title, 18))}</div>
      <ul>${arr(s?.items, 3).map((t, i) => `<li class="a-rise" ${at(x + 0.35 + i * 0.3)}><span>${icon(good ? 'check' : 'x')}</span>${esc(cut(t, 34))}</li>`).join('')}</ul></div>`;
    return `<div class="cmpw">${side(v.left, false, 0)}${side(v.right, true, Math.min(1.6, dur * 0.35))}</div>`;
  }
  if (type === 'cards') {
    const items = arr(v.items, 3);
    return `<div class="stack">${items.map((c, i) => `<div class="sc sc${i} card a-fly${i}" ${at(i * 0.45)}><div class="sh">${esc(cut(c.title, 22))}</div><p>${esc(cut(c.text, 70))}</p></div>`).join('')}</div>`;
  }
  if (type === 'post') {
    const ph = photos.length ? photos[Math.abs(parseInt(v.photo, 10) || 0) % photos.length] : '';
    return `<div class="phone a-pop" ${at(0)}><div class="ph-h">${logo ? `<b style="background-image:url('${logo}')"></b>` : '<b></b>'}<span>${esc(username)}</span></div>
      <div class="ph-img" style="${ph ? `background-image:url('${ph}')` : ''}"><span class="bigheart a-heart" ${at(1.1)}>${icon('heart')}</span></div>
      <div class="ph-a"><span class="lk a-pop" ${at(1.2)}>${icon('heart')}</span>${icon('chat')}${icon('send')}</div>
      <div class="ph-c"><b>${esc(username)}</b> ${esc(cut(v.caption, 60))}</div></div>`;
  }
  if (type === 'steps') {
    const items = arr(v.items, 4).map((x) => cut(x?.title || x?.text || x?.label || x, 40)); const st = step(items.length);
    return `<div class="steps"><i class="line a-grow-y" ${at(0.2)} style="--d:${(d + 0.2).toFixed(2)}s;--dur:${(items.length * st).toFixed(2)}s"></i>${items.map((x, i) => `<div class="stp a-left" ${at(0.2 + i * st)}><b>${i + 1}</b><p>${esc(x)}</p></div>`).join('')}</div>`;
  }
  if (type === 'quote') {
    return `<div class="quote card a-pop" ${at(0)}><span class="qm a-pop" ${at(0.25)}>“</span><p class="a-rise" ${at(0.4)}>${esc(cut(v.text, 120))}</p>${v.author ? `<small class="a-rise" ${at(0.8)}>— ${esc(cut(v.author, 30))}</small>` : ''}</div>`;
  }
  if (type === 'icons') {
    const items = arr(v.items, 4); const st = step(items.length) * 0.7;
    return `<div class="tiles${items.length === 3 ? ' t3' : ''}">${items.map((x, i) => `<div class="tile card a-pop" ${at(i * st)}><span>${icon(x.icon)}</span><p>${esc(cut(x.label, 24))}</p></div>`).join('')}</div>`;
  }
  if (type === 'notify') {
    const items = arr(v.items, 3); const st = step(items.length);
    return `<div class="notes">${items.map((x, i) => `<div class="note a-drop" ${at(i * st)}>${logo ? `<b style="background-image:url('${logo}')"></b>` : `<b>${icon('bell')}</b>`}<div><small>${esc(cut(x.app || username, 22))} · ${lang === 'en' ? 'now' : 'agora'}</small><h4>${esc(cut(x.title, 34))}</h4><p>${esc(cut(x.text, 60))}</p></div></div>`).join('')}</div>`;
  }
  return '';
}

// title with the accent word coloured; words come in one by one (blur → sharp)
function titleHtml(title, accent, d, big, style = {}) {
  const acc = String(accent || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  let t = String(title || '').trim();
  if (style.period && t && !/[.!?…:]$/.test(t)) t += '.';
  return t.split(/\s+/).filter(Boolean).map((w, i) => {
    const on = acc && w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === acc;
    return `<span class="w a-blur${on ? ' acc' : ''}" style="--d:${(d + i * (big ? 0.16 : 0.09)).toFixed(2)}s">${esc(w)}</span>`;
  }).join(' ');
}


export const KIT_CSS = `/* ---------- kit for the scenes drawn by the AI (aligned, polished building blocks) */
.scene.custom{font-family:var(--body-font);color:var(--ink)}
.scene.custom[data-onacc],.scene.custom[data-onacc] .k-title,.scene.custom[data-onacc] .k-sub,.scene.custom[data-onacc] .k-big,.scene.custom[data-onacc] .k-kicker{color:var(--on-accent)}
.scene.custom[data-onacc] .k-card .k-title,.scene.custom[data-onacc] .k-card .k-big,.scene.custom[data-onacc] .k-item,.scene.custom[data-onacc] .k-notif,.scene.custom[data-onacc] .k-pill:not(.acc){color:var(--ink)}
.scene.custom[data-onacc] .k-tape{background:var(--card);color:var(--accent)}.scene.custom[data-onacc] .k-hl{color:var(--on-accent);text-decoration:underline;text-decoration-thickness:.08em;text-underline-offset:.12em}
.scene.custom *{box-sizing:border-box}
.k-col{position:absolute;left:90px;right:90px;top:200px;display:flex;flex-direction:column;gap:28px}
.k-col.center{align-items:center;text-align:center}
.k-stage{position:absolute;left:90px;right:90px;top:520px;bottom:520px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px}
.k-kicker{font-weight:700;font-size:30px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-ink);display:flex;align-items:center;gap:12px}
.k-title{font-family:var(--title-font);font-weight:var(--title-weight);font-size:calc(104px*var(--title-k));line-height:var(--title-lh);letter-spacing:var(--title-ls);text-transform:var(--title-case);text-wrap:balance;color:var(--ink)}
.k-title.xl{font-size:calc(144px*var(--title-k))}.k-title.md{font-size:calc(84px*var(--title-k))}.k-title.sm{font-size:calc(64px*var(--title-k))}
.k-hl{color:var(--accent-ink)}.k-tape{background:var(--accent);color:var(--on-accent);padding:0 .14em;border-radius:10px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.k-sub{font-weight:500;font-size:42px;line-height:1.35;color:var(--muted)}
.k-big{font-family:var(--title-font);font-weight:800;font-size:260px;line-height:.9;letter-spacing:-.05em;color:var(--accent)}
.k-card{background:var(--card);border-radius:36px;padding:38px;box-shadow:0 28px 70px rgba(15,25,50,.13),0 2px 8px rgba(0,0,0,.04);width:100%}
.k-row{display:flex;align-items:center;gap:24px}.k-row>.k-grow{flex:1;min-width:0}
.k-grid2{display:grid;grid-template-columns:1fr 1fr;gap:26px;width:100%}.k-grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:22px;width:100%}
.k-list{display:flex;flex-direction:column;gap:20px;width:100%}
.k-item{display:flex;align-items:center;gap:24px;background:var(--card);border-radius:30px;padding:24px 30px;box-shadow:0 16px 40px rgba(15,25,50,.1);font-weight:600;font-size:38px;color:var(--ink)}
.k-item small{display:block;font-weight:500;font-size:28px;color:var(--muted);margin-top:4px}
.k-ic{width:96px;height:96px;flex-shrink:0;border-radius:28px;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 14%,var(--card));color:var(--accent);font-size:50px}
.k-ic.solid{background:var(--accent);color:var(--on-accent)}.k-ic.ink{background:var(--ink);color:var(--card)}.k-ic.round{border-radius:50%}
.k-ic.sm{width:64px;height:64px;font-size:34px;border-radius:20px}.k-ic.lg{width:160px;height:160px;font-size:84px;border-radius:44px}.k-ic.xl{width:240px;height:240px;font-size:130px;border-radius:64px}
.k-ic.ok{background:#E6F7EE;color:#16A34A}.k-ic.bad{background:#FDECEC;color:#DC2626}.k-ic.warn{background:#FFF4E0;color:#D97706}
.k-pill{display:inline-flex;align-items:center;gap:14px;padding:16px 30px;border-radius:999px;background:var(--card);font-weight:600;font-size:34px;color:var(--ink);box-shadow:0 12px 30px rgba(15,25,50,.1)}
.k-pill.acc{background:var(--accent);color:var(--on-accent)}.k-pill.soft{background:color-mix(in srgb,var(--accent) 12%,var(--card));color:var(--accent);box-shadow:none}
.k-btn{display:inline-flex;align-items:center;justify-content:center;gap:16px;padding:30px 56px;border-radius:999px;background:var(--grad);color:var(--on-accent);font-weight:700;font-size:42px;box-shadow:0 20px 44px color-mix(in srgb,var(--accent) 35%,transparent)}
.k-logo{width:110px;height:110px;border-radius:50%;background:#fff var(--logo,none) center/cover;box-shadow:0 10px 30px rgba(0,0,0,.12);flex-shrink:0}
.k-avatar{width:84px;height:84px;border-radius:50%;flex-shrink:0;display:grid;place-items:center;background:var(--accent);color:var(--on-accent);font-weight:700;font-size:34px}
.k-phone{width:560px;height:1080px;border-radius:84px;background:#0E1116;padding:20px;box-shadow:0 40px 90px rgba(10,15,30,.28);position:relative;flex-shrink:0}
.k-screen{width:100%;height:100%;border-radius:66px;background:var(--bg);overflow:hidden;position:relative;padding:86px 30px 30px;display:flex;flex-direction:column;gap:20px}
.k-phone::after{content:"";position:absolute;top:40px;left:50%;width:150px;height:40px;margin-left:-75px;border-radius:20px;background:#0E1116;z-index:3}
.k-appbar{display:flex;align-items:center;gap:18px;font-weight:700;font-size:34px;color:var(--ink);padding-bottom:14px;border-bottom:2px solid var(--line)}
.k-browser{width:100%;border-radius:32px;background:var(--card);overflow:hidden;box-shadow:0 30px 70px rgba(15,25,50,.15)}
.k-bar{height:78px;display:flex;align-items:center;gap:12px;padding:0 26px;background:color-mix(in srgb,var(--ink) 5%,var(--card));border-bottom:2px solid var(--line)}
.k-bar>i.d{width:18px;height:18px;border-radius:50%;background:#FF5F57;flex-shrink:0}.k-bar>i.d+i.d{background:#FEBC2E}.k-bar>i.d+i.d+i.d{background:#28C840}
.k-url{flex:1;margin-left:14px;height:46px;border-radius:23px;background:var(--card);display:flex;align-items:center;gap:10px;padding:0 20px;font-size:26px;font-weight:500;color:var(--muted)}
.k-page{padding:36px;display:flex;flex-direction:column;gap:22px}
.k-chat{display:flex;flex-direction:column;gap:16px;width:100%}
.k-msg{max-width:80%;padding:22px 28px;border-radius:30px;font-weight:500;font-size:34px;line-height:1.35}
.k-msg.them{align-self:flex-start;background:color-mix(in srgb,var(--ink) 7%,var(--card));color:var(--ink);border-bottom-left-radius:8px}
.k-msg.me{align-self:flex-end;background:var(--accent);color:var(--on-accent);border-bottom-right-radius:8px}
.k-typing{align-self:flex-start;display:flex;gap:10px;padding:26px 30px;border-radius:30px;background:color-mix(in srgb,var(--ink) 7%,var(--card))}.k-typing i{width:16px;height:16px;border-radius:50%;background:var(--muted)}
.k-notif{display:flex;align-items:center;gap:22px;width:100%;padding:26px 30px;border-radius:34px;background:var(--card);box-shadow:0 18px 44px rgba(15,25,50,.13)}
.k-notif b{display:block;font-size:34px;color:var(--ink)}.k-notif small{display:block;font-size:28px;color:var(--muted);margin-top:4px}
.k-track{width:100%;height:28px;border-radius:14px;background:color-mix(in srgb,var(--ink) 8%,var(--card));overflow:hidden}.k-fill{height:100%;border-radius:14px;background:var(--grad);width:0}
.k-tag{display:inline-flex;align-items:center;gap:10px;padding:10px 20px;border-radius:14px;font-weight:700;font-size:28px;background:var(--accent);color:var(--on-accent)}
.ix{display:inline-grid;place-items:center;line-height:0;width:1em;height:1em}.ix svg{width:100%;height:100%}
.bx{display:inline-grid;place-items:center;line-height:0;width:1em;height:1em;color:var(--bc)}.bx svg{width:100%;height:100%}
.k-ic .bx{color:var(--bc)}.k-ic.brand{background:#fff}
.k-photo{overflow:hidden;position:relative}.k-photo img,img.k-photo{width:100%;height:100%;object-fit:cover;display:block}
`;
// the accent colour as TEXT: darker or lighter until it can be read on the background
export function readable(hex, bg, min = 3) {
  const L1 = lum(bg), ok = (h) => { const a = lum(h); return (Math.max(a, L1) + 0.05) / (Math.min(a, L1) + 0.05) >= min; };
  let c = rgbOf(hex), h = hex;
  for (let i = 0; i < 14 && !ok(h); i++) { c = c.map((v) => (L1 > 0.35 ? v * 0.86 : v + (255 - v) * 0.16)); h = `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`; }
  return h;
}

// class names invented by the AI get a prefix, so they never collide with the classes of the engine
// (a card called "bx" used to become a 1em icon box). The documented kit and its modifiers stay as they are.
const KIT_MODS = new Set('solid ink round sm md lg xl ok bad warn acc soft brand them me center d logo ix'.split(' '));
function ownClasses(html, css) {
  const own = new Set();
  const out = html.replace(/(\sclass\s*=\s*)("([^"]*)"|'([^']*)')/gi, (m, pre, q, a, b) => `${pre}"${String(a ?? b).split(/\s+/).filter(Boolean).map((c, i, all) => {
    if (c.startsWith('k-') || KIT_MODS.has(c) || (/^(top|right)$/.test(c) && all.includes('k-sign'))) return c; // place of the signature
    own.add(c); return `z-${c}`;
  }).join(' ')}"`);
  // urls and strings are kept; only .class selectors change
  const st = css.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|\.([a-zA-Z_][\w-]*)/g, (m, c) => (c && own.has(c) ? `.z-${c}` : m));
  return [out, st];
}

// a scene drawn by the AI (HTML + CSS): cleaned and scoped to its own section
// closes what was left open and drops what was never opened: a badly closed scene cannot swallow the next one
const VOID = new Set(['img', 'br', 'hr', 'input', 'source', 'wbr', 'col']);
export function balance(html) {
  const open = [];
  const out = String(html).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'<>])*)(>|$)/g, (m, end, tag, rest, close) => {
    const t = tag.toLowerCase();
    if (!close) return '';
    if (!end) { if (!VOID.has(t) && !/\/\s*$/.test(rest)) open.push(t); else if (!VOID.has(t) && !/^(path|circle|rect|line|polyline|polygon|ellipse|use|stop|image|g|animate|animateTransform)$/i.test(tag)) return `<${tag}${rest.replace(/\/\s*$/, '')}></${tag}>`; return m; }
    const i = open.lastIndexOf(t);
    if (i < 0) return '';
    return open.splice(i).reverse().map((x) => `</${x}>`).join('');
  });
  return out + open.reverse().map((x) => `</${x}>`).join('');
}
// same for the css: a missing brace stays in its own scene
const closeCss = (css) => { let n = 0, out = ''; for (const ch of css) { if (ch === '}' && n === 0) continue; if (ch === '{') n++; if (ch === '}') n--; out += ch; } return out + '}'.repeat(n); };
// every rule only reaches its own scene: "* {}" or ".card {}" written without the root cannot change the others, and body/html rules are dropped
function scopeCss(css, id) {
  css = css.replace(/\/\*[\s\S]*?(\*\/|$)/g, '');
  let out = '', i = 0;
  while (i < css.length) {
    const o = css.indexOf('{', i); if (o < 0) break;
    let n = 1, j = o + 1; for (; j < css.length && n; j++) { if (css[j] === '{') n++; else if (css[j] === '}') n--; }
    const sel = css.slice(i, o).replace(/^[^{}]*;/, '').trim(), body = css.slice(o + 1, j - 1); i = j;
    if (/^@(media|supports|container|layer)/i.test(sel)) { out += `${sel}{${scopeCss(body, id)}}`; continue; }
    if (sel.startsWith('@')) { out += `${sel}{${body}}`; continue; }
    const mine = sel.split(/,(?![^()]*\))/).map((x) => x.trim()).filter((x) => x && !/^(html|body)\b/i.test(x)).map((x) => (x.includes(`.${id}`) ? x : /^:root\b/.test(x) ? `.${id}` : `.${id} ${x}`));
    if (mine.length) out += `${mine.join(',')}{${body}}`;
  }
  return out;
}
export function artScene(a, id, photos = []) {
  let html = String(a?.html || '').slice(0, 60000), css = String(a?.css || '').slice(0, 60000);
  html = html.replace(/<(script|style|iframe|object)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<\/?(script|iframe|object|embed|link|meta|style|base|form)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  [html, css] = ownClasses(html, css);
  // the AI sometimes writes the root (class SC) in the html too: its name is unique, or the style of a scene would leak into the others
  html = html.replace(/\bz-SC(?![\w-])/g, `${id}-root`); css = css.replace(/\.z-SC(?![\w-])/g, `.${id}-root`);
  // tolerate other ways of writing icons: single quotes, self-closing, data-lucide, text left inside
  html = html.replace(/data-(icon|brand|lucide)='([\w-]+)'/g, 'data-$1="$2"').replace(/data-lucide="/g, 'data-icon="')
    .replace(/<i(\s[^>]*?data-(?:icon|brand)="[\w-]+"[^>]*?)\/>/g, '<i$1></i>').replace(/(<i\s[^>]*?data-(?:icon|brand)="[\w-]+"[^>]*>)[^<]*<\/i>/g, '$1</i>');
  // icon or logo asked on any empty element (<span data-icon="x"></span>, <div class="k-ic" data-brand="whatsapp"></div>...)
  html = html.replace(/<(span|div|b|em|strong)\b([^>]*?)\sdata-(icon|brand)="([\w-]+)"([^>]*)>\s*<\/\1>/g, (m, tag, pre, kind, n, rest) => `<${tag}${pre}${rest}><i data-${kind}="${n}"></i></${tag}>`);
  // <i class="big" data-icon="x">: the class goes after the icon, or it would hide the size rules of the icon
  html = html.replace(/<i(\s[^>]*?)?\s(class="[^"]*")([^>]*?)\s(data-(?:icon|brand)="[\w-]+")/g, '<i$1$3 $4 $2');
  html = html.replace(/<i\s+([^>]*?)data-icon="([\w-]+)"([^>]*)>\s*<\/i>/g, (m, pre, n, rest) => `<i ${pre}class="ix"${rest.replace(/class="([^"]*)"/, (q, c) => `data-c="${c}"`)}>${lucideSvg(n)}</i>`)
    .replace(/<i\s+([^>]*?)data-brand="([\w-]+)"([^>]*)>\s*<\/i>/g, (m, pre, n, rest) => { const svg = brandSvg(n); return svg ? `<i ${pre}class="bx" style="--bc:${brandColor(n)}"${rest.replace(/class="([^"]*)"/, (q, c) => `data-c="${c}"`)}>${svg}</i>` : `<i ${pre}class="ix"${rest}>${lucideSvg('globe')}</i>`; })
    .replace(/<i ([^>]*?)class="(ix|bx)"([^>]*?)data-c="([^"]*)"/g, '<i $1class="$2 $4"$3');
  // empty icon tiles / avatars: fill with the icon or logo that matches the text next to them
  html = html.replace(/<(span|div|i|b)(\s[^>]*?class="[^"]*\bk-(ic|avatar)\b[^"]*"[^>]*)>\s*<\/\1>([\s\S]{0,220})/g, (m, tag, attrs, kind, after) => {
    const near = after.replace(/<[^>]+>/g, ' ');
    return `<${tag}${attrs}>${kind === 'avatar' ? `<i class="ix">${lucideSvg('user')}</i>` : guessMark(near)}</${tag}>${after}`;
  });
  html = html.replace(/<img\b([^>]*?)\sdata-photo=["']?(\d)["']?([^>]*)>/g, (m, pre, i, rest) => (photos[+i] ? `<img data-ph src="${photos[+i]}"${`${pre}${rest}`.replace(/\s(src|srcset)\s*=\s*("[^"]*"|'[^']*')/gi, '')}>` : ''));
  html = html.replace(/\s(src|href|srcset|xlink:href)\s*=\s*("|')(?!data:)[^"']*\2/gi, '');
  css = css.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*['"]?(?!data:)[^)]*\)/gi, 'none').replace(/<\/?style[^>]*>/gi, '').replace(/expression\s*\(/gi, '');
  const fix = (x) => x.replace(/\.SC\b/g, `.${id}`).replace(/\bSC-/g, `${id}-`);
  return { html: balance(fix(html)), css: scopeCss(closeCss(fix(css)), id), onAccent: !!a?.onAccent };
}

export function pageHtml({ scenes, cta, style = {}, colors, logo, username, photos, lang, words }) {
  // the word being said must stand out in the captions: a dark red over black looks dimmer than the white around it, so it gets a line under it instead
  const L = (h) => { const c = [1, 3, 5].map((k) => parseInt(String(h).slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const capInk = /^#[0-9a-f]{6}$/i.test(colors.accentInk || '') && ratio(colors.accentInk, colors.bg) >= 4 ? colors.accentInk : colors.ink;
  style = cleanStyle(style);
  const tf = fontOf(style, font64);
  const dark = colors.light === false;
  const weight = tf.weight, tape = style.highlight === 'tape';
  const A = colors.accent, onA = lum(A) > 0.45 ? '#111' : '#fff';
  const [r, g, b] = rgbOf(A);
  const A2 = colors.accent2 || A, ink = colors.ink || (dark ? '#F5F6F8' : '#121417'), mut = dark ? 'rgba(255,255,255,.62)' : 'rgba(17,17,17,.55)';
  const bg = colors.bg || (dark ? colors.dark : '#F3F1EE'), card = colors.card || (dark ? '#1B1E25' : '#FFFFFF'), line = dark ? 'rgba(255,255,255,.1)' : 'rgba(17,17,17,.08)';
  const grad = colors.grad || A;
  const arts = [];
  const flat = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
  const saidIn = (a, b) => flat((words || []).filter((w) => w.s >= a - 0.05 && w.s < b - 0.05).map((w) => w.w).join(' '));
  const body = scenes.map((s, k) => {
    if (s.art) {
      const id = `cx${k}`, a = artScene(s.art, id, photos);
      arts.push(a.css);
      return `<section class="scene custom ${id}" data-s="${s.at}" data-e="${s.at + s.dur}"${a.onAccent ? ' data-onacc="1"' : ''}>${a.onAccent ? '<div class="cxbg"></div>' : ''}${a.html}</section>`;
    }
    const vis = visualHtml(s.visual, { d: s.at + 0.45, dur: s.dur, photos, logo, username, lang });
    const big = s.hook || !vis; // nothing to draw: the title fills the scene
    const mute = big && saidIn(s.at, s.at + s.dur) === flat(s.title); // the big title is the sentence being said: no caption repeating it
    return `<section class="sc-${k} scene${big ? ' big' : ''}" data-s="${s.at}" data-e="${s.at + s.dur}"${mute ? ' data-mute="1"' : ''}>
      <div class="head">${big && !s.hook && k ? `<div class="bigic a-pop" style="--d:${(s.at + 0.05).toFixed(2)}s">${guessMark(s.title)}</div>` : ''}${s.kicker ? `<div class="kick a-rise" style="--d:${s.at.toFixed(2)}s">${esc(cut(s.kicker, 34))}</div>` : ''}
      <h1 class="${big ? 'xl' : ''}">${titleHtml(s.title, s.accent, s.at + 0.1, big, style)}</h1></div>
      <div class="vz"><div class="float">${vis}</div></div></section>`;
  }).join('');
  // the closing title already says the sentence: no caption repeating it below
  const spoken = cta ? flat((words || []).filter((w) => w.s >= cta.at - 0.15).map((w) => w.w).join(' ')) : '';
  const same = !!cta && (!spoken || spoken === flat(cta.title));
  const end = cta ? `<section class="scene endc${same ? '' : ' capt'}" data-s="${cta.at}" data-e="${cta.at + cta.dur}"><div class="ebg" style="--d:${cta.at.toFixed(2)}s"></div>
      ${logo ? `<div class="elogo a-pop" style="--d:${(cta.at + 0.1).toFixed(2)}s;background-image:url('${logo}')"><i class="ering" style="--d:${(cta.at + 0.45).toFixed(2)}s"></i><i class="ering r2" style="--d:${(cta.at + 0.85).toFixed(2)}s"></i></div>` : ''}
      <h1 class="xl">${titleHtml(cta.title, cta.accent, cta.at + 0.35, true, style)}</h1>
      <div class="eu a-rise" style="--d:${(cta.at + 0.8).toFixed(2)}s">@${esc(username)}</div>
      <div class="fol a-pop" style="--d:${(cta.at + 1.1).toFixed(2)}s"><span class="f1">${lang === 'en' ? 'Follow' : 'Seguir'}</span><span class="f2">${icon('check')}${lang === 'en' ? 'Following' : 'Seguindo'}</span><i class="cur">${'<svg viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>'}</i></div></section>` : '';
  const total = cta ? cta.at + cta.dur : scenes.length ? scenes[scenes.length - 1].at + scenes[scenes.length - 1].dur : 1;
  return `<!doctype html><html><head><meta charset="utf-8">${tf.links}<style>
${tf.css}
@font-face{font-family:U;font-weight:600;src:url(data:font/ttf;base64,${font64('Poppins-SemiBold.ttf')})}
@font-face{font-family:U;font-weight:700;src:url(data:font/ttf;base64,${font64('Poppins-Bold.ttf')})}
@font-face{font-family:U;font-weight:800;src:url(data:font/ttf;base64,${font64('Poppins-ExtraBold.ttf')})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
:root{--bg:${bg};--ink:${ink};--muted:${mut};--card:${card};--line:${line};--accent:${A};--accent2:${A2};--on-accent:${onA};--grad:${grad};--accent-ink:${colors.accentInk || readable(A, bg)};--title-font:${tf.title};--body-font:${tf.body};--title-weight:${weight};--title-k:${tf.size};--title-ls:${tf.ls};--title-lh:${tf.upper ? 1.2 : 1.06};--title-case:${tf.upper ? 'uppercase' : 'none'}${logo ? `;--logo:url('${logo}')` : ''}}
body{font-family:var(--body-font);font-weight:600;color:${ink};background-color:${bg};--e:cubic-bezier(.2,.85,.25,1)}
.bgx{position:absolute;inset:0;overflow:hidden}
.bgx i{position:absolute;border-radius:50%;animation:drift 14s ease-in-out infinite alternate}
.bgx i:nth-child(1){width:1500px;height:1500px;left:-650px;top:-560px;background:radial-gradient(circle,rgba(${r},${g},${b},${dark ? 0.42 : 0.16}) 0,transparent 68%)}
.bgx i:nth-child(2){width:1400px;height:1400px;right:-640px;bottom:-500px;background:radial-gradient(circle,rgba(${r},${g},${b},${dark ? 0.3 : 0.11}) 0,transparent 68%);animation-duration:18s}
.bgx i:nth-child(3){width:1200px;height:1200px;left:-60px;top:400px;background:radial-gradient(circle,${dark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.9)'} 0,transparent 66%);animation-duration:11s}
.vig{display:none}
@keyframes drift{to{transform:translate(120px,80px) scale(1.15)}}
.scene{position:absolute;inset:0;opacity:0;display:none}
.head{position:absolute;left:90px;right:90px;top:230px}
.kick{font-weight:700;font-size:34px;letter-spacing:3px;text-transform:uppercase;color:var(--accent-ink);margin-bottom:22px}
h1{font-family:var(--title-font);font-weight:${weight};font-size:${Math.round(96 * tf.size)}px;line-height:var(--title-lh);letter-spacing:${tf.ls};text-wrap:balance;${tf.upper ? 'text-transform:uppercase;' : ''}color:${ink}}
h1 .w{display:inline-block}
h1 .acc{color:${tape ? colors.onAccent : 'var(--accent-ink)'}}${tape ? `h1 .acc{background:${A};padding:0 .14em;margin:0 -.04em;border-radius:6px;box-decoration-break:clone}` : ''}
.big .head{top:560px;text-align:center}.big h1,h1.xl{font-size:${Math.round(124 * tf.size)}px}
.big .vz{top:1060px}.bigic{width:190px;height:190px;margin:0 auto 54px;display:grid;place-items:center;font-size:96px;border-radius:${{ square: 10, round: 95 }[style.corners] ?? 52}px;background:${A};color:${onA}}.bigic .bx{color:${onA}}.big .bigic+.kick{margin-top:0}
.vz{position:absolute;left:0;right:0;top:600px;height:780px;display:grid;place-items:center}
.float{animation:float 5s ease-in-out infinite alternate;display:grid;place-items:center;width:100%}
@keyframes float{from{transform:translateY(-10px)}to{transform:translateY(10px)}}
.card{background:${card};border-radius:40px;box-shadow:0 40px 90px rgba(${dark ? '0,0,0,.45' : '30,25,20,.16'}),0 4px 14px rgba(0,0,0,.05)}
.ic{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
/* animations (all seeked frame by frame) */
.a-rise{animation:rise .7s var(--e) var(--d) both}@keyframes rise{from{opacity:0;transform:translateY(40px)}}
.a-pop{animation:pop .75s cubic-bezier(.3,1.5,.5,1) var(--d) both}@keyframes pop{from{opacity:0;transform:scale(.6)}}
.a-blur{animation:blur .8s var(--e) var(--d) both}@keyframes blur{from{opacity:0;filter:blur(18px);transform:translateY(24px)}}
.a-left{animation:left .7s var(--e) var(--d) both}@keyframes left{from{opacity:0;transform:translateX(-80px)}}
.a-right{animation:right .8s var(--e) var(--d) both}@keyframes right{from{opacity:0;transform:translateX(120px)}}
.a-drop{animation:drop .7s cubic-bezier(.3,1.3,.5,1) var(--d) both}@keyframes drop{from{opacity:0;transform:translateY(-140px) scale(.92)}}
.a-grow-y{transform-origin:bottom;animation:gy var(--dur,.9s) var(--e) var(--d) both}@keyframes gy{from{transform:scaleY(0)}}
.a-ring{animation:ringk 1.6s var(--e) var(--d) both}@keyframes ringk{from{stroke-dashoffset:var(--c)}to{stroke-dashoffset:var(--to)}}
.a-heart{animation:heart 1.1s ease var(--d) both}@keyframes heart{0%{opacity:0;transform:scale(.2)}25%{opacity:1;transform:scale(1.15)}45%{transform:scale(.95)}75%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.1)}}
.a-fly0{animation:f0 .9s var(--e) var(--d) both}@keyframes f0{from{opacity:0;transform:translateX(-120px)}}
.a-fly1{animation:f1 .9s var(--e) var(--d) both}@keyframes f1{from{opacity:0;transform:translateX(120px)}}
.a-fly2{animation:f2 .9s var(--e) var(--d) both}@keyframes f2{from{opacity:0;transform:translateX(-120px)}}
/* window */
.win{width:900px;overflow:hidden}
.wbar{display:flex;align-items:center;gap:12px;padding:26px 30px;border-bottom:2px solid ${line};position:relative}
.wbar i{width:20px;height:20px;border-radius:50%;background:#FF5F57}.wbar i:nth-child(2){background:#FEBC2E}.wbar i:nth-child(3){background:#28C840}
.wbar span{position:absolute;left:0;right:0;text-align:center;font-size:28px;color:${mut};font-weight:600}
.wbody{padding:36px 34px 44px;display:flex;flex-direction:column;gap:24px;min-height:360px}
.msg{display:flex;gap:16px;align-items:flex-end;max-width:84%}.msg p{font-size:36px;line-height:1.3;padding:22px 28px;border-radius:28px}
.msg.me{align-self:flex-end}.msg.me p{background:rgba(${r},${g},${b},.13);color:${dark ? '#fff' : A};border-bottom-right-radius:8px;font-weight:700}
.msg.it p{background:${dark ? 'rgba(255,255,255,.07)' : '#F2F1EF'};border-bottom-left-radius:8px}
.msg b{width:62px;height:62px;border-radius:50%;background:#ddd center/cover;flex-shrink:0}
/* checklist */
.chk{width:900px;overflow:hidden}
.chh{background:${grad};color:${onA};font-weight:800;font-size:42px;padding:34px 44px}
.chk ul{list-style:none;padding:26px 44px 40px}.chk li{display:flex;align-items:center;gap:22px;font-size:38px;padding:16px 0;border-bottom:2px solid ${line}}.chk li:last-child{border:0}
.tick{width:52px;height:52px;border-radius:50%;background:${grad};color:${onA};display:grid;place-items:center;font-size:32px;flex-shrink:0}
/* ring */
.ring{position:relative;width:600px;height:600px}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:34;stroke-linecap:round}.trk{stroke:${line}}.prg{stroke:${A};stroke-dasharray:var(--c);stroke-dashoffset:var(--c)}
.rin{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.rin small{font-size:34px;color:${mut};font-weight:600}.rin b{font-family:var(--title-font);font-size:170px;line-height:1;letter-spacing:-4px}
/* counter */
.cnt{position:relative;width:900px;height:620px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.cbars{position:absolute;inset:60px 60px 0;display:flex;align-items:flex-end;gap:22px;opacity:.16}.cbars i{flex:1;background:${A};border-radius:18px 18px 0 0}
.cnt b{position:relative;font-family:var(--title-font);font-size:230px;line-height:1;color:${A};letter-spacing:-6px}
.cnt p{position:relative;font-size:44px;font-weight:700;margin-top:24px;text-align:center;max-width:820px}
/* bars */
.bars{width:880px;padding:44px 50px 36px}.bt{font-size:38px;font-weight:800;margin-bottom:24px}
.bw{display:flex;align-items:flex-end;gap:30px;height:500px}
.bc{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:12px}
.bc span{font-size:36px;font-weight:800}.bc i{width:100%;border-radius:20px 20px 8px 8px;background:${dark ? 'rgba(255,255,255,.16)' : '#E4E1DC'}}.bc i.hi{background:linear-gradient(180deg,${A2},${A})}
.bc em{font-style:normal;font-size:28px;color:${mut};text-align:center;white-space:nowrap}
/* compare */
.cmpw{display:flex;gap:28px;width:900px;align-items:stretch}
.cmp{flex:1;padding:46px 38px 50px}.cmp.bad{opacity:.92}.cmp.good{outline:6px solid ${A}}
.ch{font-weight:800;font-size:50px;margin-bottom:28px}.cmp.good .ch{color:${A}}
.cmp ul{list-style:none;display:flex;flex-direction:column;gap:26px}.cmp li{display:flex;gap:16px;font-size:38px;line-height:1.25}
.cmp li span{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font-size:30px;flex-shrink:0;background:${dark ? 'rgba(255,255,255,.1)' : '#EFEDEA'};color:${mut}}
.cmp.good li span{background:${A};color:${onA}}
/* cards */
.stack{width:900px;display:flex;flex-direction:column;gap:24px}
.sc{padding:34px 40px;border-left:12px solid ${A}}
.sc .sh{font-weight:800;font-size:42px;margin-bottom:8px}.sc p{font-size:34px;line-height:1.35;color:${mut}}
/* phone */
.phone{width:540px;background:${card};border-radius:56px;padding:22px;box-shadow:0 40px 100px rgba(0,0,0,.25);border:10px solid ${dark ? '#2A2E36' : '#111'}}
.ph-h{display:flex;align-items:center;gap:16px;padding:6px 6px 18px;font-size:28px;font-weight:700}.ph-h b{width:58px;height:58px;border-radius:50%;background:#ccc center/cover;border:3px solid ${A}}
.ph-img{position:relative;height:500px;border-radius:20px;background:linear-gradient(135deg,${A},${colors.dark}) center/cover;display:grid;place-items:center}
.bigheart{font-size:220px;color:#fff;filter:drop-shadow(0 10px 30px rgba(0,0,0,.3))}.bigheart .ic{fill:#fff;stroke:none}
.ph-a{display:flex;gap:26px;font-size:50px;padding:20px 6px 8px}.lk{color:#FF3040}.lk .ic{fill:#FF3040;stroke:#FF3040}
.ph-l{font-size:28px;font-weight:700;padding:0 6px}.ph-c{font-size:26px;padding:8px 6px;color:${mut};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ph-c b{color:${ink}}
/* steps */
.steps{position:relative;width:860px;display:flex;flex-direction:column;gap:40px;padding-left:10px}
.steps .line{position:absolute;left:52px;top:40px;bottom:40px;width:8px;border-radius:4px;background:rgba(${r},${g},${b},.3);transform-origin:top}
.stp{position:relative;display:flex;align-items:center;gap:34px}.stp b{width:92px;height:92px;border-radius:50%;background:${A};color:${onA};display:grid;place-items:center;font-size:46px;font-weight:800;flex-shrink:0;box-shadow:0 0 0 12px ${bg}}
.stp p{font-size:42px;font-weight:700;line-height:1.2;background:${card};padding:26px 34px;border-radius:28px;box-shadow:0 20px 50px rgba(0,0,0,.08);flex:1}
/* quote */
.quote{width:880px;padding:70px 64px 60px;position:relative}.qm{position:absolute;top:-70px;left:50px;font-family:var(--title-font);font-size:260px;line-height:1;color:${A}}
.quote p{font-size:50px;line-height:1.3;font-weight:700}.quote small{display:block;margin-top:30px;font-size:32px;color:${mut}}
/* icon tiles */
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:30px;width:860px}.tiles.t3{grid-template-columns:repeat(3,1fr)}
.tile{padding:40px 30px;display:flex;flex-direction:column;align-items:center;gap:22px;text-align:center}
.tile span{width:130px;height:130px;border-radius:38px;background:rgba(${r},${g},${b},.14);color:${A};display:grid;place-items:center;font-size:70px}
.tile p{font-size:34px;font-weight:700;line-height:1.2}
/* notifications */
.notes{width:900px;display:flex;flex-direction:column;gap:22px}
.note{display:flex;gap:24px;align-items:center;padding:28px 32px;border-radius:38px;background:${dark ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.88)'};box-shadow:0 24px 60px rgba(0,0,0,.12)}
.note>b{width:96px;height:96px;border-radius:24px;background:${A} center/cover;color:${onA};display:grid;place-items:center;font-size:48px;flex-shrink:0}
.note small{font-size:26px;color:${mut}}.note h4{font-size:36px;font-weight:800;margin:2px 0}.note p{font-size:30px;color:${mut}}
/* end */
.endc{flex-direction:column;align-items:center;justify-content:center;gap:46px;text-align:center;padding:0 90px}
.elogo{width:300px;height:300px;border-radius:50%;background:#fff center/cover;box-shadow:0 30px 80px rgba(0,0,0,.2);border:10px solid ${card};outline:6px solid ${A}}
.eu{font-size:44px;font-weight:700;color:${mut}}
.fol{position:relative;background:${grad};color:${onA};font-weight:800;font-size:46px;border-radius:999px;padding:30px 90px;display:grid}
.fol span{grid-area:1/1;display:flex;align-items:center;gap:14px;justify-content:center}.f2{opacity:0}
.cur{position:absolute;width:90px;height:90px;right:-40px;bottom:-60px}.cur svg{width:100%;height:100%}
/* captions */
.scene.gone [data-fg]{visibility:hidden!important}.scene.gone [data-fg] *{visibility:hidden!important}
#cap{position:absolute;left:70px;right:70px;top:1500px;text-align:center;font-weight:800;font-size:60px;line-height:1.2;color:${ink};min-height:80px}
#cap .on{color:${capInk}}${capInk === ink ? '#cap .on{text-decoration:underline;text-decoration-thickness:4px;text-underline-offset:10px}' : ''}#cap.onacc,#cap.onacc .on{color:${onA}}#cap.onacc .on,#cap.free .on{text-decoration:underline;text-decoration-thickness:5px;text-underline-offset:10px}#cap.free,#cap.free .on{color:rgb(var(--cc))}#cap.free{text-shadow:0 0 8px rgba(var(--cs),.7),0 0 30px rgba(var(--cs),.6)}
.scene.custom{overflow:hidden}

${KIT_CSS}
${lookCss(style, logo, colors)}
${BACKDROP[style.backdrop] ? `body{${BACKDROP[style.backdrop]}}` : ''}${style.backdrop === 'glow' ? '' : '.bgx{display:none}'}
.cxbg{position:absolute;inset:0;background:${grad}}
.scene.custom .logo{background:#fff var(--logo,none) center/cover;border-radius:50%}
.scene.custom .ix{display:inline-grid;place-items:center;line-height:0}.scene.custom .ix svg{width:1em;height:1em}
.scene.custom img[data-ph]{object-fit:cover;display:block}
.ebg{position:absolute;inset:0;background:${grad};animation:ewipe .9s var(--e) var(--d) both}@keyframes ewipe{from{clip-path:circle(0% at 50% 38%)}to{clip-path:circle(150% at 50% 38%)}}
.endc.capt{padding-bottom:470px}.endc>*:not(.ebg){position:relative}
.ering{position:absolute;inset:0;border-radius:50%;border:6px solid ${onA};opacity:0;animation:ering 1.6s ease-out var(--d) 2 both}.ering.r2{animation-iteration-count:1}
@keyframes ering{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.3)}}
.endc h1,.endc h1 .acc{color:${onA}}.endc h1 .acc{background:rgba(255,255,255,${tape ? '.22' : '0'})}
.endc .eu{color:${onA};opacity:.9;background:rgba(255,255,255,.16);padding:14px 34px;border-radius:999px}
.endc .fol{background:#fff;color:${readable(A, '#FFFFFF', 3.5)};box-shadow:0 20px 50px rgba(0,0,0,.18)}
.endc .elogo{outline-color:rgba(255,255,255,.55)}
.ft{position:absolute;left:0;right:0;bottom:120px;display:flex;justify-content:center;align-items:center;gap:16px;font-size:30px;font-weight:700;color:${mut}}
.ft b{width:54px;height:54px;border-radius:50%;background:#ccc center/cover}
${arts.join('\n')}
</style></head><body>
<div class="bgx"><i></i><i></i><i></i></div><div class="vig"></div>
${body}${end}
<div id="cap"></div><i id="tickpx" style="position:absolute;left:0;top:0;width:1px;height:1px"></i>
<div class="ft" id="ft">${logo ? `<b style="background-image:url('${logo}')"></b>` : ''}@${esc(username)}</div>
<script>${LAYOUT_JS}
const WORDS=${JSON.stringify(words)};const TOTAL=${total};
const chunks=[];{let cur=[];WORDS.forEach((w,i)=>{cur.push(w);const len=cur.map(x=>x.w).join(' ').length,gap=WORDS[i+1]?WORDS[i+1].s-w.e:9;if(cur.length>=4||len>=22||/[.,!?;:…]$/.test(w.w)||gap>0.45){chunks.push(cur);cur=[]}});if(cur.length)chunks.push(cur)}
const fmt=(n,dec)=>n.toLocaleString('${lang === 'en' ? 'en-US' : 'pt-BR'}',{minimumFractionDigits:dec,maximumFractionDigits:dec});
const ease=x=>1-Math.pow(1-x,3);
const scenes=[...document.querySelectorAll('.scene')],counts=[...document.querySelectorAll('[data-count]')],cap=document.getElementById('cap'),ft=document.getElementById('ft');
let lastCap='';const BASE=new Map();
counts.forEach(el=>{const sc=el.closest('.scene.custom');if(sc)el.dataset.t0=(+(el.dataset.t0||0))+(+sc.dataset.s)});
const tickpx=document.getElementById('tickpx');let tk=0;
${tf.load}
window.seek=(t)=>{
  tickpx.style.background=(tk++%2)?'rgba(0,0,0,.01)':'rgba(0,0,0,.02)';
  scenes.forEach((s,i)=>{const a=+s.dataset.s,e=+s.dataset.e,fi=0.3,fo=0.3;let o=0,y=0;
    // a scene that fills the screen waits under the next one (no flash of the background between two photos)
    const nx=scenes[i+1],hold=!!s.dataset.full&&!!nx&&(!!nx.dataset.full||nx.classList.contains('endc'));
    if(t>=a-0.01&&t<(hold?e+fi:e)){o=i?Math.min(1,(t-a)/fi+0.02):1;s.classList.toggle('gone',t>=e);const out=(e-t)/fo;if(!hold&&out<1&&nx){o=Math.min(o,out);y=s.dataset.full?0:(1-out)*-40}}
    s.style.display=o>0?(s.classList.contains('endc')?'flex':'block'):'none';if(o<=0)return;s.style.opacity=o;s.style.transform=y?'translateY('+y+'px)':'';
    if(s.classList.contains('endc')){const on=t>a+1.9;s.querySelector('.f1').style.opacity=on?0:1;s.querySelector('.f2').style.opacity=on?1:0;const c=s.querySelector('.cur');const p=Math.max(0,Math.min(1,(t-a-1.2)/0.6));c.style.transform='translate('+(1-ease(p))*160+'px,'+(1-ease(p))*160+'px) scale('+(t>a+1.8&&t<a+2.0?0.85:1)+')';c.style.opacity=t>a+1.2?1:0}
  });
  document.getAnimations().forEach(a=>{a.pause();const el=a.effect&&a.effect.target;let b=0;if(el){if(BASE.has(el))b=BASE.get(el);else{const sc=el.closest&&el.closest('.scene.custom');b=sc?+sc.dataset.s:0;BASE.set(el,b)}}a.currentTime=Math.max(0,t-b)*1000});
  const curS=scenes.find(s=>t>=+s.dataset.s&&t<+s.dataset.e);ft.style.color=(curS&&curS.dataset.ftc)||'';cap.classList.toggle('onacc',!!(curS&&(curS.dataset.onacc||curS.classList.contains('endc'))));
  const cc=curS&&curS.dataset.cap||'';cap.classList.toggle('free',!!cc);if(cc){cap.style.setProperty('--cc',cc);cap.style.setProperty('--cs',cc[0]==='2'?'0,0,0':'255,255,255')}
  counts.forEach(el=>{const to=+el.dataset.count,t0=+el.dataset.t0,du=+(el.dataset.dur||1.4),dec=+(el.dataset.dec||0);const p=Math.max(0,Math.min(1,(t-t0)/du));el.textContent=(el.dataset.pre||'')+fmt(to*ease(p),dec)+(el.dataset.suf||'')});
  const ch=chunks.find(c=>t>=c[0].s-0.05&&t<(c[c.length-1].e+0.35));let h='';
  if(ch){h=ch.map(w=>'<span class="'+(t>=w.s-0.03&&t<w.e+0.05?'on':'')+'">'+w.w.replace(/[<>&]/g,'')+'</span>').join(' ')}
  if(curS&&curS.dataset.mute)h='';
  if(h!==lastCap){cap.innerHTML=h;lastCap=h}
  const endS=document.querySelector('.endc');ft.style.opacity=endS&&t>=+endS.dataset.s?0:1;cap.style.opacity=endS&&(t>=+endS.dataset.s+0.2&&!ch||t>=+endS.dataset.s-0.05&&!endS.classList.contains('capt'))?0:1;
};
// before the first frame: fonts loaded and every text readable on what is behind it
const fills=(s)=>[s,...s.querySelectorAll('*')].some(m=>{const b=m.getBoundingClientRect();if(b.width<innerWidth*.98||b.height<innerHeight*.98)return false;const c=getComputedStyle(m);if(m!==s&&+c.opacity<.98)return false;return m.tagName==='IMG'||c.backgroundColor.startsWith('rgb(')||/gradient/.test(c.backgroundImage)&&!/rgba|transparent/.test(c.backgroundImage)});
// texts and cards of a full screen scene: they leave at once, only its picture stays under the next scene
const big=(m)=>{const b=m.getBoundingClientRect();return b.width>=innerWidth*.98&&b.height>=innerHeight*.98};
const front=(n)=>{for(const m of n.children){if(m.tagName==='STYLE')continue;const inside=[...m.querySelectorAll('*')].some(big);if(inside)front(m);else if(!big(m))m.dataset.fg='1'}};
window.ready=async()=>{await window.fontsOk;for(const s of scenes){if(!s.classList.contains('custom'))continue;window.seek(+s.dataset.e-0.35);try{SL.fix(s);if(fills(s)){s.dataset.full='1';front(s)}if(ft)s.dataset.ftc=s.dataset.onacc?'${onA}':SL.tone(ft);if(!s.dataset.onacc){cap.classList.remove('free','onacc');cap.textContent='legenda da cena';const q=SL.capTone(cap,'${capInk}');if(q)s.dataset.cap=q;cap.textContent='';lastCap=''}}catch(e){console.log('FIXERR',e.message)}}window.seek(0);return true};
</script></body></html>`;
}

// renders the HTML timeline to an mp4 (video only).
// A dedicated Chrome with begin-frame control draws exactly one frame per request (about 40% faster than screenshots).
// one browser records the frames [from, to) of the page into an mp4
async function recordPart(html, from, to, out, tick) {
  const { default: puppeteer } = await import('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, protocolTimeout: 120e3,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--deterministic-mode', '--enable-begin-frame-control', '--disable-gpu', '--run-all-compositor-stages-before-draw'] });
  const ff = spawn(process.env.FFMPEG_BIN || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '';
  ff.stderr.on('data', (c) => { err = (err + c).slice(-2000); });
  const done = new Promise((ok, ko) => { ff.on('close', (c) => (c ? ko(new Error(`ffmpeg failed (${c}) ${err}`)) : ok())); ff.on('error', ko); });
  try {
    const page = (await browser.pages())[0] || await browser.newPage();
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load', timeout: 60e3 });
    await page.evaluate(() => window.ready());
    const cdp = await page.createCDPSession();
    await cdp.send('HeadlessExperimental.enable').catch(() => {});
    let last = null;
    for (let f = from; f < to; f++) {
      await page.evaluate((t) => window.seek(t), f / FPS);
      let buf = null;
      for (let k = 0; k < 4 && !buf; k++) {
        const r = await cdp.send('HeadlessExperimental.beginFrame', { screenshot: { format: 'jpeg', quality: 88 } }).catch(() => ({}));
        if (r.screenshotData) buf = Buffer.from(r.screenshotData, 'base64');
      }
      if (!buf) buf = last; // nothing changed on screen: repeat the last frame
      if (!buf) throw new Error('The video renderer did not draw the first frame.');
      last = buf;
      if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
      tick();
    }
    ff.stdin.end();
    await done;
  } catch (e) { ff.stdin.destroy(); ff.kill('SIGKILL'); throw e; } finally { await browser.close().catch(() => {}); }
}

// the frames are split between browsers working at the same time, then joined without re-encoding
async function recordPage(html, total, out, onProgress = () => {}) {
  const frames = Math.ceil(total * FPS);
  const n = Math.max(1, Math.min(4, Number(process.env.VIDEO_PARTS) || 2, Math.floor(frames / (FPS * 4)) || 1));
  let made = 0;
  const tick = () => { made++; if (made % FPS === 0) onProgress(made / frames); };
  if (n === 1) return recordPart(html, 0, frames, out, tick);
  const cut = (k) => Math.round((frames * k) / n);
  const parts = Array.from({ length: n }, (_, k) => `${out}.part${k}.mp4`);
  try {
    await Promise.all(parts.map((p, k) => recordPart(html, cut(k), cut(k + 1), p, tick)));
    const list = `${out}.parts.txt`;
    await fs.promises.writeFile(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
    await new Promise((ok, ko) => {
      const c = spawn(process.env.FFMPEG_BIN || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { stdio: ['ignore', 'ignore', 'pipe'] });
      let e = ''; c.stderr.on('data', (d) => { e = (e + d).slice(-1000); });
      c.on('close', (code) => (code ? ko(new Error(`ffmpeg join failed (${code}) ${e}`)) : ok())); c.on('error', ko);
    });
    await fs.promises.rm(list, { force: true });
  } finally { await Promise.all(parts.map((p) => fs.promises.rm(p, { force: true }))); }
}

// looks at the end of every scene the AI drew and lists layout problems (text over text, cut, outside the margins, clutter)
export async function checkScenes({ design, timing, colors, logo, username, photos = [], lang = 'pt' }) {
  const scenes = design.scenes.map((x, k) => ({ ...x, at: timing[k].at, dur: timing[k].dur }));
  const html = pageHtml({ scenes, cta: null, style: design.style, colors, logo, username, photos, lang, words: [] });
  const { default: puppeteer } = await import('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, protocolTimeout: 120e3, args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
  const out = {};
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load', timeout: 60e3 });
    await page.evaluate(() => window.ready());
    for (const [k, x] of scenes.entries()) {
      if (!x.art) continue;
      const where = () => page.evaluate((k) => { const o = {}; for (const el of document.querySelectorAll(`.cx${k} *`)) if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { const r = el.getBoundingClientRect(); o[el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)] = [r.left, r.top]; } return o; }, k);
      // a text on its way in or out of the screen is not badly placed
      const leaving = (i, p1, p2) => { const n = /^text "(.*)" goes outside/.exec(i)?.[1], a = p1[n], b = p2[n]; return !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 5; };
      await page.evaluate((t) => window.seek(t), x.at + x.dur - 0.5);
      const before = await where();
      await page.evaluate((t) => window.seek(t), x.at + x.dur - 0.25);
      const after = await where();
      const all = await page.evaluate((k) => { const sc = document.querySelector('.cx' + k); return sc ? SL.issues(sc, { safe: [50, 110, 1030, 1430], minFont: 26, motion: true }) : []; }, k);
      const issues = all.filter((i) => !leaving(i, before, after));
      // in the middle of the scene too: something that covers a text and stays there (seen twice, 0.3 s apart) is not an animation passing by
      for (const f of [0.3, 0.5, 0.7]) {
        const look = async (t) => { await page.evaluate((v) => window.seek(v), t); return page.evaluate((k) => { const sc = document.querySelector('.cx' + k); return sc ? SL.issues(sc, { safe: [50, 110, 1030, 1430], minFont: 26, motion: true }) : []; }, k); };
        const still = (i) => /overlaps text|is on top of|covers the text|outside the safe area|cannot be read/.test(i);
        const one = (await look(x.at + x.dur * f)).filter(still);
        if (!one.length) continue;
        const p1 = await where();
        const two = await look(x.at + x.dur * f + 0.3);
        const p2 = await where();
        for (const i of one) if (two.includes(i) && !issues.includes(i) && !leaving(i, p1, p2)) issues.push(`${i} (at ${(x.dur * f).toFixed(1)}s of the scene)`);
      }
      await page.evaluate((t) => window.seek(t), x.at + 0.45);
      const shown = await page.evaluate((k) => { const sc = document.querySelector('.cx' + k); if (!sc) return 1; return [...sc.querySelectorAll('*')].filter((el) => { if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false; let p = el; while (p && p !== sc) { const c = getComputedStyle(p); if (+c.opacity < 0.3 || c.visibility === 'hidden') return false; p = p.parentElement; } const r = el.getBoundingClientRect(); return r.width > 2; }).length; }, k);
      if (!shown) issues.push('the scene starts EMPTY: the title must be visible within the first 0.3s');
      if (issues.length) out[k] = issues;
    }
  } finally { await browser.close().catch(() => {}); }
  return out;
}

// a sentence shortened to a headline that still makes sense: whole first sentence, else up to a comma, else without a loose word at the end ("a sua", "de", "que")
const LOOSE = /^(a|o|as|os|um|uma|de|do|da|dos|das|e|ou|em|no|na|nos|nas|que|se|com|por|para|pra|pro|ao|à|às|aos|seu|sua|seus|suas|meu|minha|nosso|nossa|mais|muito|sem|como|quando|antes|depois|ainda|só|onde|qual|the|of|to|and|your|with|for|in|on|el|la|los|las|y|en|tu|su|con)$/i;
export function headline(text, words = 9, chars = 60) {
  const t = String(text || '').replace(/\s+/g, ' ').trim(), fits = (x) => x.split(' ').length <= words && x.length <= chars;
  if (fits(t)) return t;
  const one = (t.match(/^.+?[.!?…]+(?=\s|$)/) || [t])[0].trim();
  if (fits(one) && one.split(' ').length > 2) return one;
  if (one.split(' ').length <= 2 && t.length > one.length + 8) return headline(t.slice(one.length), words, chars);
  const parts = one.split(/(?<=[,:;])\s|\s[–—-]\s/); let part = '';
  for (const x of parts) { const n = part ? `${part} ${x}` : x; if (!fits(n)) break; part = n; }
  if (part.split(' ').length > 2) return part.replace(/[,:;]+$/, '');
  const w = one.split(' ').slice(0, words); while (w.length > 2 && (w.join(' ').length > chars || LOOSE.test(w[w.length - 1].replace(/[^\p{L}]/gu, '')))) w.pop();
  return w.join(' ').replace(/[,:;]+$/, '');
}
// design = { theme, scenes: [{ hook?, kicker, title, accent, visual }], cta: { title, accent } }
// timing = [{ at, dur }] for each scene + the CTA (last); words = captions [{ w, s, e }]
export async function renderMotion({ design, timing, words, colors, logo, username, photos = [], lang = 'pt', out, onProgress }) {
  const scenes = design.scenes.map((s, k) => ({ ...s, at: timing[k].at, dur: timing[k].dur }));
  const c = timing[design.scenes.length];
  const cta = c ? { ...design.cta, at: c.at, dur: c.dur } : null;
  const total = c ? c.at + c.dur : scenes.at(-1).at + scenes.at(-1).dur;
  const html = pageHtml({ scenes, cta, style: design.style, colors, logo, username, photos, lang, words });
  await recordPage(html, total, out, onProgress);
  return { total, html };
}

// cleans what the AI sent (any field can be missing or wrong)
export function cleanDesign(raw, script) {
  const src = (script?.scenes || []).filter((s) => s.say || s.screen);
  const given = (Array.isArray(raw?.scenes) ? raw.scenes : []).filter((s) => s && typeof s === 'object');
  const list = given.length * 2 >= src.length && given.length ? given : src.map((s, i) => ({ say: s.say, title: s.screen || s.say, hook: i === 0 }));
  const scenes = list.slice(0, 16).map((s, i) => {
    const v = s.visual && VISUALS.includes(s.visual.type) ? s.visual : null;
    const title = headline(s.title || src[i]?.screen || src[i]?.say || '', 9, 62);
    return { hook: i === 0 && (s.hook !== false) && !v, say: cut(s.say || src[i]?.say || title, 400), kicker: cut(s.kicker, 34), title, accent: cut(s.accent, 30), visual: v };
  }).filter((s) => s.title || s.say);
  const ctaT = headline(raw?.cta?.title || script?.cta || '', 10, 60);
  const st = raw?.style || {};
  const style = cleanStyle(st, raw?.font);
  return { look: cut(raw?.look, 400), style, scenes, cta: { title: ctaT, accent: cut(raw?.cta?.accent, 30), say: cut(raw?.cta?.say || script?.cta || '', 200) } };
}
