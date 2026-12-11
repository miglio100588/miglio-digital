// Scena della home: tutto in CSS 3D, disegnato e mosso dalla scheda grafica.
// Nessun ridisegno: a ogni fotogramma cambiano solo un transform (la strada che scorre) e qualche opacità.
//
// Geometria: il prato è un piano orizzontale sotto l'occhio (rotateX(-90deg)), con l'orizzonte esattamente
// sulla riga `hz` grazie a perspective-origin. La camera è alta CAM px sopra il piano; P è la prospettiva.

const T = 1200; // periodo degli alberi e dei papaveri
const TG = 150; // periodo del prato e della ghiaia: corto, così il piano non arriva mai dietro la telecamera (Chrome lo taglierebbe a pezzi)
const LUNGO = 7200; // profondità del piano
const LARGO = 9000; // larghezza del piano
const VIA = 150; // larghezza della strada
const MARGINE = 24; // il piano arriva un po' oltre il bordo inferiore dello schermo

/* cielo: stessa palette del mockup (alba, giorno, pomeriggio, tramonto, sera, notte) */
const ORE: [number, string, string, string][] = [
  [0, '#3a3d5a', '#a98f9e', '#f2b393'],
  [0.28, '#4e86c4', '#9cc4e8', '#d6e6f2'],
  [0.58, '#8f9db0', '#c4c2c6', '#e29a84'],
  [0.78, '#3a3354', '#8a5a6e', '#e0865a'],
  [0.9, '#14182e', '#2a2f48', '#4a3a48'],
  [1, '#070912', '#10142a', '#1c1e34'],
];
const tri = (p: number, a: number, b: number, c: number) => Math.max(0, Math.min(1, Math.min((p - a) / (b - a), (c - p) / (c - b)) * 1.8));
const pesoOra = (p: number, i: number) => {
  const a = ORE[i - 1]?.[0], b = ORE[i][0], c = ORE[i + 1]?.[0];
  if (p <= b) return a === undefined ? 1 : Math.max(0, (p - a) / (b - a));
  return c === undefined ? 1 : Math.max(0, (c - p) / (c - b));
};

let rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

export interface Scena { aggiorna(p: number, avanti: number, inclina: number): void; misura(W: number, H: number): void; hz: () => number }

export function creaScena(root: HTMLElement, mob: () => boolean): Scena {
  root.innerHTML = '';
  const el = (cls: string, parent: HTMLElement = root, tag = 'div') => { const d = document.createElement(tag); d.className = cls; parent.appendChild(d); return d; };

  /* cielo: gradienti per le ore, poi le foto delle nuvole, poi stelle, sole e luna */
  const ore = ORE.map(([, a, b, c]) => { const d = el('cl'); d.style.background = `linear-gradient(${a},${b} 70%,${c})`; return d; });
  const foto = [['giorno', 0.1, 0.28, 0.48], ['tramonto', 0.36, 0.56, 0.74], ['rosa', 0.62, 0.74, 0.88]].map(([n, a, b, c]) => {
    const d = el('cl foto ' + n); return { d, a: +a, b: +b, c: +c };
  });
  const stelle = el('cl stelle');
  const sole = el('sole'), luna = el('luna');
  const colli = el('colli');
  const fondo = el('fondo'); // colore del prato dietro il piano, così i bordi lontani non mostrano il cielo

  /* il piano: prato + strada, con alberi e papaveri in piedi */
  const suolo = el('suolo');
  const nastro = el('nastro', suolo); // prato e strada: scorrono di TG in TG
  el('via', nastro);
  const oggetti = el('oggetti', suolo); // alberi e papaveri: scorrono di T in T
  const vicini: { d: HTMLElement; y: number }[] = []; // quelli del primo periodo, che a fine giro passano sotto lo schermo
  const N = Math.ceil((LUNGO + T) / T);
  for (let k = 0; k < N; k++) {
    rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); // stesso motivo in ogni periodo
    for (let j = 0; j < 4; j++) { // uguale in ogni periodo: il motivo si ripete senza salti
      const lato = j % 2 ? 1 : -1, x = lato * (VIA / 2 + 170 + rnd() * 1400), y = k * T + (j + rnd() * 0.8) * (T / 4), h = 170 + rnd() * 110;
      const a = el('albero', oggetti); if (k === 0) vicini.push({ d: a, y });
      a.style.cssText = `left:${(LARGO / 2 + x - h * 0.55).toFixed(0)}px;top:${(y - h).toFixed(0)}px;width:${(h * 1.1).toFixed(0)}px;height:${h.toFixed(0)}px${rnd() < 0.5 ? ';--fl:-1' : ''}`;
    }
    if (k < 3) for (let j = 0; j < 6; j++) { // papaveri solo vicino: lontano non si vedono e costerebbero strati
      const lato = j % 2 ? 1 : -1, x = lato * (VIA / 2 + 8 + rnd() * 40), y = k * T + rnd() * T;
      const f = el('fiori', oggetti); if (k === 0) vicini.push({ d: f, y });
      f.style.cssText = `left:${(LARGO / 2 + x - 22).toFixed(0)}px;top:${(y - 22).toFixed(0)}px`;
    }
  }
  const nebbia = el('nebbia');
  const tinta = el('tinta'); // sera e notte sul prato
  const lucciole = el('lucciole');
  for (let i = 0; i < 14; i++) { const l = el('lu', lucciole); l.style.cssText = `left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;animation-delay:${(-rnd() * 6).toFixed(2)}s;animation-duration:${(4 + rnd() * 4).toFixed(2)}s`; }

  let hz = 0, P = 0, CAM = 0, H = 0;
  /* W e H arrivano da fuori: sul telefono H è l'altezza «grande» e stabile, così la barra degli indirizzi che compare e scompare non fa saltare la scena */
  function misura(W: number, Hs: number) {
    H = Hs;
    hz = Math.round(H * (mob() ? 0.5 : 0.52));
    P = Math.round(Math.max(W, H) * 0.62);
    CAM = Math.round((H - hz) * 0.42);
    const zVicino = P - (CAM * P) / (H - hz + MARGINE); // dove il piano incontra il bordo inferiore
    root.style.setProperty('--hz', hz + 'px');
    root.style.perspective = P + 'px';
    root.style.perspectiveOrigin = `50% ${hz}px`;
    suolo.style.cssText = `top:${hz + CAM}px;width:${LARGO}px;height:${LUNGO}px;margin-left:${-LARGO / 2}px;transform:translateZ(${zVicino.toFixed(1)}px) rotateX(-90deg)`;
  }
  misura(innerWidth, innerHeight);

  const ultimo: Record<string, string> = {};
  const set = (d: HTMLElement, k: string, v: string, id: string) => { if (ultimo[id] !== v) { ultimo[id] = v; (d.style as any)[k] = v; } };

  function aggiorna(p: number, avanti: number, inclina: number) {
    /* la strada avanza: il motivo si ripete ogni T, quindi basta il resto della divisione */
    const off = ((avanti % T) + T) % T, offG = ((avanti % TG) + TG) % TG;
    set(nastro, 'transform', `translate3d(0,${(-offG).toFixed(1)}px,0)`, 'n');
    set(oggetti, 'transform', `translate3d(0,${(-off).toFixed(1)}px,0)`, 'g');
    /* un oggetto passato sotto il bordo dello schermo si nasconde, prima di finire dietro la telecamera */
    vicini.forEach((v, i) => set(v.d, 'visibility', v.y - off < -40 ? 'hidden' : 'visible', 'v' + i));
    ore.forEach((d, i) => set(d, 'opacity', pesoOra(p, i).toFixed(3), 'o' + i));
    foto.forEach((f, i) => set(f.d, 'opacity', tri(p, f.a, f.b, f.c).toFixed(3), 'f' + i));
    const notte = Math.max(0, (p - 0.84) / 0.16), sera = tri(p, 0.6, 0.82, 1.2);
    set(stelle, 'opacity', notte.toFixed(3), 's');
    const sw = tri(p, 0.4, 0.6, 0.78);
    set(sole, 'opacity', sw.toFixed(3), 'so');
    set(sole, 'transform', `translate3d(0,${(sw * -40 + (1 - sw) * 30).toFixed(1)}px,0)`, 'st');
    set(luna, 'opacity', notte.toFixed(3), 'lu');
    set(tinta, 'opacity', Math.min(1, sera * 0.55 + notte * 0.6).toFixed(3), 't');
    set(tinta, 'background', notte > 0.2 ? 'rgba(8,10,26,.85)' : 'rgba(60,28,30,.6)', 'tb');
    set(nebbia, 'opacity', (Math.max(0.45, 1 - p / 0.25) * (1 - notte * 0.5)).toFixed(3), 'ne');
    set(colli, 'filter', `brightness(${(1 - notte * 0.75 - sera * 0.25).toFixed(2)})`, 'co');
    set(lucciole, 'opacity', notte.toFixed(2), 'lc');
  }
  return { aggiorna, misura, hz: () => hz };
}
