// Sonoro originale, tutto sintetizzato con Web Audio (nessun file audio).
// Parte solo dopo un gesto dell'utente; si spegne col pulsante nel menu e la scelta resta salvata.
type Ctx = AudioContext;

let ac: Ctx | null = null;
let master: GainNode | null = null;
// chiave nuova («audio»): azzera il vecchio «suono=off» rimasto dalle prove; di default il suono è acceso
let attivo = localStorage.getItem('audio') !== 'off';

function contesto(): Ctx | null {
  if (!attivo) return null;
  try {
    if (!ac) {
      ac = new (window.AudioContext || (window as any).webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.9;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  } catch {
    return null;
  }
}

function rumore(a: Ctx, sec: number, decad = 0) {
  const b = a.createBuffer(1, Math.max(1, (a.sampleRate * sec) | 0), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (decad ? Math.pow(1 - i / d.length, decad) : 1);
  const s = a.createBufferSource();
  s.buffer = b;
  return s;
}

export const suonoAttivo = () => attivo;

/** Da chiamare dentro un evento che il browser considera «gesto» (pointerup, touchend, click): sblocca l'audio.
    Serve quando il motore parte durante un trascinamento: pointermove non sblocca, e i suoni restano in coda finché non si stacca il dito. */
export function sblocca() { contesto(); }

export function impostaSuono(v: boolean) {
  attivo = v;
  localStorage.setItem('audio', v ? 'on' : 'off');
  if (!v) {
    fermaMusica();
    if (master && ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.05);
  } else if (master && ac) master.gain.setTargetAtTime(0.9, ac.currentTime, 0.05);
}

/** Lo scatto metallico della leva. */
export function scatto(on: boolean) {
  const a = contesto(); if (!a || !master) return;
  const t = a.currentTime;
  const s = rumore(a, 0.05, 6);
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = on ? 2600 : 1900; f.Q.value = 2.5;
  const g = a.createGain(); g.gain.value = 0.45;
  s.connect(f).connect(g).connect(master); s.start(t);
  const o = a.createOscillator(), og = a.createGain();
  o.frequency.setValueAtTime(on ? 140 : 110, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
  og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  o.connect(og).connect(master); o.start(t); o.stop(t + 0.12);
}

/** Un piccolo tic, mentre la leva fa resistenza. */
export function tic(forza = 0.5) {
  const a = contesto(); if (!a || !master) return;
  const s = rumore(a, 0.012, 4);
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
  const g = a.createGain(); g.gain.value = 0.12 * forza;
  s.connect(f).connect(g).connect(master); s.start();
}

/** Avviamento: motorino per `durata` secondi, poi il motore prende (poi parte la musica). */
export function avviamento(durata: number) {
  const a = contesto(); if (!a || !master) return;
  const t = a.currentTime;
  // motorino: ronzio pulsato a ~11 colpi al secondo
  const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + durata);
  const lfo = a.createOscillator(); lfo.frequency.setValueAtTime(9, t); lfo.frequency.linearRampToValueAtTime(13, t + durata);
  const lfoG = a.createGain(); lfoG.gain.value = 0.5;
  const amp = a.createGain(); amp.gain.value = 0.5;
  lfo.connect(lfoG).connect(amp.gain);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.06); g.gain.setValueAtTime(0.16, t + durata - 0.05); g.gain.linearRampToValueAtTime(0, t + durata + 0.04);
  o.connect(amp).connect(f).connect(g).connect(master);
  o.start(t); lfo.start(t); o.stop(t + durata + 0.1); lfo.stop(t + durata + 0.1);
  // il motore prende: colpo sordo e su di giri
  const tc = t + durata;
  const b = rumore(a, 0.25, 3); const bf = a.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 260;
  const bg = a.createGain(); bg.gain.value = 0.5; b.connect(bf).connect(bg).connect(master); b.start(tc);
}

/** Avviamento del motore d'aereo: l'elica arranca con qualche colpo a vuoto per `durata` secondi,
    poi il motore stellare prende, sale di giri e romba per `regime` secondi, sfumando mentre entra la musica. */
export function motoreAereo(durata: number, regime = 2.2) {
  const a = contesto(); if (!a || !master) return;
  const t = a.currentTime;
  // colpi a vuoto: tre-quattro scoppi sordi e irregolari
  const colpi: number[] = []; for (let x = 0.04, i = 0; x < durata - 0.1; i++) { colpi.push(x); x += 0.26 + ((i * 37) % 5) * 0.05; }
  colpi.forEach((x, i) => {
    const s = rumore(a, 0.16, 3); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380 + Math.min(i, 6) * 40;
    const g = a.createGain(); g.gain.value = 0.4 + Math.min(i, 6) * 0.05; s.connect(f).connect(g).connect(master!); s.start(t + x);
    const o = a.createOscillator(), og = a.createGain(); o.frequency.setValueAtTime(75, t + x); o.frequency.exponentialRampToValueAtTime(38, t + x + 0.14);
    og.gain.setValueAtTime(0.35, t + x); og.gain.exponentialRampToValueAtTime(0.001, t + x + 0.18); o.connect(og).connect(master!); o.start(t + x); o.stop(t + x + 0.2);
  });
  // il motore prende: ronzio pieno a scoppi (9 cilindri), giri che salgono, filtro che si apre, poi sfuma
  const tc = t + durata, fine = tc + regime;
  const base = a.createOscillator(); base.type = 'sawtooth';
  base.frequency.setValueAtTime(34, tc); base.frequency.exponentialRampToValueAtTime(62, tc + 0.9); base.frequency.linearRampToValueAtTime(70, fine);
  const sub = a.createOscillator(); sub.type = 'square'; sub.frequency.setValueAtTime(17, tc); sub.frequency.exponentialRampToValueAtTime(31, tc + 0.9); sub.frequency.linearRampToValueAtTime(35, fine);
  const bat = a.createOscillator(); bat.type = 'square'; bat.frequency.setValueAtTime(9, tc); bat.frequency.exponentialRampToValueAtTime(28, tc + 0.9); bat.frequency.linearRampToValueAtTime(32, fine);
  const batG = a.createGain(); batG.gain.value = 0.45; const amp = a.createGain(); amp.gain.value = 0.55; bat.connect(batG).connect(amp.gain);
  const ronzio = rumore(a, regime + 0.3); const rf = a.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 180; rf.Q.value = 0.8;
  const rg = a.createGain(); rg.gain.value = 0.5; ronzio.connect(rf).connect(rg).connect(amp);
  const subG = a.createGain(); subG.gain.value = 0.6; sub.connect(subG).connect(amp); base.connect(amp);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(160, tc); f.frequency.exponentialRampToValueAtTime(900, tc + 0.8); f.frequency.linearRampToValueAtTime(700, fine);
  const g = a.createGain(); g.gain.setValueAtTime(0, tc); g.gain.linearRampToValueAtTime(0.34, tc + 0.12); g.gain.setValueAtTime(0.34, tc + regime * 0.45); g.gain.exponentialRampToValueAtTime(0.001, fine);
  amp.connect(f).connect(g).connect(master);
  // lo scoppio con cui prende
  const b = rumore(a, 0.3, 3); const bf = a.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 300;
  const bg = a.createGain(); bg.gain.value = 0.6; b.connect(bf).connect(bg).connect(master); b.start(tc);
  for (const o of [base, sub, bat]) { o.start(tc); o.stop(fine + 0.1); }
  ronzio.start(tc); ronzio.stop(fine + 0.1);
}

/* ================= musica: synth-pop anni '80, originale, generata al volo =================
   Re minore, 104 bpm, giro Dm – B♭ – F – C. Più si va veloce, più strumenti entrano:
   fermo = solo il tappeto; poi il basso che pompa, poi la batteria, poi l'arpeggio con l'eco. */
const BPM = 104, SEDICESIMO = 60 / BPM / 4;
const ACCORDI = [[62, 65, 69], [58, 62, 65], [57, 60, 65], [55, 60, 64]]; // Dm, B♭, F (1ª riv.), C (2ª riv.)
const BASSI = [38, 34, 41, 36];
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3]; // indici sulle note dell'accordo, oltre il 2 sale d'ottava
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
type Mus = { bus: GainNode; pad: GainNode; padF: BiquadFilterNode; basso: GainNode; batt: GainNode; arp: GainNode; riv: ConvolverNode; timer: number; passo: number; prossimo: number; liv: number; gl: number[] };
let mus: Mus | null = null;
let rumoreBuf: AudioBuffer | null = null;

function avviaMusica(a: Ctx) {
  if (mus || !master) return;
  if (!rumoreBuf) { rumoreBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = rumoreBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const bus = a.createGain(); bus.gain.value = 0.55;
  const comp = a.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  bus.connect(comp).connect(master);
  /* riverbero corto e denso, quello del rullante anni '80 */
  const riv = a.createConvolver(); const ir = a.createBuffer(2, (a.sampleRate * 0.9) | 0, a.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2); }
  riv.buffer = ir; const rivG = a.createGain(); rivG.gain.value = 0.35; riv.connect(rivG).connect(bus);
  const strato = () => { const g = a.createGain(); g.gain.value = 0; g.connect(bus); return g; };
  const pad = strato(), basso = strato(), batt = strato(), arp = strato();
  const padF = a.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 700; padF.Q.value = 1; padF.connect(pad); padF.connect(riv);
  /* eco dell'arpeggio: un ottavo puntato */
  const eco = a.createDelay(1); eco.delayTime.value = SEDICESIMO * 3; const ecoG = a.createGain(); ecoG.gain.value = 0.32;
  arp.connect(eco); eco.connect(ecoG).connect(eco); ecoG.connect(bus);
  mus = { bus, pad, padF, basso, batt, arp, riv, timer: 0, passo: 0, prossimo: a.currentTime + 0.08, liv: 0, gl: [0, 0, 0, 0] };
  mus.timer = window.setInterval(programma, 25);
}

function nota(a: Ctx, dest: AudioNode, tipo: OscillatorType, f: number, t: number, dur: number, vol: number, att = 0.005, det = 0) {
  const o = a.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = det;
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + dur, dur * 0.25 + 0.02);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur * 2 + 0.2);
}
function colpo(a: Ctx, dest: AudioNode, t: number, dur: number, vol: number, tipo: BiquadFilterType, fr: number) {
  if (!rumoreBuf) return;
  const s = a.createBufferSource(); s.buffer = rumoreBuf;
  const f = a.createBiquadFilter(); f.type = tipo; f.frequency.value = fr;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.5, dur + 0.02);
  return g;
}

/* lo scheduler guarda 120 ms avanti e prepara le note; gli strati muti non generano nulla */
function programma() {
  if (!ac || !mus) return;
  const a = ac, m = mus;
  if (m.prossimo < a.currentTime - 0.2) m.prossimo = a.currentTime + 0.05; // la scheda era in pausa: si riparte senza raffica
  while (m.prossimo < a.currentTime + 0.12) {
    const t = m.prossimo, i = m.passo % 16, b = Math.floor(m.passo / 16) % 4, acc = ACCORDI[b];
    const [gPad, gBas, gBat, gArp] = m.gl;
    if (i === 0 && gPad > 0.001) for (const n of acc) for (const d of [-8, 8]) nota(a, m.padF, 'sawtooth', mtof(n), t, SEDICESIMO * 15, 0.05, 0.35, d);
    if (gBas > 0.001 && i % 2 === 0) { // ottavi che pompano, salto d'ottava sul levare
      const n = BASSI[b] + (i % 4 === 2 ? 12 : 0);
      nota(a, m.basso, 'sawtooth', mtof(n), t, SEDICESIMO * 0.9, 0.5); nota(a, m.basso, 'square', mtof(n - 12), t, SEDICESIMO * 0.9, 0.25);
    }
    if (gBat > 0.001) {
      if (i === 0 || i === 8 || i === 10) { // cassa
        const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.connect(g).connect(m.batt); o.start(t); o.stop(t + 0.35);
      }
      if (i === 4 || i === 12) { // rullante col riverbero
        const g = colpo(a, m.batt, t, 0.22, 0.7, 'bandpass', 1900); if (g) g.connect(m.riv);
        nota(a, m.batt, 'triangle', 185, t, 0.05, 0.35);
      }
      if (i % 2 === 0) colpo(a, m.batt, t, 0.035, i % 4 === 2 ? 0.28 : 0.14, 'highpass', 7500); // charleston
    }
    if (gArp > 0.001) {
      const k = ARP[i], n = acc[k % 3] + 12 + (k > 2 ? 12 : 0);
      nota(a, m.arp, 'square', mtof(n), t, SEDICESIMO * 0.6, 0.12);
    }
    m.prossimo += SEDICESIMO; m.passo++;
  }
}

/** La musica segue la velocità di scroll (0-240 km/h). `presente` = 0 la abbassa a zero (pausa, scheda nascosta). */
export function musica(kmh: number, presente: number) {
  if (!presente && !mus) return;
  const a = contesto(); if (!a) return;
  if (!mus) avviaMusica(a);
  if (!mus) return;
  const obiettivo = presente ? 0.2 + 0.8 * Math.min(1, kmh / 150) : 0;
  mus.liv += (obiettivo - mus.liv) * (obiettivo > mus.liv ? 0.3 : 0.04); // entra in fretta, esce piano
  const L = mus.liv, cl = (x: number) => Math.max(0, Math.min(1, x)), t = a.currentTime;
  mus.gl = [cl(L * 4) * 0.8, cl((L - 0.28) / 0.15) * 0.22, cl((L - 0.42) / 0.15) * 0.5, cl((L - 0.6) / 0.15) * 0.5];
  [mus.pad, mus.basso, mus.batt, mus.arp].forEach((g, i) => g.gain.setTargetAtTime(mus!.gl[i], t, 0.25));
  mus.padF.frequency.setTargetAtTime(500 + L * 2600, t, 0.3);
}

export function fermaMusica() {
  if (!mus || !ac) return;
  const m = mus; mus = null;
  m.bus.gain.setTargetAtTime(0, ac.currentTime, 0.2);
  setTimeout(() => { clearInterval(m.timer); m.bus.disconnect(); }, 1200);
}

/* scheda nascosta: si sospende tutto, al ritorno riparte */
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (attivo) ac.resume(); });


/** Il «tin» di un cartello che passa. */
export function cartello() {
  const a = contesto(); if (!a || !master) return;
  const t = a.currentTime;
  for (const [fr, vol] of [[1320, 0.05], [1980, 0.025]] as const) {
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
    const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
  }
}
