// Sonoro originale, tutto sintetizzato con Web Audio (nessun file audio).
// Parte solo dopo un gesto dell'utente; si spegne col pulsante nel menu e la scelta resta salvata.
type Ctx = AudioContext;

let ac: Ctx | null = null;
let master: GainNode | null = null;
let attivo = localStorage.getItem('suono') !== 'off';
let motore: { o1: OscillatorNode; o2: OscillatorNode; filtro: BiquadFilterNode; g: GainNode; rumoreG: GainNode } | null = null;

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

export function impostaSuono(v: boolean) {
  attivo = v;
  localStorage.setItem('suono', v ? 'on' : 'off');
  if (!v) {
    fermaMotore();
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

/** Avviamento: motorino per `durata` secondi, poi il motore prende e resta al minimo. */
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
  avviaMotore(tc);
  if (motore) {
    const { o1, o2, g: mg } = motore;
    o1.frequency.setValueAtTime(38, tc); o1.frequency.linearRampToValueAtTime(78, tc + 0.18); o1.frequency.setTargetAtTime(34, tc + 0.2, 0.35);
    o2.frequency.setValueAtTime(76.5, tc); o2.frequency.linearRampToValueAtTime(157, tc + 0.18); o2.frequency.setTargetAtTime(68.6, tc + 0.2, 0.35);
    mg.gain.setValueAtTime(0, tc); mg.gain.linearRampToValueAtTime(0.11, tc + 0.12); mg.gain.setTargetAtTime(0.035, tc + 0.3, 0.5);
  }
}

function avviaMotore(quando: number) {
  const a = contesto(); if (!a || !master || motore) return;
  const o1 = a.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 34;
  const o2 = a.createOscillator(); o2.type = 'square'; o2.frequency.value = 68.6;
  const o2g = a.createGain(); o2g.gain.value = 0.35;
  const filtro = a.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 260; filtro.Q.value = 3;
  const g = a.createGain(); g.gain.value = 0;
  o1.connect(filtro); o2.connect(o2g).connect(filtro); filtro.connect(g).connect(master);
  // fruscio della strada, sale con la velocità
  const r = rumore(a, 2); r.loop = true;
  const rf = a.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 500; rf.Q.value = 0.6;
  const rumoreG = a.createGain(); rumoreG.gain.value = 0;
  r.connect(rf).connect(rumoreG).connect(master);
  o1.start(quando); o2.start(quando); r.start(quando);
  motore = { o1, o2, filtro, g, rumoreG };
}

/** Il motore segue la velocità di scroll (0-240). `presente` = 0 lo zittisce (fuori dal percorso). */
export function giri(kmh: number, presente: number) {
  if (!motore || !ac) return;
  const t = ac.currentTime, v = Math.min(1, kmh / 240);
  motore.o1.frequency.setTargetAtTime(34 + v * 70, t, 0.25);
  motore.o2.frequency.setTargetAtTime((34 + v * 70) * 2.02, t, 0.25);
  motore.filtro.frequency.setTargetAtTime(260 + v * 900, t, 0.25);
  motore.g.gain.setTargetAtTime((0.03 + v * 0.07) * presente, t, 0.3);
  motore.rumoreG.gain.setTargetAtTime(v * 0.05 * presente, t, 0.3);
}

export function fermaMotore() {
  if (!motore || !ac) return;
  const m = motore, t = ac.currentTime;
  m.o1.frequency.setTargetAtTime(20, t, 0.15);
  m.g.gain.setTargetAtTime(0, t, 0.12); m.rumoreG.gain.setTargetAtTime(0, t, 0.12);
  setTimeout(() => { try { m.o1.stop(); m.o2.stop(); } catch {} }, 900);
  motore = null;
}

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
