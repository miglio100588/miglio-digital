// @ts-nocheck — porting fedele del mockup v6.3 (motore canvas + cruscotto + officina).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { track, quandoVisibile } from '../lib/track';
import { animaCampi } from './campo';
import { creaScena } from './scena';
import { scatto, tic, sblocca, motoreAereo, musica, fermaMusica, cartello as tinCartello, suonoAttivo, impostaSuono } from './suono';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true }); // la barra degli indirizzi del telefono non deve ricalcolare tutto
const $ = (id) => document.getElementById(id);
const D = JSON.parse($('dati-home').textContent);
const lang = D.lang;
const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const [dA, dB, key, lcd, hud, hudTk, hudV, mondo, percorso, cartelli, pTit, trackEl, barra, pausa] =
  ['dA', 'dB', 'key', 'lcd', 'hud', 'hudTk', 'hudV', 'mondo', 'percorso', 'cartelli', 'pTit', 'track', 'barra', 'pausa'].map($);

/* ================= quadro: lancette con ghiera cromata ================= */
function quadrante(el, max, step, label, rd) {
  const c = 150, r = 118, a0 = -135, a1 = 135;
  let s = `<svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="143" fill="rgba(16,12,9,.62)" stroke="url(#cr)" stroke-width="7"/><circle cx="150" cy="150" r="128" fill="none" stroke="rgba(255,255,255,.12)"/>`;
  for (let i = 0; i <= (max / step) * 2; i++) {
    const v = (i * step) / 2, a = ((a0 + ((a1 - a0) * v) / max) * Math.PI) / 180, M = i % 2 === 0, r1 = M ? r - 15 : r - 8;
    s += `<line class="tk ${rd && v >= rd ? 'rossa' : ''}" x1="${c + r1 * Math.sin(a)}" y1="${c - r1 * Math.cos(a)}" x2="${c + r * Math.sin(a)}" y2="${c - r * Math.cos(a)}" stroke-width="${M ? 3 : 1.4}"/>`;
    if (M) { const rn = r - 40; s += `<text class="num" x="${c + rn * Math.sin(a)}" y="${c - rn * Math.cos(a) + 9}" text-anchor="middle">${v}</text>`; }
  }
  s += `<text class="marca" x="150" y="112" text-anchor="middle">Miglio</text><text class="lab" x="150" y="205" text-anchor="middle">${label}</text><g class="agoG"><line class="ago" x1="150" y1="166" x2="150" y2="44"/></g><circle cx="150" cy="150" r="12" fill="url(#cr)"/></svg>`;
  el.innerHTML = s;
  return { g: el.querySelector('.agoG'), a0, a1, max };
}
const A = quadrante(dA, 160, 20, 'MPH', 130), B = quadrante(dB, 8, 1, '×1000 RPM', 6.5);
const ang = (d, v) => d.a0 + ((d.a1 - d.a0) * Math.min(v, d.max)) / d.max;
const setD = (d, v) => gsap.set(d.g, { rotation: ang(d, v), svgOrigin: '150 150' });
setD(A, 0); setD(B, 0);

/* ================= l'elica d'epoca ================= */
/* si gira col dito (se la lasci andare con forza, parte) oppure si tocca; Invio e Spazio funzionano come il tocco.
   Spenta: grande davanti, quadranti sfocati dietro. Quando il motore prende, i piani si scambiano (classe .vivo sul quadro). */
let acceso = false, toccato = false, fermo = ridotto, tFermo = 0, gesto = false, motoreVivo = false, tlAvvio = null;
document.documentElement.classList.toggle('fermo', fermo);
const quadro = $('quadro'), pala = $('pala'), disco = $('disco'), luci = [...key.querySelectorAll('.semaforo i')], vento = document.querySelector('.vento');
const semaforo = (n, verde = false) => luci.forEach((l, i) => { l.classList.toggle('g', !verde && i < n); l.classList.toggle('v', verde); });
const mostraVento = () => vento.classList.toggle('on', motoreVivo && scrollY < 40);
addEventListener('scroll', mostraVento, { passive: true });
let angE = 45, velE = 0, giriE = 0, presa = null, dopoTrascina = false, loopE = false, ultimoE = 0, elicaInVista = true;
const ruotaE = () => (pala.style.transform = `rotate(${angE}deg)`);
function cicloE(t) {
  const dt = Math.min(50, t - ultimoE) / 1000; ultimoE = t;
  if (!presa && !fermo) {
    velE += (giriE - velE) * Math.min(1, dt * (giriE > velE ? 1.4 : 0.9));
    if (!giriE && Math.abs(velE) < 4) velE = 0;
    if (velE) { angE = (angE + velE * dt) % 360; ruotaE(); }
  }
  const v = Math.min(1, Math.abs(velE) / 1800);
  disco.style.opacity = String(v * 0.95); pala.style.opacity = String(1 - v * 0.72);
  if ((velE || giriE || presa) && elicaInVista && !document.hidden) requestAnimationFrame(cicloE); else loopE = false;
}
const avviaLoop = () => { if (!loopE && !ridotto) { loopE = true; ultimoE = performance.now(); requestAnimationFrame(cicloE); } };
new IntersectionObserver(([e]) => { elicaInVista = e.isIntersecting; if (elicaInVista) avviaLoop(); }).observe(key);
document.addEventListener('visibilitychange', () => { if (!document.hidden) avviaLoop(); });
function accendi(auto = false) {
  acceso = true; key.setAttribute('aria-checked', 'true'); key.classList.remove('invito');
  if (gesto) scatto(true);
  track('ignition_toggle', { state: 'on', auto });
  tlAvvio?.kill();
  const R = ridotto, T = 1.45, CR = 0.75; // T: inizio avviamento, CR: durata del motorino
  const tl = (tlAvvio = gsap.timeline());
  luci.forEach((_, i) => tl.call(() => semaforo(i + 1), [], R ? 0 : (i * (T + CR)) / 4));
  if (R) { quadro.classList.add('vivo'); disco.style.opacity = '.9'; pala.style.opacity = '.3'; }
  else {
    lcd.textContent = D.lcdAvvio;
    velE = Math.max(velE, 900); giriE = 120; avviaLoop(); // il colpo di mano: mezzo giro secco, poi quasi ferma
    if (gesto) motoreAereo(T + CR); // il suono parte subito col giro dell'elica: colpi a vuoto finché il motore prende
    /* autotest: le lancette fanno tutta la scala e tornano */
    tl.to(A.g, { rotation: ang(A, 160), duration: 0.55, ease: 'power2.inOut' }, 0.15).to(B.g, { rotation: ang(B, 8), duration: 0.55, ease: 'power2.inOut' }, 0.15)
      .to(A.g, { rotation: ang(A, 0), duration: 0.6, ease: 'power2.inOut' }, 0.75).to(B.g, { rotation: ang(B, 0), duration: 0.6, ease: 'power2.inOut' }, 0.75);
    /* avviamento: l'elica arranca e il contagiri trema basso mentre gira il motorino */
    tl.call(() => { giriE = 300; }, [], T);
    for (let i = 0; i < 8; i++) tl.to(B.g, { rotation: ang(B, i % 2 ? 0.5 : 0.18), duration: CR / 8, ease: 'sine.inOut' }, T + (i * CR) / 8);
    /* il motore prende: l'elica va a regime, i piani si scambiano, su di giri e poi il minimo; il quadro dà un piccolo scossone */
    tl.call(() => { giriE = 2400; quadro.classList.add('vivo'); semaforo(0, true); }, [], T + CR)
      .to(B.g, { rotation: ang(B, 2.6), duration: 0.2, ease: 'power3.out' }, T + CR)
      .to(B.g, { rotation: ang(B, 0.9), duration: 1.2, ease: 'elastic.out(1,0.32)' }, T + CR + 0.2)
      .fromTo(quadro, { y: 0 }, { y: 1.6, duration: 0.045, repeat: 5, yoyo: true, ease: 'none', clearProps: 'transform' }, T + CR);
  }
  tl.call(() => { lcd.textContent = D.lcdAcceso; }, [], R ? 0 : T + CR + 0.25)
    .call(() => { motoreVivo = true; if (R) semaforo(0, true); mostraVento(); }, [], R ? 0 : T + CR + 1.6); // prima romba il motore, poi entra la musica
}
function spegni() {
  acceso = false; motoreVivo = false; key.setAttribute('aria-checked', 'false');
  if (gesto) scatto(false);
  track('ignition_toggle', { state: 'off', auto: false });
  tlAvvio?.kill(); fermaMusica();
  giriE = 0; avviaLoop(); quadro.classList.remove('vivo'); semaforo(0); mostraVento(); key.classList.add('invito');
  if (ridotto) { disco.style.opacity = '0'; pala.style.opacity = '1'; }
  gsap.to([A.g, B.g], { rotation: -135, svgOrigin: '150 150', duration: ridotto ? 0 : 0.9, ease: 'power2.inOut' });
  lcd.textContent = D.lcdSpento; hud.classList.remove('on');
}
/* trascinare la pala: l'angolo segue il dito attorno al mozzo */
const angoloE = (e) => { const r = pala.ownerSVGElement.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
key.addEventListener('pointerdown', (e) => {
  toccato = true; // chi tocca l'elica annulla l'accensione automatica
  if (e.button !== 0 || acceso) return;
  presa = { a: angoloE(e), t: performance.now(), v: 0, mosso: 0, tic: 0 }; dopoTrascina = false;
  key.classList.remove('invito'); avviaLoop();
  /* risposta immediata al tocco: la pala dà un piccolo strattone e si sente lo scatto */
  key.classList.add('tocca'); setTimeout(() => key.classList.remove('tocca'), 120);
  angE += 6; ruotaE(); gesto = true; tic(0.6);
  try { key.setPointerCapture(e.pointerId); } catch (_) {}
});
key.addEventListener('pointermove', (e) => {
  if (!presa) return;
  let d = angoloE(e) - presa.a; if (d > 180) d -= 360; if (d < -180) d += 360;
  const now = performance.now(); presa.v = (d / Math.max(1, now - presa.t)) * 1000; presa.t = now; presa.a += d; presa.mosso += Math.abs(d);
  angE += d; ruotaE();
  if ((presa.tic += Math.abs(d)) > 30) { presa.tic = 0; gesto = true; tic(0.5); }
  if (presa.mosso > 80) { presa = null; dopoTrascina = true; setTimeout(() => (dopoTrascina = false), 400); accendi(false); mostraSuono(); } // un bel pezzo di giro: parte senza aspettare che si stacchi il dito
});
const rilascia = () => {
  if (gesto) sblocca(); // staccare il dito è un gesto valido per il browser: l'audio partito durante il trascinamento si sblocca qui
  if (!presa) return; const p = presa; presa = null;
  if (p.mosso > 4) { dopoTrascina = true; gesto = true; setTimeout(() => (dopoTrascina = false), 400); }
  if (p.mosso > 15 && Math.abs(p.v) > 150) accendi(false);
  else if (p.mosso > 4) { velE = p.v * 0.5; avviaLoop(); }
  mostraSuono();
};
key.addEventListener('pointerup', rilascia); key.addEventListener('touchend', () => { if (gesto) sblocca(); }); key.addEventListener('pointercancel', () => { presa = null; });
key.addEventListener('keydown', () => { toccato = true; });
key.onclick = () => {
  if (dopoTrascina) { dopoTrascina = false; return; }
  toccato = true; gesto = true;
  acceso ? spegni() : accendi(false); mostraSuono();
};
setTimeout(() => { if (!toccato && !acceso && !fermo) accendi(true); }, 5000); // niente accensione da sola se le animazioni sono ferme

/* ================= suono ================= */
const audio = $('audio');
const mostraSuono = () => audio.setAttribute('aria-pressed', String(suonoAttivo())); // acceso di default: il browser lo sblocca al primo tocco
audio.onclick = () => {
  const v = !suonoAttivo(); gesto = true; impostaSuono(v); mostraSuono(); if (v) scatto(true);
  track('sound_toggle', { state: v ? 'on' : 'off' });
};
mostraSuono();

/* ================= HUD ================= */
hudTk.innerHTML = Array.from({ length: 15 }, (_, i) => `<i style="--k:${(i / 14).toFixed(2)}"></i>`).join(''); // tacche che crescono in altezza
const ledi = [...hudTk.children];
let ledAccese = -1;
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
  const nuove = [25, 50, 75, 100].filter((s) => p * 100 >= s - 0.5 && !soglie.has(s));
  nuove.forEach((s) => soglie.add(s));
  if (nuove.length) track('journey_progress', { percent: nuove[nuove.length - 1], skipped: nuove.length - 1 }); // un salto (ancora, fine pagina) manda solo la soglia più alta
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
  const kmh = Math.min(240, Math.round(velS)), mph = Math.min(160, Math.round(velS / 1.5)); // la musica ragiona in km/h, il cruscotto in miglia
  const nelPercorso = yy < topPerc + altPerc - innerHeight * 0.5;
  if (hud.classList.contains('on')) {
    const hm = Math.min(42, Math.round((mph * 42) / 120)); // il mondo va piano: al massimo 42 mph, la risposta a tutto
    hudV.textContent = hm;
    const n = Math.ceil((hm / 42) * 15);
    if (n !== ledAccese) { ledAccese = n; ledi.forEach((l, i) => l.classList.toggle('on', i < n)); hudTk.classList.toggle('max', n >= 15); }
  }
  hud.classList.toggle('on', acceso && nelPercorso);
  if (now - ultimoGiri > 100) { ultimoGiri = now; if (motoreVivo && gesto) musica(kmh, fermo || document.hidden ? 0 : 1); }
  /* niente da fare se lo scroll è fermo e la scena ha raggiunto la posizione */
  if (!sporco && Math.abs(pT - pS) < 0.00001) { ultimaDisegno = now; return; }
  const dtf = Math.min(64, now - ultimaDisegno || 16.7); ultimaDisegno = now; sporco = false;
  /* la scena insegue lo scroll con un leggero smorzamento, uguale a qualunque frequenza dello schermo */
  pS += (pT - pS) * (ridotto ? 1 : 1 - Math.pow(0.8, dtf / 16.7));
  if (Math.abs(pT - pS) < 0.00001) pS = pT;
  const p = Math.min(1, pS);
  if (motoreVivo && p < 0.02 && kmh > 0) { setD(A, mph); setD(B, 0.9 + kmh / 40); }
  scena.aggiorna(p, pS * NSEG * PX, Math.max(0, pS - 1));
  /* cartelli: uno alla volta. Salgono dall'orizzonte, restano fermi a leggere, poi se ne vanno in alto.
     Niente ingrandimenti: il testo resta nitido e non «balla» */
  const curSeg = pS * NSEG, aperto = Math.min(1, Math.max(0, (p - 0.035) / 0.02)), hz = scena.hz(), mob = W < 760;
  const liscio = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  tappe.forEach((t, i) => {
    const n = t.s - curSeg;
    if (n < 2 || n > 96 || !aperto) { if (t.op !== 0) { t.op = 0; t.el.style.opacity = '0'; t.el.style.visibility = 'hidden'; } t.sopra = false; return; } // nascosto davvero: niente memoria grafica per i cartelli che non si vedono
    const [ew, eh] = dimCart[i] || [300, 150];
    const dentro = liscio((96 - n) / 22), via = liscio((16 - n) / 14); // 0→1 entrando, 0→1 uscendo
    let X0, Y0;
    if (mob) { X0 = (W - ew) / 2; Y0 = Math.max(84, hz - eh - 30); }
    else { X0 = Math.min(W - ew - 120, W * 0.58) + (1 - dentro) * W * -0.02 + via * W * 0.02; Y0 = Math.max(96, Math.min(H - eh - 140, hz - eh - 44)); }
    Y0 += (1 - dentro) * 46 - via * 40;
    const op = Math.min(dentro, 1 - via) * aperto;
    if (t.op === 0 || t.op === -1) t.el.style.visibility = 'visible';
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
  gsap.to(tr, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: '#pin', start: 'top top', end: () => '+=' + dist(), pin: true, anticipatePin: 1, scrub: ridotto ? true : 1.2, invalidateOnRefresh: true,
      onUpdate: (s) => { barra.style.width = s.progress * 100 + '%'; }, // niente inclinazione: deformava il testo delle card
    },
  });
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
  fermo = v; sporco = true; tlAvvio?.paused(v); if (v) musica(0, 0); else avviaLoop();
  pausa.setAttribute('aria-pressed', v); pausa.textContent = v ? '▶' : '❚❚';
  pausa.setAttribute('aria-label', v ? D.riprendi : D.pausa);
  document.documentElement.classList.toggle('fermo', v);
  if (utente) track('motion_toggle', { state: v ? 'paused' : 'playing' });
}
pausa.onclick = () => setPausa(!fermo, true);
setPausa(fermo, false);
