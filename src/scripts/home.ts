// @ts-nocheck — porting fedele del mockup v6.3 (motore canvas + cruscotto + officina).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { track, quandoVisibile } from '../lib/track';
import { animaCampi } from './campo';
import { creaScena } from './scena';
import { scatto, tic, avviamento, musica, fermaMusica, cartello as tinCartello, suonoAttivo, impostaSuono } from './suono';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true }); // la barra degli indirizzi del telefono non deve ricalcolare tutto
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
  tlAvvio?.kill(); fermaMusica();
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
};
mostraSuono();

/* ================= HUD ================= */
for (let i = 0; i <= 12; i++) {
  const a = ((-135 + i * 22.5) * Math.PI) / 180, r1 = i % 2 ? 44 : 40;
  hudTk.insertAdjacentHTML('beforeend', `<line x1="${60 + r1 * Math.sin(a)}" y1="${60 - r1 * Math.cos(a)}" x2="${60 + 48 * Math.sin(a)}" y2="${60 - 48 * Math.cos(a)}" stroke="${i > 9 ? '#ff4a2a' : '#fff'}" stroke-width="${i % 2 ? 1 : 2}" opacity=".9"/>`);
}
let lastY = scrollY, velS = 0;

/* ================= la scena (CSS 3D, vedi scena.ts) ================= */
/* altezza stabile: sul telefono la barra degli indirizzi cambia innerHeight a ogni scroll; la scena usa l'altezza «grande» (100lvh) e non si rimisura */
const sonda = document.createElement('div');
sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
document.body.appendChild(sonda);
const altezza = () => Math.max(innerHeight, sonda.offsetHeight || 0);
let W = innerWidth, H = altezza();
const MOB = () => W < 760;
const scena = creaScena(mondo, MOB);
const NSEG = 1400, PX = 34, ANTICIPO = 30; // l'ultima tappa arriva con la notte, non dopo // 1600 «segmenti» di viaggio, PX pixel di strada ciascuno
/* tappe: dai contenuti */
const tappe = D.tappe.map((t) => ({ ...t }));
tappe.forEach((t) => {
  const el = document.createElement('div'); el.className = 'cart glass';
  el.innerHTML = `<div class="a">${t.anno}<small>${t.tag}</small></div><div class="l"></div><div class="t"></div>`;
  el.querySelector('.l').textContent = t.luogo; el.querySelector('.t').textContent = t.testo;
  cartelli.appendChild(el); t.el = el; t.visto = false; t.op = -1; t.s += ANTICIPO;
});

/* scorrimento: lo scroll resta nativo, qui si legge solo la posizione */
let pT = 0, pS = 0, pp = 0, sporco = true;
const tot = () => document.documentElement.scrollHeight - innerHeight;
let topPerc = 0, altPerc = 1;
const misuraPercorso = () => { topPerc = percorso.offsetTop; altPerc = percorso.offsetHeight; };
function leggi() {
  const y = scrollY;
  pp = Math.min(1, Math.max(0, (y - topPerc) / (altPerc - innerHeight)));
  const after = Math.max(0, y - (topPerc + altPerc - innerHeight));
  pT = pp + (after / tot()) * 0.6; sporco = true;
  avanzamento(pp);
}
/* journey_progress 25/50/75/100 */
const soglie = new Set();
function avanzamento(p) {
  for (const s of [25, 50, 75, 100]) if (p * 100 >= s - 0.5 && !soglie.has(s)) { soglie.add(s); track('journey_progress', { percent: s }); }
}
addEventListener('scroll', leggi, { passive: true });
/* mentre il dito scorre, le animazioni decorative delle card stanno ferme: il telefono pensa solo allo scorrimento */
let tScorre = 0;
addEventListener('scroll', () => { if (!tScorre) document.documentElement.classList.add('scorre'); clearTimeout(tScorre); tScorre = setTimeout(() => { tScorre = 0; document.documentElement.classList.remove('scorre'); }, 200); }, { passive: true });
let dimCart = [];
const misuraCartelli = () => { dimCart = tappe.map((t) => [t.el.offsetWidth, t.el.offsetHeight]); };
function misuraTutto() { W = innerWidth; H = altezza(); scena.misura(W, H); misuraCartelli(); misuraPercorso(); leggi(); }
/* se cambia solo l'altezza su un telefono (barra degli indirizzi) la scena resta ferma: si rilegge solo lo scroll */
addEventListener('resize', () => { if (innerWidth === W && MOB() && Math.abs(altezza() - H) < 200) { misuraPercorso(); leggi(); } else misuraTutto(); });
misuraTutto();

let ultimaDisegno = 0, ultimoGiri = 0;
function frame(now) {
  requestAnimationFrame(frame);
  /* velocità di scroll per HUD, lancette e suono */
  const yy = scrollY; const v = Math.abs(yy - lastY); lastY = yy; velS += (v * 3 - velS) * 0.08;
  const kmh = Math.min(240, Math.round(velS));
  const nelPercorso = yy < topPerc + altPerc - innerHeight * 0.5;
  if (hud.classList.contains('on')) { hudV.textContent = kmh; hudAgo.setAttribute('transform', `rotate(${-135 + (270 * kmh) / 240} 60 60)`); }
  hud.classList.toggle('on', acceso && nelPercorso);
  if (now - ultimoGiri > 100) { ultimoGiri = now; if (motoreVivo && gesto) musica(kmh, fermo || document.hidden ? 0 : 1); }
  /* niente da fare se lo scroll è fermo e la scena ha raggiunto la posizione */
  if (!sporco && Math.abs(pT - pS) < 0.00001) { ultimaDisegno = now; return; }
  const dtf = Math.min(64, now - ultimaDisegno || 16.7); ultimaDisegno = now; sporco = false;
  /* la scena insegue lo scroll con un leggero smorzamento, uguale a qualunque frequenza dello schermo */
  pS += (pT - pS) * (ridotto ? 1 : 1 - Math.pow(0.8, dtf / 16.7));
  if (Math.abs(pT - pS) < 0.00001) pS = pT;
  const p = Math.min(1, pS);
  if (motoreVivo && p < 0.02 && kmh > 0) { setD(A, kmh); setD(B, 0.9 + kmh / 40); }
  scena.aggiorna(p, pS * NSEG * PX, Math.max(0, pS - 1));
  /* cartelli: uno alla volta. Salgono dall'orizzonte, restano fermi a leggere, poi se ne vanno in alto.
     Niente ingrandimenti: il testo resta nitido e non «balla» */
  const curSeg = pS * NSEG, aperto = Math.min(1, Math.max(0, (p - 0.035) / 0.02)), hz = scena.hz(), mob = W < 760;
  const liscio = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  tappe.forEach((t, i) => {
    const n = t.s - curSeg;
    if (n < 2 || n > 96 || !aperto) { if (t.op !== 0) { t.op = 0; t.el.style.opacity = '0'; } t.sopra = false; return; }
    const [ew, eh] = dimCart[i] || [300, 150];
    const dentro = liscio((96 - n) / 22), via = liscio((16 - n) / 14); // 0→1 entrando, 0→1 uscendo
    let X0, Y0;
    if (mob) { X0 = (W - ew) / 2; Y0 = Math.max(84, hz - eh - 30); }
    else { X0 = Math.min(W - ew - 120, W * 0.58) + (1 - dentro) * W * -0.02 + via * W * 0.02; Y0 = Math.max(96, Math.min(H - eh - 140, hz - eh - 44)); }
    Y0 += (1 - dentro) * 46 - via * 40;
    const op = Math.min(dentro, 1 - via) * aperto;
    t.op = op; t.el.style.opacity = op.toFixed(3); t.el.style.transform = `translate3d(${Math.round(X0)}px,${Math.round(Y0)}px,0)`;
    if (op > 0.6 && !t.sopra) { t.sopra = true; if (gesto && !fermo) tinCartello(); if (!t.visto) { t.visto = true; track('milestone_view', { year: t.anno, label: t.luogo }); } }
  });
  pTit.style.opacity = String(Math.max(0, 1 - (p - 0.005) / 0.025)); // il titolo se ne va prima che arrivi il primo cartello
}
requestAnimationFrame(frame);

/* ================= officina ================= */
const tr = trackEl;
const dist = () => tr.scrollWidth - innerWidth;
/* sul telefono l'officina è una colonna di card che scorre normale: niente pin (era la causa dei salti) */
const mmOff = gsap.matchMedia();
mmOff.add('(min-width: 761px)', () => {
  const skewTo = gsap.quickTo(tr, 'skewX', { duration: 0.5, ease: 'power3' });
  gsap.to(tr, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: '#pin', start: 'top top', end: () => '+=' + dist(), pin: true, anticipatePin: 1, scrub: ridotto ? true : 1.2, invalidateOnRefresh: true,
      onUpdate: (s) => { barra.style.width = s.progress * 100 + '%'; if (!ridotto && !fermo) skewTo(gsap.utils.clamp(-6, 6, s.getVelocity() / -300)); },
    },
  });
  const fine = () => skewTo(0);
  ScrollTrigger.addEventListener('scrollEnd', fine);
  return () => ScrollTrigger.removeEventListener('scrollEnd', fine);
});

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
  const st = ScrollTrigger.getAll().find((s) => s.trigger === $('pin') && s.pin); if (!st) return; // sul telefono le card sono in colonna: ci pensa il browser
  /* lo spostamento orizzontale è 1:1 con lo scroll: si centra la card in base alla sua posizione reale (le card hanno larghezze diverse) */
  const dx = gsap.utils.clamp(0, dist(), card.offsetLeft - (innerWidth - card.offsetWidth) / 2);
  const y = st.start + dx;
  window.scrollTo({ top: y, behavior: 'instant' });
  /* il browser, per mostrare il link, fa scorrere di lato i contenitori con overflow nascosto: lo annulliamo, lo spostamento lo fa già la traslazione */
  for (let el = tr.parentElement; el && el !== document.body; el = el.parentElement) if (el.scrollLeft) el.scrollLeft = 0;
});

/* ================= pausa ================= */
function setPausa(v, utente) {
  fermo = v; sporco = true; tlAvvio?.paused(v); if (v) musica(0, 0);
  pausa.setAttribute('aria-pressed', v); pausa.textContent = v ? '▶' : '❚❚';
  pausa.setAttribute('aria-label', v ? D.riprendi : D.pausa);
  document.documentElement.classList.toggle('fermo', v);
  if (utente) track('motion_toggle', { state: v ? 'paused' : 'playing' });
}
pausa.onclick = () => setPausa(!fermo, true);
setPausa(fermo, false);
