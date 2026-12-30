// Video engine for the content agent.
// - editVideo: recorded clips -> cuts pauses and mistakes, karaoke captions, punch-in zooms, hook title, end card with logo, music.
// - motionVideo: a script -> motion-design video (animated scenes in the brand look, AI or uploaded narration).
// Tools: ffmpeg + libass (video), faster-whisper (speech, lib/transcribe.py), Chrome via puppeteer (cards).
import { spawn } from 'node:child_process';
import { renderMotion, checkScenes } from './motion.js';
import { hfVoice, hfTTS } from './higgsfield.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { drawCaptions, BAND } from './captions.js';
import { cleanStyle } from './layout.js';

const W = 1080, H = 1920, FPS = 30;
const TR = 0.4; // crossfade between scenes (s)
const END = 2.6; // end card (s)
const ffmpeg = () => process.env.FFMPEG_BIN || 'ffmpeg';
const ffprobe = () => process.env.FFPROBE_BIN || 'ffprobe';
export class VideoError extends Error {}
const fail = (m) => { throw new VideoError(m); };

function run(bin, args, { timeout = 25 * 60e3 } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (c) => { out += c; });
    p.stderr.on('data', (c) => { err = (err + c).slice(-6000); });
    const t = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.on('error', (e) => { clearTimeout(t); reject(new VideoError(`${path.basename(bin)} is not available: ${e.message}`)); });
    p.on('close', (code) => { clearTimeout(t); code === 0 ? resolve(out) : reject(Object.assign(new VideoError(`${path.basename(bin)} failed (${code})`), { detail: err.split('\n').slice(-12).join('\n') })); });
  });
}
const ff = (args) => run(ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

export async function probe(file) {
  const j = JSON.parse(await run(ffprobe(), ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', file]));
  const types = (j.streams || []).map((s) => s.codec_type);
  return { duration: Number(j.format?.duration) || 0, hasVideo: types.includes('video'), hasAudio: types.includes('audio') };
}

export async function transcribe(file, lang) {
  const py = process.env.WHISPER_PY || 'python3';
  const out = await run(py, [path.resolve('lib', 'transcribe.py'), file, lang || ''], { timeout: 30 * 60e3 })
    .catch((e) => { throw new VideoError(`Could not listen to the audio (Whisper). ${(e.detail || e.message).split('\n').filter(Boolean).pop() || ''}`); });
  const j = JSON.parse(out.trim().split('\n').pop());
  return { words: (j.words || []).filter((w) => w.e > w.s), duration: j.duration, lang: j.lang };
}

// ---------- narration by AI (Kokoro, lib/tts.py)
// voices of the AI narration: a Kokoro voice + its pace (mood)
// [id, kokoro voice, speed, name, gender, mood]
export const VOICES = {
  pt: [['dora_animada', 'pf_dora', 1.06, 'Dora', 'female', 'animated'], ['alex_animado', 'pm_alex', 1.05, 'Alex', 'male', 'animated'],
    ['dora_calma', 'pf_dora', 0.96, 'Dora', 'female', 'calm'], ['santa_grave', 'pm_santa', 1.02, 'Davi', 'male', 'deep']],
  en: [['heart_animated', 'af_heart', 1.12, 'Heart', 'female', 'animated'], ['michael_animated', 'am_michael', 1.1, 'Michael', 'male', 'animated'],
    ['bella_calm', 'af_bella', 1.0, 'Bella', 'female', 'calm'], ['adam_deep', 'am_adam', 1.02, 'Adam', 'male', 'deep']],
  es: [['dora_es', 'ef_dora', 1.12, 'Dora', 'female', 'animated'], ['alex_es', 'em_alex', 1.1, 'Alex', 'male', 'animated']],
};
const TTS_LANG = { pt: 'pt-br', en: 'en-us', es: 'es' };
const voiceOf = (id) => { for (const l of Object.keys(VOICES)) { const v = VOICES[l].find((x) => x[0] === id); if (v) return { lang: l, kokoro: v[1], speed: v[2] }; } return null; };
export const voiceLang = (id) => (hfVoice(id) ? 'any' : voiceOf(id)?.lang || null);
// one audio file for all the texts + where each text starts and ends
const normW = (w) => String(w).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
// numbers written as words, so the voice never improvises ("Sinal 5" → "Sinal cinco", 2017 → "dois mil e dezessete")
const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const T = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ptNum(n) {
  if (n < 20) return U[n];
  if (n < 100) return T[Math.floor(n / 10)] + (n % 10 ? ' e ' + U[n % 10] : '');
  if (n === 100) return 'cem';
  if (n < 1000) return C[Math.floor(n / 100)] + (n % 100 ? ' e ' + ptNum(n % 100) : '');
  if (n < 1000000) { const k = Math.floor(n / 1000), r = n % 1000; return (k === 1 ? 'mil' : ptNum(k) + ' mil') + (r ? (r < 100 || r % 100 === 0 ? ' e ' : ' ') + ptNum(r) : ''); }
  if (n < 1e9) { const k = Math.floor(n / 1e6), r = n % 1e6; return `${ptNum(k)} ${k === 1 ? 'milhão' : 'milhões'}${r ? (r < 100 || r % 1000 === 0 ? ' e ' : ', ') + ptNum(r) : ''}`; }
  return String(n);
}
const ORD = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono'], ORD10 = ['', 'décimo', 'vigésimo', 'trigésimo', 'quadragésimo', 'quinquagésimo'];
const ordinal = (n, fem) => { const t = [ORD10[Math.floor(n / 10)], ORD[n % 10]].filter(Boolean).join(' '); return n && n < 60 ? (fem ? t.replace(/o\b/g, 'a') : t) : ''; };
const ptHour = (h) => ({ 1: 'uma', 2: 'duas', 21: 'vinte e uma', 22: 'vinte e duas' }[Number(h)] || ptNum(Number(h)));
// "2 pessoas" is "duas pessoas", "200 vagas" is "duzentas vagas"; "2 dias", "2 sistemas" stay as they are
const isFem = (w) => /(?:as|a|ções|ção|sões|são|dades|dade|vezes|vez|gens|gem|mulheres|mulher|flores|noites|noite|tardes|tarde|fotos|foto|redes|rede|peles|pele)$/i.test(w || '') && !/^(?:dias?|sofás?|mapas?|planetas?|a|as|da|das|na|nas|para|pra|toda|todas|cada)$|(?:emas?|omas?|amas?|istas?)$/i.test(w || '');
const femNum = (t) => t.replace(/\bdois\b/g, 'duas').replace(/\bum\b/g, 'uma').replace(/entos\b/g, 'entas');
const MONTH = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const UNIT = { kg: ['quilo', 'quilos'], g: ['grama', 'gramas'], mg: ['miligrama', 'miligramas'], km: ['quilômetro', 'quilômetros'], m: ['metro', 'metros'], cm: ['centímetro', 'centímetros'], mm: ['milímetro', 'milímetros'], ml: ['mililitro', 'mililitros'], l: ['litro', 'litros'], min: ['minuto', 'minutos'], seg: ['segundo', 'segundos'], 'm²': ['metro quadrado', 'metros quadrados'], m2: ['metro quadrado', 'metros quadrados'], kcal: ['quilocaloria', 'quilocalorias'], gb: ['giga', 'gigas'], mb: ['mega', 'megas'] };
const DAY = { seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', 'sáb': 'sábado', sab: 'sábado', dom: 'domingo' };
const ABBR = [[/\bDr\.\s?/g, 'Doutor '], [/\bDra\.\s?/g, 'Doutora '], [/\bSr\.\s?/g, 'Senhor '], [/\bSra\.\s?/g, 'Senhora '], [/\bProf\.\s?/g, 'Professor '], [/\bProfa\.\s?/g, 'Professora '], [/\bAv\.\s?/g, 'Avenida '], [/\bR\.\s(?=\p{Lu})/gu, 'Rua '], [/\b[Tt]el\.:?\s?/g, 'telefone '], [/\b[Ee]x\.:\s?/g, 'por exemplo, '], [/\bobs\.:\s?/gi, 'observação: '], [/\betc\b\.?/gi, 'etcétera'], [/\bn[º°]\s?(?=\d)/gi, 'número ']];
const digits = (d) => [...d].map((c) => U[Number(c)]).join(' ');
const decimal = (a, b) => `${ptNum(Number(a))} vírgula ${/^0/.test(b) ? digits(b) : ptNum(Number(b))}`;
export function spokenPt(text) {
  let t = String(text || '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '');
  // addresses of the internet and phones come first: they have dots and numbers of their own
  t = t.replace(/\b(?:https?:\/\/)?(?:www\.)?([a-z0-9][\w-]*(?:\.[\w-]+)*?)\.(com\.br|net\.br|org\.br|com|net|org|app|io)\b(?:\/[\w\-/]*)?/gi, (m, a, b) => `${a.replace(/[._-]+/g, ' ')} ponto ${b.toLowerCase().replace('.', ' ponto ').replace(/\bbr$/, 'bê érre')}`)
    .replace(/@([\w.]*\w)/g, (m, a) => a.replace(/[._]+/g, ' ')).replace(/#(?=[\p{L}\d])/gu, '').replace(/\s&\s/g, ' e ')
    .replace(/(?:\(?\b(\d{2})\)?\s?)?\b(\d{4,5})-(\d{4})\b/g, (m, a, b, c) => [a, b, c].filter(Boolean).map(digits).join(', '));
  t = t.replace(/\b(\d{5})-(\d{3})\b/g, (m, a, b) => `${digits(a)}, ${digits(b)}`) // CEP
    .replace(/(\d\s?h(?:\d{2})?|\b\d{1,3})\s?[-–]\s?(?=\d{1,3}(?!\d|[.,/-]\d))/g, '$1 a ') // 10-15 minutes, 8h-18h
    .replace(/\b(\d+)-(?=[A-Z]\b)/g, '$1 ').replace(/\b1\/2\b/g, 'meia').replace(/\b(\d{1,2})\.(\d{1,2})\b(?![.\d])/g, (m, a, b) => `${ptNum(Number(a))} ponto ${ptNum(Number(b))}`);
  for (const [re, to] of ABBR) t = t.replace(re, to);
  t = t.replace(/(?<![\p{L}])(seg|ter|qua|qui|sex|s[áa]b|dom)\.?(\s+(?:a|à|e|até)\s+)(seg|ter|qua|qui|sex|s[áa]b|dom)\b\.?(?!\p{L})/giu, (m, a, b, c) => DAY[a.toLowerCase()] + b + DAY[c.toLowerCase()])
    .replace(/\b(\d{1,3}(?:\.\d{3})+)(?!\d)/g, (m) => m.replace(/\./g, '')) // 1.250 is one number
    .replace(/\b24\/7\b/g, 'vinte e quatro horas por dia, todos os dias')
    .replace(/\b(\d{1,2})\/(\d{2})(?:\/(\d{2,4}))?\b/g, (m, d, mo, y) => (Number(mo) >= 1 && Number(mo) <= 12 && Number(d) >= 1 && Number(d) <= 31 && !(d === mo && !y && /10/.test(d)) ? `${Number(d) === 1 ? 'primeiro' : ptNum(Number(d))} de ${MONTH[Number(mo)]}${y ? ` de ${ptNum(y.length === 2 ? 2000 + Number(y) : Number(y))}` : ''}` : m))
    .replace(/\b(\d+)(?:,(\d))?\/(\d{1,2})\b/g, (m, a, b, c) => `${b ? decimal(a, b) : ptNum(Number(a))} de ${ptNum(Number(c))}`) // 4,9/5
    .replace(/\b(\d{1,2})\s?h\s?(\d{2})\b/g, (m, h, x) => `${ptHour(h)} e ${ptNum(Number(x))}`).replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (m, h, x) => ptHour(h) + (Number(x) ? ` e ${ptNum(Number(x))}` : ' horas'))
    .replace(/\b(\d{1,2})\s?h(?:oras)?\b/g, (m, h) => `${ptHour(h)} ${Number(h) === 1 ? 'hora' : 'horas'}`)
    .replace(/\b(\d{1,2})\s?([ºª°])/g, (m, n, g) => ordinal(Number(n), g === 'ª') || m)
    .replace(/R\$\s?(\d+)(?:,(\d+))?\s(mil|milhão|milhões|bilhão|bilhões)\b/g, (m, a, b, u) => `${b ? decimal(a, b) : ptNum(Number(a))} ${u}${u === 'mil' ? '' : ' de'} reais`)
    .replace(/R\$\s?(\d+),(\d{2})\b/g, (m, r, c) => [Number(r) || !Number(c) ? `${ptNum(Number(r))} ${Number(r) === 1 ? 'real' : 'reais'}` : '', Number(c) ? `${ptNum(Number(c))} ${Number(c) === 1 ? 'centavo' : 'centavos'}` : ''].filter(Boolean).join(' e '))
    .replace(/R\$\s?(\d+)/g, (m, d) => `${ptNum(Number(d))} ${Number(d) === 1 ? 'real' : 'reais'}`)
    .replace(/\b(\d+)\s?x\s?(\d+)\b/gi, (m, a, b) => `${ptNum(Number(a))} por ${ptNum(Number(b))}`)
    .replace(/\b(\d+)\s?x(?![\p{L}\d])/giu, (m, d) => `${femNum(ptNum(Number(d)))} ${Number(d) === 1 ? 'vez' : 'vezes'}`)
    .replace(/\b(\d+)(?:,(\d+))?\s?(kg|mg|km|cm|mm|ml|min|seg|m²|m2|kcal|gb|mb|g|m|l)(?![\p{L}\d²])/giu, (m, a, b, u) => `${b ? decimal(a, b) : ptNum(Number(a))} ${UNIT[u.toLowerCase()][Number(a) < 2 ? 0 : 1]}`)
    .replace(/\b(\d+),(\d+)\b/g, (m, a, b) => decimal(a, b))
    .replace(/(\d+|vírgula [a-zê ]+?)\s?%/g, (m, d) => `${/^\d/.test(d) ? ptNum(Number(d)) : d} por cento`)
    .replace(/(^|[^\d\-()\/.,:])\+(?=\d)/g, '$1mais de ');
  t = t.replace(/(milhão|milhões|bilhão|bilhões) (reais)\b/g, '$1 de $2');
  return t.replace(/(^|[^\d\-()\/.,:])(\d{1,9})(?![\d\-\/)]|[.,:]\d)(?=(?:\s+([\p{L}]+))?)/gu, (m, pre, d, next) => pre + (isFem(next) ? femNum(ptNum(Number(d))) : ptNum(Number(d))));
}
// initials are read letter by letter when they have no vowel (CRM, CNPJ, SMS)
const LETTER = { B: 'bê', C: 'cê', D: 'dê', F: 'éfe', G: 'gê', H: 'agá', J: 'jóta', K: 'cá', L: 'éle', M: 'ême', N: 'êne', P: 'pê', Q: 'quê', R: 'érre', S: 'ésse', T: 'tê', V: 'vê', W: 'dábliu', X: 'xis', Y: 'ípsilon', Z: 'zê' };
const letters = (t) => t.replace(/(?<![\p{L}\d])[BCDFGHJKLMNPQRSTVWXYZ]{2,5}(?![\p{L}\d])/gu, (m) => [...m].map((c) => LETTER[c]).join(' '));
// English words of the business, spelled the way a Brazilian says them (only for the voice; captions keep the script)
const SAY_PT = [[/(?<![\p{L}\d])(?:software houses?)(?![\p{L}\d])/giu, 'sófituer ráuzi'], [/(?<![\p{L}\d])(?:softwares?)(?![\p{L}\d])/giu, 'sófituer'], [/(?<![\p{L}\d])(?:landing pages)(?![\p{L}\d])/giu, 'lênding peidjis'], [/(?<![\p{L}\d])(?:landing page)(?![\p{L}\d])/giu, 'lênding peidji'], [/(?<![\p{L}\d])(?:leads)(?![\p{L}\d])/giu, 'lídis'], [/(?<![\p{L}\d])(?:lead)(?![\p{L}\d])/giu, 'lídi'], [/(?<![\p{L}\d])(?:whats ?app)(?![\p{L}\d])/giu, 'uóts ápi'], [/(?<![\p{L}\d])(?:instagram)(?![\p{L}\d])/giu, 'instagrã'], [/(?<![\p{L}\d])(?:stories)(?![\p{L}\d])/giu, 'istóris'], [/(?<![\p{L}\d])(?:story)(?![\p{L}\d])/giu, 'istóri'], [/(?<![\p{L}\d])(?:posts)(?![\p{L}\d])/giu, 'pôstis'], [/(?<![\p{L}\d])(?:post)(?![\p{L}\d])/giu, 'pôsti'], [/(?<![\p{L}\d])(?:e-?commerces?)(?![\p{L}\d])/giu, 'icomérci'], [/(?<![\p{L}\d])(?:feedbacks?)(?![\p{L}\d])/giu, 'fíd béqui'], [/(?<![\p{L}\d])(?:designers?)(?![\p{L}\d])/giu, 'dizáiner'], [/(?<![\p{L}\d])(?:design)(?![\p{L}\d])/giu, 'dizáin'], [/(?<![\p{L}\d])(?:briefings?)(?![\p{L}\d])/giu, 'brífin'], [/(?<![\p{L}\d])(?:workshops?)(?![\p{L}\d])/giu, 'uôrk chópi'], [/(?<![\p{L}\d])(?:networking)(?![\p{L}\d])/giu, 'nét uôrkin'], [/(?<![\p{L}\d])(?:cashback)(?![\p{L}\d])/giu, 'quéch béqui'], [/(?<![\p{L}\d])(?:coach(?:es)?)(?![\p{L}\d])/giu, 'côutch'], [/(?<![\p{L}\d])(?:mindset)(?![\p{L}\d])/giu, 'máindi séti'], [/(?<![\p{L}\d])(?:make)(?![\p{L}\d])/giu, 'mêiqui'], [/(?<![\p{L}\d])(?:skincare)(?![\p{L}\d])/giu, 'iskín quér'], [/(?<![\p{L}\d])(?:peelings?)(?![\p{L}\d])/giu, 'pílin'], [/(?<![\p{L}\d])(?:hamb[uú]rgueres|burgers)(?![\p{L}\d])/giu, 'rambúrgueres'], [/(?<![\p{L}\d])(?:burger)(?![\p{L}\d])/giu, 'búrguer'], [/(?<![\p{L}\d])(?:milk-?shakes?)(?![\p{L}\d])/giu, 'milque chêique'], [/(?<![\p{L}\d])(?:cupcakes?)(?![\p{L}\d])/giu, 'câpi quêiqui'], [/(?<![\p{L}\d])(?:cookies)(?![\p{L}\d])/giu, 'cúquis'], [/(?<![\p{L}\d])(?:cookie)(?![\p{L}\d])/giu, 'cúqui'], [/(?<![\p{L}\d])(?:streaming)(?![\p{L}\d])/giu, 'istrímin'], [/(?<![\p{L}\d])(?:deadline)(?![\p{L}\d])/giu, 'dédi láin'], [/(?<![\p{L}\d])(?:follow-?up)(?![\p{L}\d])/giu, 'fólou ápi'], [/(?<![\p{L}\d])(?:smartphones?)(?![\p{L}\d])/giu, 'ismárti fôni'], [/(?<![\p{L}\d])(?:crossfit)(?![\p{L}\d])/giu, 'cróssi fíti'], [/(?<![\p{L}\d])(?:check-?list)(?![\p{L}\d])/giu, 'tchéqui lísti'], [/(?<![\p{L}\d])(?:insights?)(?![\p{L}\d])/giu, 'insáiti'], [/(?<![\p{L}\d])(?:copy)(?![\p{L}\d])/giu, 'cópi'], [/(?<![\p{L}\d])(?:budget)(?![\p{L}\d])/giu, 'bâdjeti'], [/(?<![\p{L}\d])(?:tickets?)(?![\p{L}\d])/giu, 'tíqueti'], [/(?<![\p{L}\d])(?:IA)(?![\p{L}\d])/gu, 'i á']];
const MORE_PT = Object.entries({ jeans: 'djíns', botox: 'bótocs', 'black friday': 'bléqui fráidei', 'drive-?thru': 'dráivi tru', delivery: 'delíveri', 'personal trainers?': 'pêrsonal trêiner', personal: 'pêrsonal', hiit: 'ríti', 'chatbots?': 'tchéti bóti' , apps: 'épis', app: 'épi', reels: 'ríus', reel: 'ríu', likes: 'láiquis', like: 'láiqui', 'hashtags?': 'réchi tégui', 'pet ?shops?': 'péti chópi', 'happy hour': 'répi áuer', 'fast ?food': 'fésti fúdi', 'startups?': 'istartápi', 'dashboards?': 'déchi bórdi', 'home office': 'rômi ófici', 'freelancers?': 'fri lâncer', smash: 'isméchi', cheddar: 'tchédar', bacon: 'bêicon', 'layouts?': 'lei áuti', 'backups?': 'béqui ápi', 'notebooks?': 'nôti búqui', google: 'gúgou', facebook: 'fêici búqui', youtube: 'iú túbi', 'tik ?tok': 'tíqui tóqui', off: 'ófi', b2b: 'bi tu bi', seo: 'ésse é ó', ux: 'u xis', 'kpis?': 'cá pê í' }).map(([k, v]) => [new RegExp(`(?<![\\p{L}\\d])(?:${k})(?![\\p{L}\\d])`, 'giu'), v]);
export const sayPt = (text) => letters([...SAY_PT, ...MORE_PT].reduce((t, [re, to]) => t.replace(re, to), spokenPt(String(text || '').replace(/\bB2B\b/gi, 'bi tu bi'))));
// Higgsfield voice: one audio per text, joined with short pauses (same output as Kokoro)
async function hfSpeak({ texts, voice, out, lang }) {
  const dir = path.dirname(out), list = texts.map((t) => String(t || '').replace(/\s+/g, ' ').trim()).map((t) => (lang === 'pt' ? spokenPt(t) : t));
  const said = list.filter(Boolean);
  const urls = await hfTTS(said, hfVoice(voice).hf);
  // listen to every line and redo (once, steadier) the ones where the voice said other words ("suo site", "sinale")
  if (lang && process.env.TTS_CHECK !== '0') {
    try {
      const bad = [];
      for (const [i, u] of urls.entries()) {
        const f = path.join(dir, `chk${i}.wav`);
        await ff(['-i', u, '-ar', '16000', '-ac', '1', f]);
        const heard = (await transcribe(f, lang)).words.map((w) => normW(w.w)).filter(Boolean);
        const want = said[i].split(/\s+/).map(normW).filter(Boolean);
        const miss = want.filter((w) => w.length <= 7 && !heard.includes(w)).length;
        if (miss >= 1 || Math.abs(heard.length - want.length) >= 2) bad.push(i);
      }
      if (bad.length && bad.length <= Math.ceil(said.length / 2)) {
        console.log('[video] redoing voice lines', bad.map((i) => i + 1).join(','));
        const again = await hfTTS(bad.map((i) => said[i]), hfVoice(voice).hf, { steady: true }).catch(() => null);
        if (again) bad.forEach((i, j) => { urls[i] = again[j]; });
      }
    } catch (e) { console.error('[video] voice check failed:', e.message); }
  }
  const gap = path.join(dir, 'gap.wav');
  await ff(['-f', 'lavfi', '-t', '0.18', '-i', 'anullsrc=r=48000:cl=mono', '-c:a', 'pcm_s16le', gap]);
  const parts = [], segments = [];
  let t = 0, k = 0;
  for (const text of list) {
    if (!text) { segments.push({ s: t, e: t }); continue; }
    const f = path.join(dir, `tts${k}.wav`);
    await ff(['-i', urls[k], '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', f]);
    k++;
    const d = (await probe(f)).duration;
    segments.push({ s: t, e: t + d });
    parts.push(f, gap); t += d + 0.18;
  }
  fs.writeFileSync(path.join(dir, 'tts.txt'), parts.map((x) => `file '${x}'`).join('\n'));
  await ff(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'tts.txt'), '-c', 'copy', out]);
  return { duration: t, segments };
}
export async function speak({ texts, voice, out, lang }) {
  if (hfVoice(voice)) {
    // the chosen voice or nothing: retry once, then stop with a clear message (never a different voice)
    for (let i = 0; i < 2; i++) {
      try { return await hfSpeak({ texts, voice, out, lang }); } catch (e) { console.error(`[video] Higgsfield voice failed (try ${i + 1}):`, e.message); }
    }
    throw new VideoError('The voice you chose could not be generated right now. Click Try again in a few minutes.');
  }
  return kokoroSpeak({ texts, voice, out });
}
function kokoroSpeak({ texts, voice, out }) {
  const vo = voiceOf(voice);
  if (!vo) throw new VideoError('Unknown voice.');
  const lang = vo.lang, speed = vo.speed;
  return new Promise((resolve, reject) => {
    const p = spawn(process.env.WHISPER_PY || 'python3', [path.resolve('lib', 'tts.py')], { stdio: ['pipe', 'pipe', 'pipe'] });
    let o = '', err = '';
    p.stdout.on('data', (c) => { o += c; });
    p.stderr.on('data', (c) => { err = (err + c).slice(-3000); });
    const t = setTimeout(() => p.kill('SIGKILL'), 10 * 60e3);
    p.on('error', (e) => { clearTimeout(t); reject(new VideoError(`Could not create the narration: ${e.message}`)); });
    p.on('close', (code) => {
      clearTimeout(t);
      if (code !== 0) return reject(new VideoError(`Could not create the narration. ${err.split('\n').filter(Boolean).pop() || ''}`));
      try { resolve(JSON.parse(o.trim().split('\n').pop())); } catch { reject(new VideoError('Could not create the narration.')); }
    });
    p.stdin.end(JSON.stringify({ texts: lang === 'pt' ? texts.map(sayPt) : texts, voice: vo.kokoro, lang: TTS_LANG[lang], speed, out }));
  });
}

// ---------- brand look
const hexOk = (h) => /^#[0-9a-f]{6}$/i.test(h || '');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const sat = (h) => { const c = rgb(h); return (Math.max(...c) - Math.min(...c)) / 255; };
const mixHex = (a, b, t) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export function colorsOf(brand) {
  const pal = (brand?.palette || []).map((c) => ({ ...c, hex: String(c.hex || '').toUpperCase() })).filter((c) => hexOk(c.hex));
  const vivid = [...pal].filter((c) => lum(c.hex) > 0.04 && lum(c.hex) < 0.85).sort((a, b) => sat(b.hex) - sat(a.hex));
  const bg0 = pal.find((c) => /background|fundo|base/i.test(c.use || ''))?.hex || '#F3F1EE';
  const far = (h) => { const a = lum(h), b = lum(bg0); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 1.25; };
  // the accent must be seen on the background: a white "primary" on a white feed gives way to the next colour of the kit
  const accent = [pal.find((c) => /primary|main|principal/i.test(c.use || '')), pal.find((c) => /accent|destaque/i.test(c.use || '') && sat(c.hex) > 0.25), ...vivid, ...pal].find((c) => c && c.hex !== bg0 && far(c.hex))?.hex || '#1A5CFF';
  const accent2 = pal.find((c) => c.hex !== accent && /gradient|gradiente/i.test(`${c.use} ${c.name}`))?.hex || pal.find((c) => c.hex !== accent && /accent|secondary|destaque/i.test(`${c.use} ${c.name}`) && sat(c.hex) > 0.25)?.hex || vivid.find((c) => c.hex !== accent)?.hex || accent;
  const darks = [...pal].sort((a, b) => lum(a.hex) - lum(b.hex));
  const dark = darks[0] && lum(darks[0].hex) < 0.08 ? darks[0].hex : '#0E1116';
  // the background of the brand decides a light or dark video (first "background" colour of the kit)
  const bgc = pal.find((c) => /background|fundo|base/i.test(c.use || ''))?.hex;
  const light = bgc ? lum(bgc) > 0.4 : true;
  const bg = bgc || '#F3F1EE';
  const ink = pal.find((c) => /text|texto|ink/i.test(c.use || '') && (light ? lum(c.hex) < 0.2 : lum(c.hex) > 0.6))?.hex || (light ? '#121417' : '#F5F6F8');
  // the accent as text: a colour of the kit that can be read on the background, else the text colour (yellow never becomes mustard)
  const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const accentInk = [accent, accent2, ...vivid.map((c) => c.hex)].find((h) => con(h, bg) >= 3) || (con(accent, bg) >= 2.2 ? null : ink);
  // a gradient only when the brand has one; otherwise the accent with a little depth
  const grad = pal.some((c) => /gradient|gradiente|degrad/i.test(`${c.use} ${c.name}`)) ? `linear-gradient(100deg,${accent},${accent2})` : `linear-gradient(160deg,${accent},color-mix(in srgb,${accent} 88%,#000))`;
  const card = light ? (pal.find((c) => c.hex !== bg && /background|fundo/i.test(c.use || '') && lum(c.hex) > 0.8)?.hex || '#FFFFFF') : mixHex(bg, '#FFFFFF', 0.09);
  return { accentInk, grad, accent, accent2, dark, bg, ink, card, light, onAccent: lum(accent) > 0.45 ? '#111111' : '#FFFFFF' };
}
export const dataUrl = (file) => { if (!file || !fs.existsSync(file)) return ''; const ext = path.extname(file).slice(1).toLowerCase(); return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs.readFileSync(file).toString('base64')}`; };

// ---------- audio mix: voice + music ducked under the voice, loudness for Instagram
function audioMix({ voiceLabel, musicIdx, total }) {
  if (musicIdx == null) return { f: `[${voiceLabel}]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`, out: '[aout]' };
  const m = `[${musicIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.32,atrim=0:${total.toFixed(2)},afade=t=out:st=${Math.max(0, total - 1.8).toFixed(2)}:d=1.8[mu]`;
  return { f: `${m};[${voiceLabel}]asplit=2[vo1][vo2];[mu][vo2]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=450[mud];[vo1][mud]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`, out: '[aout]' };
}
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart'];
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'slace-vid-'));
async function thumb(video, out, at = 0.9) { await ff(['-ss', String(at), '-i', video, '-frames:v', '1', '-q:v', '3', out]); }

// ---------- 1) edit recorded clips
// plan(words, duration) is the AI editor: returns { keep: [[from, to], ...], hook, cta, font, upper, caption, hashtags, title }
export async function editVideo({ clips, music, lang, brand, username, logoFile, plan, onStep = () => {} }) {
  const dir = tmpDir();
  try {
    onStep('prepare');
    const parts = [];
    for (const [i, c] of clips.entries()) {
      const info = await probe(c).catch(() => null);
      if (!info?.hasVideo) fail(`File ${i + 1} is not a video we can read.`);
      const out = path.join(dir, `n${i}.mp4`);
      const args = ['-i', c];
      if (!info.hasAudio) args.push('-f', 'lavfi', '-t', String(info.duration), '-i', 'anullsrc=r=48000:cl=stereo');
      args.push('-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`, '-map', '0:v:0', '-map', info.hasAudio ? '0:a:0' : '1:a', '-ac', '2', '-shortest', ...ENC, out);
      await ff(args);
      parts.push(out);
    }
    const base = path.join(dir, 'base.mp4');
    fs.writeFileSync(path.join(dir, 'list.txt'), parts.map((p) => `file '${p}'`).join('\n'));
    await ff(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-c', 'copy', base]);
    const { duration } = await probe(base);

    onStep('listen');
    const { words } = await transcribe(base, lang);

    onStep('edit');
    const p = await plan(words, duration);
    // captions with the right words: first the script the person was reading, then what the editor corrected (at most a third of the words)
    if (p.script) trustScript(words, p.script).forEach((w, i) => { words[i].w = w.w; });
    const fixes = Object.entries(p.fix && typeof p.fix === 'object' ? p.fix : {}).filter(([i, w]) => words[i] && typeof w === 'string' && w.length <= 40);
    if (fixes.length <= Math.max(3, words.length / 3)) fixes.forEach(([i, w]) => { words[i].w = w.replace(/\s+/g, ' ').trim(); });
    const style = cleanStyle({ ...(brand?.style || {}), ...(p.style || {}) }), colors = colorsOf(brand);
    // segments of the original timeline to keep (pauses longer than 0.6 s are cut too)
    let segs = [];
    if (words.length) {
      const keepIdx = new Set();
      (p.keep?.length ? p.keep : [[0, words.length - 1]]).forEach(([a, b]) => { for (let i = Math.max(0, a); i <= Math.min(words.length - 1, b); i++) keepIdx.add(i); });
      let cur = null;
      [...keepIdx].sort((a, b) => a - b).forEach((i) => {
        const w = words[i];
        if (cur && i === cur.last + 1 && w.s - words[cur.last].e <= 0.6) { cur.last = i; return; }
        if (cur) segs.push(cur);
        cur = { first: i, last: i };
      });
      if (cur) segs.push(cur);
      segs = segs.map((s) => ({ ...s, s: Math.max(0, words[s.first].s - 0.12), e: Math.min(duration, words[s.last].e + 0.2) }));
      segs = segs.reduce((acc, s) => { const l = acc[acc.length - 1]; if (l && s.s <= l.e) { l.e = Math.max(l.e, s.e); l.last = s.last; } else acc.push({ ...s }); return acc; }, []);
    }
    if (!segs.length) segs = [{ s: 0, e: Math.min(duration, 180) }];
    // new timeline for the captions
    let t = 0; const newWords = [];
    segs.forEach((s) => { words.forEach((w) => { if (w.w && w.s >= s.s - 0.01 && w.e <= s.e + 0.01) newWords.push({ w: w.w, s: t + w.s - s.s, e: t + w.e - s.s }); }); s.at = t; t += s.e - s.s; });
    const mainLen = t, total = mainLen + END;

    onStep('render');
    const hookEnd = Math.min(3, mainLen);
    const art = await drawCaptions({ words: newWords, total: mainLen, hook: p.hook, cta: p.cta, style, colors, logo: dataUrl(logoFile), username, lang, dir });
    const inputs = ['-i', base, '-loop', '1', '-framerate', String(FPS), '-t', String(END), '-i', art.card, '-f', 'lavfi', '-t', String(END), '-i', 'anullsrc=r=48000:cl=stereo', '-f', 'concat', '-safe', '0', '-i', art.track];
    let next = 4; const hookIdx = art.hook ? next++ : null, musicIdx = music ? next++ : null;
    if (art.hook) inputs.push('-loop', '1', '-framerate', String(FPS), '-t', hookEnd.toFixed(2), '-i', art.hook);
    if (music) inputs.push('-stream_loop', '-1', '-i', music);
    const fc = [];
    segs.forEach((s, i) => {
      const d = (s.e - s.s).toFixed(3);
      fc.push(`[0:v]trim=start=${s.s.toFixed(3)}:end=${s.e.toFixed(3)},setpts=PTS-STARTPTS${i % 2 ? `,scale=${Math.round(W * 1.1)}:${Math.round(H * 1.1)},crop=${W}:${H}` : ''},setsar=1[v${i}]`);
      fc.push(`[0:a]atrim=start=${s.s.toFixed(3)}:end=${s.e.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, d - 0.04).toFixed(3)}:d=0.04[a${i}]`);
    });
    fc.push(`${segs.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${segs.length}:v=1:a=1[vc][ac]`);
    fc.push(`[3:v]fps=${FPS},format=rgba[cap];[vc][cap]overlay=0:${BAND.y}:eof_action=pass[v${hookIdx ? 'h' : 's'}]`);
    if (hookIdx) fc.push(`[${hookIdx}:v]format=rgba,fade=t=in:d=0.15:alpha=1,fade=t=out:st=${Math.max(0, hookEnd - 0.25).toFixed(2)}:d=0.25:alpha=1[hk];[vh][hk]overlay=0:0:eof_action=pass,format=yuv420p[vs]`);
    fc.push(`[1:v]scale=${W}:${H},setsar=1,fps=${FPS},format=yuv420p,fade=t=in:d=0.25[ve]`);
    fc.push(`[vs][ac][ve][2:a]concat=n=2:v=1:a=1[vf][af]`);
    const mix = audioMix({ voiceLabel: 'af', musicIdx, total });
    fc.push(mix.f);
    const out = path.join(dir, 'out.mp4');
    await ff([...inputs, '-filter_complex', fc.join(';'), '-map', '[vf]', '-map', mix.out, ...ENC, '-t', total.toFixed(2), out]);
    const jpg = path.join(dir, 'thumb.jpg');
    await thumb(out, jpg, Math.min(1, total / 3));
    return { dir, video: out, thumb: jpg, duration: total, plan: p };
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}

// the scene changes where the person breathes or ends a sentence, not in the middle of it (looks 4 words around)
function nearPause(words, ix) {
  let best = ix, score = -1;
  for (let i = Math.max(1, ix - 4); i <= Math.min(words.length - 1, ix + 4); i++) {
    const v = Math.min(0.8, Math.max(0, words[i].s - words[i - 1].e)) + (/[.!?…]$/.test(words[i - 1].w) ? 0.7 : /[,;:]$/.test(words[i - 1].w) ? 0.3 : 0) - Math.abs(i - ix) * 0.06;
    if (v > score) { score = v; best = i; }
  }
  return best;
}
// ---------- 2) motion-design video from a script (design made by Slace, see lib/motion.js)
// voice: uploaded narration file, or tts: id of an AI voice that reads the script
// the AI voice read exactly the script: captions use the script's words (the transcription can
// mishear brand words, e.g. "leads" → "lides"), keeping the timing heard in the audio
export function scriptWords(heard, texts, timing, lang = 'pt') {
  const out = [];
  texts.forEach((tx, k) => {
    const a = timing[k].at, b = a + timing[k].dur;
    const hw = heard.filter((w) => w.s >= a - 0.05 && w.s < b - 0.05);
    // "R$ 450" is one word on screen
    const sw = String(tx || '').replace(/R\$\s+(?=\d)/g, 'R$\u00a0').split(/[ \t\n]+/).filter((w) => normW(w));
    if (!hw.length || !sw.length) { out.push(...hw); return; }
    if (hw.length === sw.length) { hw.forEach((w, i) => out.push({ ...w, w: sw[i] })); return; }
    // different counts (numbers read aloud, joined words): the words heard the same way are anchors (longest common sequence)...
    const A = sw.map(normW), B = hw.map((w) => normW(w.w)), n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) L[x][y] = A[x] && A[x] === B[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
    const at = new Array(n).fill(-1);
    for (let x = 0, y = 0; x < n && y < m;) { if (A[x] === B[y] && L[x][y] === L[x + 1][y + 1] + 1) { at[x] = y; x++; y++; } else if (L[x + 1][y] >= L[x][y + 1]) x++; else y++; }
    // ...and the ones between two anchors share that time by how long they take to say ("1.250,00" is much longer than it looks)
    const weight = (w) => normW(lang === 'pt' ? sayPt(w) : w).length + 2;
    for (let x = 0; x < n;) {
      if (at[x] >= 0) { out.push({ ...hw[at[x]], w: sw[x] }); x++; continue; }
      let z = x; while (z < n && at[z] < 0) z++;
      const s0 = x ? hw[at[x - 1]].e : hw[0].s, e0 = Math.max(s0 + 0.12 * (z - x), z < n ? hw[at[z]].s : hw.at(-1).e);
      const len = sw.slice(x, z).map(weight), all = len.reduce((p, q) => p + q, 0);
      let t = s0;
      for (let i = x; i < z; i++) { const d = ((e0 - s0) * len[i - x]) / all; out.push({ w: sw[i], s: t, e: t + Math.max(0.05, d - 0.03) }); t += d; }
      x = z;
    }
  });
  return out.sort((x, y) => x.s - y.s);
}

// letters two texts have in common, 0 to 1 (0.6 = they sound alike)
function alike(a, b) {
  if (!a || !b) return 0;
  const p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}
// the person was reading a script: where the recognizer wrote another word that sounds the same ("pork via" for "porque vi"), the script is right
export function trustScript(words, text) {
  const sw = String(text || '').split(/\s+/).filter((w) => normW(w));
  if (!sw.length || !words.length || words.length * sw.length > 4e6) return words;
  const A = sw.map(normW), B = words.map((w) => normW(w.w)), n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) L[x][y] = A[x] && A[x] === B[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
  if (L[0][0] < m * 0.4) return words; // another text: leave it
  const out = words.map((w) => ({ ...w }));
  const same = (x0, x1, y0, y1) => {
    const a = x1 - x0, b = y1 - y0;
    if (!a || !b || a > 4 || b > 4 || alike(A.slice(x0, x1).join(''), B.slice(y0, y1).join('')) < 0.5) return;
    if (a === b) for (let i = 0; i < a; i++) out[y0 + i].w = sw[x0 + i];
    else { out[y0] = { ...out[y0], w: sw.slice(x0, x1).join(' '), e: out[y1 - 1].e }; for (let y = y0 + 1; y < y1; y++) out[y].w = ''; }
  };
  let x = 0, y = 0, px = 0, py = 0;
  while (x < n && y < m) {
    if (A[x] === B[y] && L[x][y] === L[x + 1][y + 1] + 1) { same(px, x, py, y); out[y].w = sw[x]; x++; y++; px = x; py = y; } else if (L[x + 1][y] >= L[x][y + 1]) x++; else y++;
  }
  same(px, n, py, m);
  return out;
}

export async function motionVideo({ design, voice, tts, music, lang, brand, username, logoFile, photos = [], onStep = () => {}, art = null }) {
  const dir = tmpDir();
  try {
    const colors = colorsOf(brand), logo = dataUrl(logoFile);
    const pics = photos.map(dataUrl).filter(Boolean);
    const scenes = design.scenes;
    if (!scenes.length) fail('The script has no scenes.');
    const texts = [...scenes.map((s) => s.say || s.title), design.cta.say || design.cta.title];
    const LEAD = 0.3; // the voice starts a little after the first frame
    let words = [], timing, voiceLen = 0;
    if (tts) {
      onStep('voice');
      voice = path.join(dir, 'voice.wav');
      const r = await speak({ texts, voice: tts, out: voice, lang });
      voiceLen = r.duration;
      const at = r.segments.map((s, k) => (k === 0 ? 0 : Math.max(0, s.s + LEAD - 0.15)));
      timing = at.map((a, k) => ({ at: a, dur: (k < at.length - 1 ? at[k + 1] : Math.max(a + 3.4, voiceLen + LEAD + 1.2)) - a }));
    }
    if (voice) {
      const info = await probe(voice);
      if (!info.hasAudio) fail('The narration file has no audio.');
      voiceLen = info.duration;
      onStep('listen');
      words = (await transcribe(voice, lang)).words.map((w) => ({ w: w.w, s: w.s + LEAD, e: w.e + LEAD }));
      if (tts && timing) words = scriptWords(words, texts, timing, lang);
      else words = trustScript(words, texts.join(' ')).filter((w) => w.w);
      if (!timing) {
        // uploaded narration: each scene gets its share of the words
        const parts = texts.map((t) => String(t).split(/\s+/).filter(Boolean).length || 1);
        const all = parts.reduce((a, b) => a + b, 0), n = words.length;
        let acc = 0; const at = [0];
        parts.slice(0, -1).forEach((p) => { acc += p; const ix = nearPause(words, Math.min(n - 1, Math.max(0, Math.round((acc / all) * n)))); at.push(n ? Math.max(at.at(-1) + 1.2, words[ix].s - 0.15) : at.at(-1) + (voiceLen / parts.length)); });
        timing = at.map((a, k) => ({ at: a, dur: (k < at.length - 1 ? at[k + 1] : Math.max(a + 3.4, voiceLen + LEAD + 1.2)) - a }));
      }
    } else if (!timing) {
      // no narration: reading pace, captions word by word
      let t = 0; timing = [];
      texts.forEach((tx, k) => {
        const ws = String(tx).split(/\s+/).filter(Boolean), last = k === texts.length - 1;
        const dur = last ? 3.6 : Math.min(8, Math.max(3, ws.length / 2.6 + 1.2));
        if (!last) { const step = (dur - 0.9) / Math.max(1, ws.length); ws.forEach((w, i) => words.push({ w, s: t + 0.5 + i * step, e: t + 0.5 + (i + 1) * step - 0.04 })); }
        timing.push({ at: t, dur }); t += dur;
      });
    }
    const total = timing.at(-1).at + timing.at(-1).dur;

    // the AI animates each scene from scratch, in sync with the words that were heard
    if (art) {
      onStep('art');
      const beats = scenes.map((s, k) => {
        const a = timing[k].at, b = a + timing[k].dur;
        return { say: s.say, dur: +timing[k].dur.toFixed(2), words: words.filter((w) => w.s >= a - 0.05 && w.s < b - 0.05).map((w) => [w.w, +(w.s - a).toFixed(2)]) };
      });
      try {
        const made = await art(beats);
        design = { ...design, scenes: scenes.map((s, k) => (made[k]?.html ? { ...s, art: made[k] } : s)) };
        // review: measure every drawn scene and fix the ones with layout problems
        if (art.fix) {
          const colorsX = colorsOf(brand), logoX = dataUrl(logoFile), picsX = photos.map(dataUrl).filter(Boolean);
          const check = () => checkScenes({ design, timing, colors: colorsX, logo: logoX, username, photos: picsX, lang });
          for (let round = 0; round < 3; round++) {
            const issues = await check();
            const bad = Object.keys(issues).map(Number);
            if (!bad.length) break;
            console.log('[video] layout problems:', JSON.stringify(issues).slice(0, 1200));
            if (round === 2) {
              // still wrong after two corrections: the standard scene, always aligned, instead of a crooked one
              design = { ...design, scenes: design.scenes.map((s, k) => (bad.includes(k) ? { ...s, art: null } : s)) };
              break;
            }
            console.log('[video] fixing scenes', bad.map((k) => k + 1).join(','));
            const fixed = await art.fix(bad.map((k) => ({ beat: beats[k], scene: design.scenes[k].art, issues: issues[k] }))).catch(() => []);
            design = { ...design, scenes: design.scenes.map((s, k) => { const i = bad.indexOf(k); return i >= 0 && fixed[i]?.html ? { ...s, art: fixed[i] } : s; }) };
          }
        }
      } catch (e) { console.error('[video] art failed, using the standard scenes:', e.message); }
    }

    onStep('render');
    const silent = path.join(dir, 'frames.mp4');
    await renderMotion({ design, timing, words, colors, logo, username, photos: pics, lang, out: silent });
    const inputs = ['-i', silent], fc = [];
    let ai = 1;
    if (voice) { inputs.push('-i', voice); fc.push(`[${ai}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(LEAD * 1000)}:all=1,apad,atrim=0:${total.toFixed(2)}[vo]`); ai++; }
    else { inputs.push('-f', 'lavfi', '-t', total.toFixed(2), '-i', 'anullsrc=r=48000:cl=stereo'); fc.push(`[${ai}:a]anull[vo]`); ai++; }
    if (music) inputs.push('-stream_loop', '-1', '-i', music);
    const mix = audioMix({ voiceLabel: 'vo', musicIdx: music ? ai : null, total });
    fc.push(voice || music ? mix.f : '[vo]anull[aout]');
    const out = path.join(dir, 'out.mp4');
    await ff([...inputs, '-filter_complex', fc.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', '-t', total.toFixed(2), out]);
    const jpg = path.join(dir, 'thumb.jpg');
    await thumb(out, jpg, Math.min(1.4, total / 3));
    return { dir, video: out, thumb: jpg, duration: total };
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}
