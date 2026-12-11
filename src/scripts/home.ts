// @ts-nocheck — porting fedele del mockup v6.3 (motore canvas + cruscotto + officina).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { track, quandoVisibile } from '../lib/track';
import { animaCampi } from './campo';
import { scatto, tic, avviamento, giri, fermaMotore, cartello as tinCartello, suonoAttivo, impostaSuono } from './suono';

gsap.registerPlugin(ScrollTrigger);
const $ = (id) => document.getElementById(id);
const D = JSON.parse($('dati-home').textContent);
const lang = D.lang;
const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const [dA, dB, leva, ombra, key, lcd, hud, hudTk, hudAgo, hudV, mondo, percorso, cartelli, pTit, trackEl, barra, pausa] =
  ['dA', 'dB', 'leva', 'ombra', 'key', 'lcd', 'hud', 'hudTk', 'hudAgo', 'hudV', 'mondo', 'percorso', 'cartelli', 'pTit', 'track', 'barra', 'pausa'].map($);

/* ================= quadro: lancette con ghiera cromata ================= */
function quadrante(el, max, step, label, rd) {
  const c = 150, r = 118, a0 = -135, a1 = 135;
  let s = `<svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="143" fill="rgba(16,12,9,.62)" stroke="url(#cr)" stroke-width="7"/><circle cx="150" cy="150" r="128" fill="none" stroke="rgba(255,255,255,.12)"/>`;
  for (let i = 0; i <= (max / step) * 2; i++) {
    const v = (i * step) / 2, a = ((a0 + ((a1 - a0) * v) / max) * Math.PI) / 180, M = i % 2 === 0, r1 = M ? r - 15 : r - 8;
    s += `<line class="tk ${rd && v >= rd ? 'rossa' : ''}" x1="${c + r1 * Math.sin(a)}" y1="${c - r1 * Math.cos(a)}" x2="${c + r * Math.sin(a)}" y2="${c - r * Math.cos(a)}" stroke-width="${M ? 3 : 1.4}"/>`;
    if (M) { const rn = r - 33; s += `<text class="num" x="${c + rn * Math.sin(a)}" y="${c - rn * Math.cos(a) + 5}" text-anchor="middle">${v}</text>`; }
  }
  s += `<text class="marca" x="150" y="112" text-anchor="middle">Miglio</text><text class="lab" x="150" y="205" text-anchor="middle">${label}</text><g class="agoG"><line class="ago" x1="150" y1="166" x2="150" y2="44"/></g><circle cx="150" cy="150" r="12" fill="url(#cr)"/></svg>`;
  el.innerHTML = s;
  return { g: el.querySelector('.agoG'), a0, a1, max };
}
const A = quadrante(dA, 240, 20, 'KM/H', 200), B = quadrante(dB, 8, 1, '×1000 RPM', 6.5);
const ang = (d, v) => d.a0 + ((d.a1 - d.a0) * Math.min(v, d.max)) / d.max;
const setD = (d, v) => gsap.set(d.g, { rotation: ang(d, v), svgOrigin: '150 150' });
setD(A, 0); setD(B, 0);

/* ================= interruttore a leva anni '60 ================= */
/* si trascina (fa resistenza e poi scatta) oppure si clicca; Invio e Spazio funzionano come il clic */
const OFF = 155, ON = 22;
let acceso = false, toccato = false, fermo = ridotto, tFermo = 0, gesto = false, motoreVivo = false, tlAvvio = null;
document.documentElement.classList.toggle('fermo', fermo);
gsap.set(leva, { rotationX: OFF, transformPerspective: 320 });
gsap.set(ombra, { rotationX: 35, skewX: 14, transformPerspective: 320 });
const quadro = $('quadro');
function posLeva(a) {
  const k = (OFF - a) / (OFF - ON);
  gsap.set(leva, { rotationX: a }); gsap.set(ombra, { rotationX: 35 + 125 * k, skewX: 14 - 28 * k });
}
/* porta la leva in posizione; con `preCorsa` fa prima un pezzo lento (la resistenza) e poi scatta. Ritorna quando scatta. */
function scattaLeva(on, preCorsa = false) {
  key.setAttribute('aria-checked', on);
  const da = gsap.getProperty(leva, 'rotationX'), a = on ? ON : OFF, tl = gsap.timeline();
  const pre = preCorsa && !ridotto ? 0.13 : 0;
  if (pre) tl.to(leva, { rotationX: da + (a - da) * 0.22, duration: pre, ease: 'power1.in' });
  tl.to(leva, { rotationX: a, duration: ridotto ? 0 : 0.26, ease: on ? 'back.out(3.2)' : 'back.out(2.4)' });
  gsap.to(ombra, { rotationX: on ? 160 : 35, skewX: on ? -14 : 14, duration: ridotto ? 0 : 0.3, delay: pre, ease: 'power2.out' });
  return pre;
}
function accendi(auto = false, preCorsa = false) {
  acceso = true; const pre = scattaLeva(true, preCorsa);
  if (gesto) setTimeout(() => scatto(true), pre * 1000);
  track('ignition_toggle', { state: 'on', auto });
  tlAvvio?.kill();
  const R = ridotto, T = 1.45, CR = 0.75; // T: inizio avviamento, CR: durata del motorino
  const tl = (tlAvvio = gsap.timeline({ delay: pre }));
  /* la spia si scalda: sfarfalla e poi si accende piano */
  tl.to(key, { '--luce': 0.4, duration: R ? 0 : 0.06 }, 0).to(key, { '--luce': 0.12, duration: R ? 0 : 0.07 }).to(key, { '--luce': 1, duration: R ? 0 : 0.6, ease: 'power1.in' });
  if (!R) {
    lcd.textContent = D.lcdAvvio;
    /* autotest: le lancette fanno tutta la scala e tornano */
    tl.to(A.g, { rotation: ang(A, 240), duration: 0.55, ease: 'power2.inOut' }, 0.15).to(B.g, { rotation: ang(B, 8), duration: 0.55, ease: 'power2.inOut' }, 0.15)
      .to(A.g, { rotation: ang(A, 0), duration: 0.6, ease: 'power2.inOut' }, 0.75).to(B.g, { rotation: ang(B, 0), duration: 0.6, ease: 'power2.inOut' }, 0.75);
    /* avviamento: il contagiri trema basso mentre gira il motorino */
    tl.call(() => { if (gesto) avviamento(CR); }, [], T);
    for (let i = 0; i < 8; i++) tl.to(B.g, { rotation: ang(B, i % 2 ? 0.5 : 0.18), duration: CR / 8, ease: 'sine.inOut' }, T + (i * CR) / 8);
    /* il motore prende: su di giri, rimbalzo, poi il minimo; il quadro dà un piccolo scossone */
    tl.to(B.g, { rotation: ang(B, 2.6), duration: 0.2, ease: 'power3.out' }, T + CR)
      .to(B.g, { rotation: ang(B, 0.9), duration: 1.2, ease: 'elastic.out(1,0.32)' }, T + CR + 0.2)
      .fromTo(quadro, { y: 0 }, { y: 1.6, duration: 0.045, repeat: 5, yoyo: true, ease: 'none', clearProps: 'transform' }, T + CR);
  }
  tl.call(() => { lcd.textContent = D.lcdAcceso; motoreVivo = true; }, [], R ? 0 : T + CR + 0.25);
}
function spegni() {
  acceso = false; motoreVivo = false; scattaLeva(false);
  if (gesto) scatto(false);
  track('ignition_toggle', { state: 'off', auto: false });
  tlAvvio?.kill(); fermaMotore();
  gsap.to(key, { '--luce': 0, duration: ridotto ? 0 : 0.35, ease: 'power2.out' });
  gsap.to([A.g, B.g], { rotation: -135, svgOrigin: '150 150', duration: ridotto ? 0 : 0.9, ease: 'power2.inOut' });
  lcd.textContent = D.lcdSpento; hud.classList.remove('on');
}
let presa = null, dopoTrascina = false;
key.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  presa = { y: e.clientY, mosso: false, passo: 0 }; dopoTrascina = false; toccato = true; // chi tocca la leva annulla l'accensione automatica
  try { key.setPointerCapture(e.pointerId); } catch (_) {}
});
key.addEventListener('pointermove', (e) => {
  if (!presa) return;
  const dy = presa.y - e.clientY; // verso l'alto = verso ON
  if (!presa.mosso && Math.abs(dy) < 5) return;
  presa.mosso = true;
  const verso = acceso ? -dy : dy, corsa = 60;
  const quanto = Math.max(0, Math.min(1, verso / corsa)); // quanto ho spinto verso lo scatto
  if (quanto >= 0.55) { // supera il punto di resistenza: scatta
    presa = null; dopoTrascina = true; toccato = true; gesto = true; setTimeout(() => (dopoTrascina = false), 400);
    acceso ? spegni() : accendi(false);
    return;
  }
  const cede = Math.pow(quanto / 0.55, 1.7) * 0.3; // la leva cede al massimo del 30%
  posLeva(acceso ? ON + (OFF - ON) * cede : OFF - (OFF - ON) * cede);
  const p = Math.floor(cede * 12); if (p > presa.passo) { presa.passo = p; gesto = true; tic(0.4 + cede * 2); }
});
const rilascia = () => { if (presa?.mosso) { dopoTrascina = true; scattaLeva(acceso); setTimeout(() => (dopoTrascina = false), 80); } presa = null; mostraSuono(); };
key.addEventListener('pointerup', rilascia); key.addEventListener('pointercancel', rilascia);
key.addEventListener('keydown', () => { toccato = true; });
key.onclick = () => {
  if (dopoTrascina) { dopoTrascina = false; return; }
  toccato = true; gesto = true;
  acceso ? spegni() : accendi(false, true); mostraSuono();
};
setTimeout(() => { if (!toccato && !acceso && !fermo) accendi(true); }, 5000); // niente accensione da sola se le animazioni sono ferme

/* ================= suono ================= */
const audio = $('audio');
const mostraSuono = () => audio.setAttribute('aria-pressed', String(suonoAttivo() && gesto)); // prima di un gesto il browser non fa suonare nulla: mostriamo «muto»
audio.onclick = () => {
  const v = gesto ? !suonoAttivo() : true; gesto = true; impostaSuono(v); mostraSuono(); if (v) scatto(true);
  track('sound_toggle', { state: v ? 'on' : 'off' });
  if (v && motoreVivo) avviamento(0.3);
};
mostraSuono();

/* ================= HUD ================= */
for (let i = 0; i <= 12; i++) {
  const a = ((-135 + i * 22.5) * Math.PI) / 180, r1 = i % 2 ? 44 : 40;
  hudTk.insertAdjacentHTML('beforeend', `<line x1="${60 + r1 * Math.sin(a)}" y1="${60 - r1 * Math.cos(a)}" x2="${60 + 48 * Math.sin(a)}" y2="${60 - 48 * Math.cos(a)}" stroke="${i > 9 ? '#ff4a2a' : '#fff'}" stroke-width="${i % 2 ? 1 : 2}" opacity=".9"/>`);
}
let lastY = scrollY, velS = 0;

/* ================= mondo fotografico ================= */
const cv = mondo, cx = cv.getContext('2d', { alpha: false });
let W, H, MOB, DPR, K, hz;
const SEG = 200, RW = 640, CAM_H = 1000, FOV = 100, CD = 1 / Math.tan(((FOV / 2) * Math.PI) / 180), NSEG = 1600;
let DRAW = 150, QUAL = 0; // QUAL: 0 piena, 1 ridotta (righe più grosse) se il dispositivo fatica
function size() {
  W = innerWidth; H = innerHeight; MOB = W < 760;
  /* risoluzione interna ridotta: la scena è fotografica e sfocata, l'ingrandimento CSS non si nota e i pixel da dipingere calano di 4-6 volte */
  DPR = (MOB ? 0.5 : 0.55) * (QUAL ? 0.8 : 1);
  cv.width = (W * DPR) | 0; cv.height = (H * DPR) | 0; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  hz = H * (MOB ? 0.56 : 0.52); K = CD * CAM_H * (H / 2); cx.imageSmoothingQuality = 'low';
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const carica = (s) => new Promise((r) => { const i = new Image(); i.decoding = 'async'; i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
const off = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
/* tracciato: pianura piatta, curve dolci */
const segs = []; for (let i = 0; i < NSEG; i++) segs.push({ c: Math.sin(i / 150) * 1.5 + Math.sin(i / 61) * 0.7, spr: [] });
/* tappe: dai contenuti */
const tappe = D.tappe.map((t) => ({ ...t }));
tappe.forEach((t) => {
  const el = document.createElement('div'); el.className = 'cart glass';
  el.innerHTML = `<div class="a">${t.anno}<small>${t.tag}</small></div><div class="l"></div><div class="t"></div>`;
  el.querySelector('.l').textContent = t.luogo; el.querySelector('.t').textContent = t.testo;
  cartelli.appendChild(el); t.el = el; t.visto = false;
});
/* palette per l'ora */
const ORE = [[0, '#3a3d5a', '#a98f9e', '#f2b393'], [0.28, '#4e86c4', '#9cc4e8', '#d6e6f2'], [0.58, '#8f9db0', '#c4c2c6', '#e29a84'], [0.78, '#3a3355', '#b06a72', '#f08a5a'], [1, '#04050b', '#0c1022', '#171a2c']];
const hx = (x) => [1, 3, 5].map((i) => parseInt(x.substr(i, 2), 16));
const lerpC = (A, B, t) => A.map((v, i) => Math.round(v + (B[i] - v) * t));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function pal(p) { let i = 0; while (i < ORE.length - 2 && p > ORE[i + 1][0]) i++; const a = ORE[i], b = ORE[i + 1], t = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => lerpC(hx(a[k]), hx(b[k]), t)); }
const tri = (p, a, b, c) => Math.max(0, Math.min(1, Math.min((p - a) / (b - a), (c - p) / (c - b)) * 1.8));
const LUCE = [[0, 0.05, '#b9a7b4'], [0.28, 0.22, '#ffffff'], [0.58, 0.06, '#ffe2c4'], [0.78, 0, '#8c6f80'], [0.9, 0, '#2a2f48'], [1, 0, '#1a1d30']];
function luce(p) { let i = 0; while (i < LUCE.length - 2 && p > LUCE[i + 1][0]) i++; const a = LUCE[i], b = LUCE[i + 1], t = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, lerpC(hx(a[2]), hx(b[2]), t)]; }

const I = {}, PAT = {}; let pronto = false;
/* texture caricate in modo lazy: dopo il load della pagina, quando il browser è libero */
async function caricaTexture() {
  const nomi = { tree: 'tree', giorno: 'sky_giorno', tramonto: 'sky_tramonto', rosa: 'sky_rosa', band: 'band', campo: 'campo', ghiaia: 'ghiaia' };
  const k = Object.keys(nomi);
  const im = await Promise.all(k.map((n) => carica(`/tex/${nomi[n]}.webp`)));
  if (im.some((x) => !x)) return; // senza texture resta lo sfondo CSS
  k.forEach((n, i) => (I[n] = im[i]));
  let [rc, rg] = off(768, 512); rg.drawImage(I.ghiaia, 128, 0, 512, 512);
  let g = rg.createLinearGradient(0, 0, 768, 0);
  [[0, 'rgba(38,40,20,0)'], [0.06, 'rgba(38,40,20,.75)'], [0.15, 'rgba(48,46,26,.55)'], [0.17, 'rgba(0,0,0,0)'], [0.3, 'rgba(0,0,0,.14)'], [0.36, 'rgba(0,0,0,0)'], [0.47, 'rgba(70,78,34,.0)'], [0.5, 'rgba(70,78,34,.5)'], [0.53, 'rgba(70,78,34,0)'], [0.64, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,.14)'], [0.83, 'rgba(0,0,0,0)'], [0.85, 'rgba(48,46,26,.55)'], [0.94, 'rgba(38,40,20,.75)'], [1, 'rgba(38,40,20,0)']].forEach((s) => g.addColorStop(s[0], s[1]));
  rg.fillStyle = g; rg.fillRect(0, 0, 768, 512);
  rg.globalCompositeOperation = 'destination-in'; g = rg.createLinearGradient(0, 0, 768, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.08, '#000'); g.addColorStop(0.92, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  rg.fillStyle = g; rg.fillRect(0, 0, 768, 512); I.strada = rc;
  PAT.campo = cx.createPattern(I.campo, 'repeat');
  let [tc, tg] = off(I.tree.width, I.tree.height); tg.drawImage(I.tree, 0, 0); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(92,104,58,.5)'; tg.fillRect(0, 0, tc.width, tc.height); I.treeG = tc;
  let [cc, cg] = off(60, 240); cg.fillStyle = '#2b2d33'; cg.fillRect(14, 60, 32, 180); cg.beginPath(); cg.moveTo(10, 62); cg.lineTo(30, 0); cg.lineTo(50, 62); cg.fill(); cg.fillRect(10, 56, 40, 8); cg.fillStyle = 'rgba(255,220,180,.25)'; cg.fillRect(20, 72, 7, 16); cg.fillRect(33, 72, 7, 16); I.camp = cc;
  let [pc, pg] = off(120, 60);
  for (let i = 0; i < 40; i++) { pg.strokeStyle = `rgba(${50 + rnd() * 30},${70 + rnd() * 30},30,.9)`; pg.lineWidth = 1; const x = rnd() * 120; pg.beginPath(); pg.moveTo(x, 60); pg.quadraticCurveTo(x + rnd() * 8 - 4, 40, x + rnd() * 10 - 5, 20 + rnd() * 30); pg.stroke(); }
  for (let i = 0; i < 9; i++) { const x = 8 + rnd() * 104, y = 12 + rnd() * 28, r = 3 + rnd() * 3.5; pg.fillStyle = `rgb(${200 + rnd() * 40},${30 + rnd() * 30},25)`; pg.beginPath(); pg.ellipse(x, y, r, r * 0.8, 0, 0, 7); pg.fill(); pg.fillStyle = '#1a1010'; pg.beginPath(); pg.arc(x, y, r * 0.28, 0, 7); pg.fill(); }
  I.pap = pc;
  let [nc, ng] = off(160, 160); const d = ng.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22; }
  ng.putImageData(d, 0, 0); velo.style.setProperty('--grana', `url(${nc.toDataURL()})`);
  pronto = true; sporco = true;
  requestAnimationFrame(() => cv.classList.add('pronto'));
}
/* sprite lungo il tracciato */
for (let i = 8; i < NSEG; i += Math.floor(6 + rnd() * 9)) { const s = rnd() < 0.5 ? -1 : 1; segs[i].spr.push({ t: 'q', off: s * (1.9 + rnd() * 4), k: 1.5 + rnd() * 1.3, fl: rnd() < 0.5 }); }
for (let b = 0; b < 9; b++) { const st = 60 + Math.floor(rnd() * 1450), sd = rnd() < 0.5 ? -1 : 1, o = 3 + rnd() * 3; for (let i = 0; i < 26; i += 2) segs[(st + i) % NSEG].spr.push({ t: 'p', off: sd * o, k: 1 + rnd() * 0.25 }); }
[200, 520, 900, 1300].forEach((s, i) => segs[s].spr.push({ t: 'c', off: (i % 2 ? 1 : -1) * (14 + rnd() * 8), k: 1.4 }));
for (let i = 4; i < NSEG; i++) if (rnd() < 0.55) segs[i].spr.push({ t: 'f', off: (rnd() < 0.5 ? -1 : 1) * (1.12 + rnd() * 0.35), k: 0.7 + rnd() * 0.6 });
const stelle = Array.from({ length: 140 }, () => [rnd(), rnd() * 0.46, rnd() * 1.2 + 0.3, rnd() * 6]);
const lucciole = Array.from({ length: 46 }, () => ({ x: rnd(), y: rnd(), f: rnd() * 6, v: 0.3 + rnd() }));
const polvere = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), f: rnd() * 6, r: 0.6 + rnd() * 1.6 }));
const nebbia = Array.from({ length: 6 }, () => ({ x: rnd(), y: rnd() * 0.1, w: 0.6 + rnd() * 0.6, v: 0.2 + rnd() * 0.5 }));

/* scorrimento */
let pT = 0, pS = 0, pp = 0, sporco = true;
const tot = () => document.documentElement.scrollHeight - innerHeight;
function leggi() {
  const r = percorso.getBoundingClientRect();
  pp = Math.min(1, Math.max(0, -r.top / (percorso.offsetHeight - innerHeight)));
  const after = Math.max(0, scrollY - (percorso.offsetTop + percorso.offsetHeight - innerHeight));
  pT = pp + (after / tot()) * 0.6; sporco = true;
  avanzamento(pp);
}
/* journey_progress 25/50/75/100 */
const soglie = new Set();
function avanzamento(p) {
  for (const s of [25, 50, 75, 100]) if (p * 100 >= s - 0.5 && !soglie.has(s)) { soglie.add(s); track('journey_progress', { percent: s }); }
}
addEventListener('scroll', leggi, { passive: true });
let dimCart = [];
const misuraCartelli = () => { dimCart = tappe.map((t) => [t.el.offsetWidth, t.el.offsetHeight]); };
addEventListener('resize', () => { size(); misuraCartelli(); leggi(); });
size(); misuraCartelli(); leggi();

const X = new Float32Array(400);
function cielo(img, a, shift) { if (a <= 0 || !img) return; const s = Math.max((W * 1.25) / img.width, (hz + 4) / img.height), dw = img.width * s, dh = img.height * s; let x = (W - dw) / 2 - shift; x = Math.max(W - dw, Math.min(0, x)); cx.globalAlpha = a; cx.drawImage(img, x, hz + 4 - dh, dw, dh); cx.globalAlpha = 1; }
function airone(t, col) {
  const c = (t / 28000) % 1; if (c > 0.42) return;
  const q = c / 0.42, x = -80 + q * (W + 160), y = hz * 0.38 + Math.sin(q * 5) * hz * 0.05, sc = MOB ? 0.75 : 1, fl = Math.sin(t / 140) * 0.9;
  cx.save(); cx.translate(x, y); cx.scale(sc, sc); cx.fillStyle = col; cx.strokeStyle = col; cx.lineCap = 'round';
  cx.beginPath(); cx.ellipse(0, 0, 13, 4, -0.05, 0, 7); cx.fill(); cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(11, -1); cx.quadraticCurveTo(18, -6, 15, -2); cx.quadraticCurveTo(13, 2, 20, 1); cx.stroke(); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(20, 1); cx.lineTo(27, 2); cx.stroke();
  cx.lineWidth = 1.3; cx.beginPath(); cx.moveTo(-12, 1); cx.lineTo(-27, 3); cx.stroke();
  cx.beginPath(); cx.moveTo(-6, -1); cx.quadraticCurveTo(-2, -16 * fl, -10, -26 * fl); cx.quadraticCurveTo(0, -12 * fl, 6, -1); cx.fill(); cx.restore();
}
/* qualità adattiva: se un frame costa troppo, si alleggerisce */
let costo = 0, ultimaDisegno = 0, ultimaNotte = -1, ultimoGiri = 0;
const velo = $('velo');
function frame(now) {
  requestAnimationFrame(frame);
  /* velocità di scroll per HUD e lancette (anche prima delle texture) */
  const yy = scrollY; const v = Math.abs(yy - lastY); lastY = yy; velS += (v * 3 - velS) * 0.08;
  const kmh = Math.min(240, Math.round(velS));
  if (hud.classList.contains('on')) { hudV.textContent = kmh; hudAgo.setAttribute('transform', `rotate(${-135 + (270 * kmh) / 240} 60 60)`); }
  hud.classList.toggle('on', acceso && yy < percorso.offsetTop + percorso.offsetHeight - innerHeight * 0.5);
  if (now - ultimoGiri > 100) { ultimoGiri = now; giri(kmh, motoreVivo && !ridotto && !fermo && yy < percorso.offsetTop + percorso.offsetHeight ? 1 : 0); }
  if (!pronto) return;
  /* fermo: si ridisegna solo se cambia lo scroll */
  const assestato = Math.abs(pT - pS) < 0.00005;
  if (fermo && assestato && !sporco) return;
  const oltre = yy > percorso.offsetTop + percorso.offsetHeight - innerHeight * 0.5; // officina e contatti coprono quasi tutta la scena
  if (now - ultimaDisegno < (oltre ? 100 : 32)) return; // ~30 fps nel percorso, ~10 dietro l'officina
  const dtf = Math.min(120, now - ultimaDisegno); ultimaDisegno = now;
  if (fermo) now = tFermo; else tFermo = now;
  sporco = false;
  const t0 = performance.now();
  const k = ridotto ? 1 : 1 - Math.pow(0.94, dtf / 16.7); pS += (pT - pS) * k; const p = Math.min(1, pS); // stesso inseguimento a qualunque frequenza
  DRAW = MOB || QUAL ? 120 : 150;
  const posZ = pS * 1600 * SEG; const [cA, cB, cO] = pal(p); const notte = Math.max(0, (p - 0.84) / 0.16), [lift, mul] = luce(p);
  if (motoreVivo && p < 0.02 && kmh > 0) { setD(A, kmh); setD(B, 0.9 + kmh / 40); }
  const base = Math.floor(posZ / SEG) % NSEG, perc = (posZ % SEG) / SEG;
  let x = 0, dx = -(segs[base].c * perc);
  for (let n = 0; n <= DRAW + 1; n++) { X[n] = x; x += dx; dx += segs[(base + n) % NSEG].c * 1.2; }
  let curvAcc = 0; for (let n = 0; n < 40; n++) curvAcc += segs[(base + n) % NSEG].c;
  /* cielo */
  let g = cx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, css(cA)); g.addColorStop(0.7, css(cB)); g.addColorStop(1, css(cO)); cx.fillStyle = g; cx.fillRect(0, 0, W, hz + 6);
  const sh = curvAcc * 3 + posZ * 0.00002;
  cielo(I.giorno, tri(p, 0.1, 0.28, 0.48), sh); cielo(I.tramonto, tri(p, 0.36, 0.56, 0.74), sh); cielo(I.rosa, tri(p, 0.62, 0.74, 0.88) * 0.95, sh);
  if (notte > 0) {
    stelle.forEach((s) => { cx.fillStyle = `rgba(255,255,255,${notte * (0.55 + 0.45 * Math.sin(now / 700 + s[3]))})`; cx.fillRect(s[0] * W, s[1] * hz * 2 * 0.9, s[2], s[2]); });
    const mx = W * 0.78 - curvAcc * 2, my = hz * 0.28; let mg = cx.createRadialGradient(mx, my, 2, mx, my, 60);
    mg.addColorStop(0, `rgba(255,250,235,${notte})`); mg.addColorStop(0.12, `rgba(255,250,235,${notte * 0.9})`); mg.addColorStop(0.14, `rgba(200,210,255,${notte * 0.25})`); mg.addColorStop(1, 'rgba(200,210,255,0)');
    cx.fillStyle = mg; cx.fillRect(mx - 60, my - 60, 120, 120);
  }
  const sw = tri(p, 0.4, 0.6, 0.78);
  if (sw > 0) { const sx = W * 0.68 - curvAcc * 5, sy = hz - H * 0.06; let sg = cx.createRadialGradient(sx, sy, 1, sx, sy, W * 0.35); sg.addColorStop(0, `rgba(255,250,200,${sw})`); sg.addColorStop(0.03, `rgba(255,232,170,${sw * 0.9})`); sg.addColorStop(0.15, `rgba(255,180,120,${sw * 0.3})`); sg.addColorStop(1, 'rgba(255,160,100,0)'); cx.fillStyle = sg; cx.fillRect(0, 0, W, hz + H * 0.1); }
  if (p > 0.08 && p < 0.8) airone(now, p < 0.5 ? 'rgba(250,250,245,.92)' : 'rgba(30,26,30,.85)');
  /* orizzonte: i Colli */
  const bw = Math.max(W * 1.15, 1100), bh = (bw * I.band.height) / I.band.width; let bx = (((-curvAcc * 4 - posZ * 0.00004) % bw) + bw) % bw - bw;
  for (; bx < W; bx += bw) cx.drawImage(I.band, bx, hz - bh + 3, bw, bh);
  g = cx.createLinearGradient(0, hz - bh, 0, hz + 4); g.addColorStop(0, css(cO, 0)); g.addColorStop(1, css(cO, 0.35 + notte * 0.1)); cx.fillStyle = g; cx.fillRect(0, hz - bh, W, bh + 4);
  if (notte > 0) { g = cx.createLinearGradient(0, hz - bh, 0, hz + 4); g.addColorStop(0, 'rgba(6,8,18,0)'); g.addColorStop(0.45, `rgba(6,8,18,${notte * 0.7})`); g.addColorStop(1, `rgba(6,8,18,${notte * 0.75})`); cx.fillStyle = g; cx.fillRect(0, hz - bh, W, bh + 4); }
  /* terreno */
  const zFar = DRAW * SEG, yFar = hz + K / zFar; cx.fillStyle = css(lerpC(cO, [60, 58, 40], 0.6)); cx.fillRect(0, hz, W, yFar - hz + 1);
  const FW = 2600, FV = 512 / (SEG * 5), RV = 512 / (SEG * 2.2), st2 = MOB || QUAL ? 3 : 2;
  for (let y = Math.ceil(yFar); y < H;) {
    const st = y < hz + H * 0.1 ? 1 : st2, z = K / (y - hz + 0.5), sc = (CD / z) * W / 2, f = z / SEG + perc, i = f | 0, fr = f - i, Xz = X[i] + (X[i + 1] - X[i]) * fr, cxr = W / 2 + sc * Xz, rw = sc * RW;
    const vf = ((z + posZ) * FV) % 512, a = (sc * FW) / 1024; PAT.campo.setTransform(new DOMMatrix([a, 0, 0, 1, cxr, y - vf])); cx.fillStyle = PAT.campo; cx.fillRect(0, y, W, st);
    const vr = ((z + posZ) * RV) % 511; cx.drawImage(I.strada, 0, vr | 0, 768, 1, cxr - rw * 1.5, y, rw * 3, st); y += st;
  }
  cx.globalCompositeOperation = 'multiply'; cx.fillStyle = css(mul); cx.fillRect(0, hz, W, H - hz);
  if (lift > 0) { cx.globalCompositeOperation = 'screen'; cx.fillStyle = `rgba(150,160,120,${lift})`; cx.fillRect(0, hz, W, H - hz); }
  cx.globalCompositeOperation = 'source-over';
  if (notte < 1) {
    cx.globalCompositeOperation = 'soft-light';
    for (let w = 0; w < 3; w++) { const wx = ((now * 0.05 * (1 + w * 0.3) + w * W * 0.6) % (W * 1.8)) - W * 0.4, wy = hz + (H - hz) * (0.25 + w * 0.22); let wg = cx.createRadialGradient(wx, wy, 1, wx, wy, W * 0.35); wg.addColorStop(0, `rgba(255,240,200,${0.35 * (1 - notte)})`); wg.addColorStop(1, 'rgba(255,240,200,0)'); cx.fillStyle = wg; cx.save(); cx.translate(0, wy); cx.scale(1, 0.35); cx.translate(0, -wy); cx.fillRect(wx - W * 0.35, wy - W * 0.35, W * 0.7, W * 0.7); cx.restore(); }
    cx.globalCompositeOperation = 'source-over';
  }
  g = cx.createLinearGradient(0, hz - H * 0.05, 0, hz + H * 0.09); g.addColorStop(0, css(cO, 0)); g.addColorStop(0.45, css(cO, 0.55 * (1 - notte * 0.7))); g.addColorStop(1, css(cO, 0)); cx.fillStyle = g; cx.fillRect(0, hz - H * 0.05, W, H * 0.14);
  /* sprite dal lontano al vicino */
  for (let n = DRAW - 1; n >= 1; n--) {
    const s = segs[(base + n) % NSEG]; if (!s.spr.length) continue; const z = n * SEG - perc * SEG; if (z < 40) continue;
    const sc = (CD / z) * W / 2, y = hz + K / z, cxr = W / 2 + sc * X[n], rw = sc * RW, fog = n / DRAW, al = Math.min(1, (DRAW - n) / 18) * (1 - fog * 0.5);
    for (const sp of s.spr) {
      const sx = cxr + rw * sp.off;
      if (sp.t === 'q') { const w = rw * 1.5 * sp.k, h = (w * I.tree.height) / I.tree.width; if (sx + w < 0 || sx - w > W) continue; if (w > W * 2.2) continue; cx.globalAlpha = al; cx.save(); if (sp.fl) { cx.translate(sx, 0); cx.scale(-1, 1); cx.translate(-sx, 0); }
        const dw = tri(p, 0.12, 0.3, 0.5) * 0.9; cx.drawImage(I.tree, sx - w / 2, y - h, w, h); if (dw > 0) { cx.globalAlpha = al * dw; cx.drawImage(I.treeG, sx - w / 2, y - h, w, h); } cx.restore(); }
      else if (sp.t === 'p') { const w = rw * 0.42 * sp.k, h = rw * 1.9 * sp.k; if (sx + w < 0 || sx - w > W) continue; cx.globalAlpha = al; cx.drawImage(I.tree, sx - w / 2, y - h, w, h); }
      else if (sp.t === 'c') { const w = rw * 0.5 * sp.k, h = w * 4; cx.globalAlpha = al * 0.85; cx.drawImage(I.camp, sx - w / 2, y - h, w, h); }
      else if (sp.t === 'f' && n < 55 && notte < 0.9) { const w = rw * 0.32 * sp.k, h = w * 0.5; cx.globalAlpha = Math.min(1, (55 - n) / 15) * (1 - notte); cx.drawImage(I.pap, sx - w / 2, y - h, w, h); }
    }
    cx.globalAlpha = 1;
  }
  const nw = Math.max(1 - p / 0.2, 0) + notte * 0.35;
  if (nw > 0) nebbia.forEach((b) => { const fx = (((b.x * W + (now * 0.01 * b.v * W) / 100 - curvAcc * 3) % (W * 1.6)) + W * 1.6) % (W * 1.6) - W * 0.3, fy = hz + b.y * H, fw = b.w * W; cx.save(); cx.translate(fx, fy); cx.scale(1, 0.09); let fg = cx.createRadialGradient(0, 0, 1, 0, 0, fw); fg.addColorStop(0, `rgba(235,232,228,${0.3 * nw})`); fg.addColorStop(1, 'rgba(235,232,228,0)'); cx.fillStyle = fg; cx.fillRect(-fw, -fw, fw * 2, fw * 2); cx.restore(); });
  if (sw > 0) polvere.forEach((d) => { const px = (d.x * W + Math.sin(now / 3000 + d.f) * 30) % W, py = (d.y * H * 0.8 + now * 0.006 * d.r) % (H * 0.85); cx.fillStyle = `rgba(255,226,170,${sw * 0.5 * (0.5 + 0.5 * Math.sin(now / 600 + d.f))})`; cx.beginPath(); cx.arc(px, py, d.r, 0, 7); cx.fill(); });
  if (notte > 0) {
    g = cx.createRadialGradient(W / 2, H * 1.05, 10, W / 2, H * 0.8, W * 0.5); g.addColorStop(0, `rgba(255,228,170,${0.45 * notte})`); g.addColorStop(1, 'rgba(255,228,170,0)'); cx.globalCompositeOperation = 'screen'; cx.fillStyle = g; cx.fillRect(0, hz, W, H - hz);
    lucciole.forEach((l) => { const lx = l.x * W + Math.sin((now / 2000) * l.v + l.f) * 40, ly = hz + 12 + l.y * (H - hz) * 0.6 + Math.cos(now / 1700 + l.f) * 12, b = Math.max(0, Math.sin((now / 500) * l.v + l.f)); if (b < 0.2) return; let lg = cx.createRadialGradient(lx, ly, 0, lx, ly, 9); lg.addColorStop(0, `rgba(215,255,120,${b * notte})`); lg.addColorStop(1, 'rgba(215,255,120,0)'); cx.fillStyle = lg; cx.fillRect(lx - 9, ly - 9, 18, 18); });
    cx.globalCompositeOperation = 'source-over';
  }
  /* vignetta, grana e velo notturno sono nello strato CSS #velo: qui si aggiorna solo la sua opacità */
  const nv = Math.round(notte * 20) / 20; if (nv !== ultimaNotte) { ultimaNotte = nv; velo.style.setProperty('--notte', String(nv)); }
  /* cartelli in vetro: posizione continua lungo la strada, scala per distanza, sempre dentro una zona sicura */
  const curSeg = posZ / SEG, aperto = Math.min(1, Math.max(0, (p - 0.03) / 0.03)); // niente cartelli finché c'è il titolo
  tappe.forEach((t, i) => {
    const n = t.s - curSeg;
    if (n < 2 || n > 96 || !aperto) { if (t.op !== 0) { t.op = 0; t.el.style.opacity = 0; } t.sopra = false; return; }
    const ni = Math.floor(n), fr = n - ni, z = n * SEG;
    const sc = (CD / z) * W / 2, y = hz + K / z, cxr = W / 2 + sc * (X[ni] + (X[ni + 1] - X[ni]) * fr), rw = sc * RW;
    const q = 1 - (n - 2) / 94, lo = MOB ? 0.82 : 0.74, hi = MOB ? 1 : 1.06, s2 = lo + (hi - lo) * q * q;
    const [w0, h0] = dimCart[i] || [300, 150], ew = w0 * s2, eh = h0 * s2;
    let X0 = cxr + rw * 1.35, Y0 = y - eh - 30 * s2;
    if (MOB) { X0 = Math.max(12, Math.min(W - ew - 12, X0 - ew * 0.3)); Y0 = Math.max(72, Math.min(H - eh - 90, Y0)); }
    else { X0 = Math.max(W * 0.55, Math.min(W - ew - 120, X0)); Y0 = Math.max(90, Math.min(H - eh - 140, Y0)); }
    const op = Math.max(0, Math.min(1, (96 - n) / 20, (n - 2) / 6)) * aperto;
    t.op = op; t.el.style.opacity = op; t.el.style.transform = `translate(${X0.toFixed(1)}px,${Y0.toFixed(1)}px) scale(${s2.toFixed(3)})`;
    if (op > 0.6 && !t.sopra) { t.sopra = true; if (gesto && !fermo) tinCartello(); if (!t.visto) { t.visto = true; track('milestone_view', { year: t.anno, label: t.luogo }); } }
  });
  pTit.style.opacity = Math.max(0, 1 - (p - 0.01) / 0.04);
  /* qualità adattiva */
  costo = costo * 0.9 + (performance.now() - t0) * 0.1;
  if (!QUAL && costo > 22) { QUAL = 1; size(); }
}
function avviaMondo() { caricaTexture(); requestAnimationFrame(frame); }
if (document.readyState === 'complete') setTimeout(avviaMondo, 50);
else addEventListener('load', () => ('requestIdleCallback' in window ? requestIdleCallback(avviaMondo, { timeout: 1500 }) : setTimeout(avviaMondo, 200)));

/* ================= officina ================= */
const tr = trackEl;
const dist = () => tr.scrollWidth - innerWidth;
const skewTo = gsap.quickTo(tr, 'skewX', { duration: 0.5, ease: 'power3' });
gsap.to(tr, {
  x: () => -dist(), ease: 'none',
  scrollTrigger: {
    trigger: '#pin', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: ridotto ? true : 1.2, invalidateOnRefresh: true,
    onUpdate: (s) => { barra.style.width = s.progress * 100 + '%'; if (!ridotto && !fermo) skewTo(gsap.utils.clamp(-6, 6, s.getVelocity() / -300)); },
  },
});
ScrollTrigger.addEventListener('scrollEnd', () => skewTo(0));
document.querySelectorAll('.piatto .disegno').forEach((dis) => {
  const DL = dis.getTotalLength(); dis.style.strokeDasharray = DL; dis.style.strokeDashoffset = ridotto ? 0 : DL;
  if (!ridotto) gsap.to(dis, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '#pin', start: 'top 80%', end: 'top top', scrub: true } });
});
animaCampi();
/* una card dell'officina entra nello schermo */
quandoVisibile(document.querySelectorAll('[data-progetto]'), (el) => track('project_view', { project: el.dataset.progetto }), 0.6);
/* link nel testo: se si arriva da tastiera su una card fuori schermo, la si porta in vista */
tr.addEventListener('focusin', (e) => {
  const card = e.target.closest('.pz'); if (!card) return;
  const st = ScrollTrigger.getAll().find((s) => s.trigger === $('pin')); if (!st) return;
  /* lo spostamento orizzontale è 1:1 con lo scroll: si centra la card in base alla sua posizione reale (le card hanno larghezze diverse) */
  const dx = gsap.utils.clamp(0, dist(), card.offsetLeft - (innerWidth - card.offsetWidth) / 2);
  const y = st.start + dx;
  window.scrollTo({ top: y, behavior: 'instant' });
  /* il browser, per mostrare il link, fa scorrere di lato i contenitori con overflow nascosto: lo annulliamo, lo spostamento lo fa già la traslazione */
  for (let el = tr.parentElement; el && el !== document.body; el = el.parentElement) if (el.scrollLeft) el.scrollLeft = 0;
});

/* ================= pausa ================= */
function setPausa(v, utente) {
  fermo = v; sporco = true; tlAvvio?.paused(v); if (v) giri(0, 0);
  pausa.setAttribute('aria-pressed', v); pausa.textContent = v ? '▶' : '❚❚';
  pausa.setAttribute('aria-label', v ? D.riprendi : D.pausa);
  document.documentElement.classList.toggle('fermo', v);
  if (utente) track('motion_toggle', { state: v ? 'paused' : 'playing' });
}
pausa.onclick = () => setPausa(!fermo, true);
setPausa(fermo, false);
