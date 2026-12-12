// Scena della home: tutto in CSS 3D, disegnato e mosso dalla scheda grafica.
// Nessun ridisegno: a ogni fotogramma cambiano solo un transform (la strada che scorre) e qualche opacità.
//
// Geometria: il prato è un piano orizzontale sotto l'occhio (rotateX(-90deg)), con l'orizzonte esattamente
// sulla riga `hz` grazie a perspective-origin. La camera è alta CAM px sopra il piano; P è la prospettiva.

const T = 1200; // periodo degli alberi e dei papaveri
const TG = 150; // periodo del prato e della ghiaia: corto, così il piano non arriva mai dietro la telecamera (Chrome lo taglierebbe a pezzi)
const LUNGO = 7200; // profondità del piano (per gli oggetti)
const VICINO = 3000; // fin dove arrivano prato e strada in 3D
const LARGO = 9000; // larghezza del piano
const VIA = 150; // larghezza della strada
const MARGINE = 24;
const LONTANO = 4600; // oltre questa distanza gli oggetti sono spariti nella foschia // il piano arriva un po' oltre il bordo inferiore dello schermo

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

export interface Scena { aggiorna(p: number, avanti: number, oltre: number): void; misura(W: number, H: number): void; hz: () => number }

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
  const coda = el('coda'); // la strada oltre la fine del piano: un triangolo piatto che la porta fino all'orizzonte

  /* il piano: prato + strada, con alberi e papaveri in piedi */
  /* due scene 3D separate: il terreno (sempre dietro) e gli oggetti in piedi. Così il telefono non deve ordinare gli alberi insieme al prato */
  const terra = el('suolo');
  const nebbia = el('nebbia'); // la foschia sta sopra il prato ma dietro agli alberi: quelli vicini restano nitidi
  const suolo = el('suolo');
  /* il prato è a fasce: vicino a piena risoluzione, lontano a risoluzione ridotta (R), oltre solo il colore di `fondo`.
     Un piano unico e grande costringe il telefono a disegnare centinaia di milioni di pixel e finisce la memoria grafica.
     Ogni fascia è grande 1/R e poi ingrandita R volte: il browser la disegna piccola. */
  /* oltre VICINO il piano 3D non c'è più: il telefono lo disegnava a piena risoluzione fino all'orizzonte e finiva la memoria grafica.
     Lì sotto restano la strada piatta (`coda`) e il colore del prato (`fondo`), coperti dalla foschia */
  const FASCE = [{ y0: 750, y1: VICINO, R: 3 }, { y0: 0, y1: 750, R: 1 }].map((f) => ({ ...f, d: el('prato', terra), w: 0, x0: 0 }));
  const via = el('via', terra); // la strada: stretta, lunga fino all'orizzonte, nitida
  const oggetti = el('oggetti', suolo); // alberi e papaveri: scorrono di T in T
  const tutti: { d: HTMLElement; y: number }[] = []; // ogni oggetto: sbiadisce con la distanza (foschia) e si nasconde quando passa sotto lo schermo
  const N = 4; // oltre i 4 periodi (4,8 km di strada finta) gli alberi sono puntini: non servono
  for (let k = 0; k < N; k++) {
    rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); // stesso motivo in ogni periodo
    for (let j = 0; j < 4; j++) { // uguale in ogni periodo: il motivo si ripete senza salti
      const lato = j % 2 ? 1 : -1, x = lato * (VIA / 2 + 170 + rnd() * 1400), y = k * T + (j + rnd() * 0.8) * (T / 4), h = 170 + rnd() * 110;
      const a = el('albero', oggetti); tutti.push({ d: a, y });
      a.style.cssText = `left:${(LARGO / 2 + x - h * 0.55).toFixed(0)}px;top:${(y - h).toFixed(0)}px;width:${(h * 1.1).toFixed(0)}px;height:${h.toFixed(0)}px${rnd() < 0.5 ? ';--fl:-1' : ''}`;
    }
    if (k < 2) for (let j = 0; j < 6; j++) { // papaveri solo vicino: lontano non si vedono e costerebbero strati
      const lato = j % 2 ? 1 : -1, x = lato * (VIA / 2 + 8 + rnd() * 40), y = k * T + rnd() * T;
      const f = el('fiori', oggetti); tutti.push({ d: f, y });
      f.style.cssText = `left:${(LARGO / 2 + x - 22).toFixed(0)}px;top:${(y - 22).toFixed(0)}px`;
    }
  }
  const tinta = el('tinta'); // sera e notte sul prato
  const lucciole = el('lucciole');
  for (let i = 0; i < 14; i++) { const l = el('lu', lucciole); l.style.cssText = `left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;animation-delay:${(-rnd() * 6).toFixed(2)}s;animation-duration:${(4 + rnd() * 4).toFixed(2)}s`; }

  let hz = 0, P = 0, CAM = 0, H = 0;
  /* W e H arrivano da fuori: sul telefono H è l'altezza «grande» e stabile, così la barra degli indirizzi che compare e scompare non fa saltare la scena */
  /* l'ultimo tratto della strada e del prato in 3D sfuma nel piatto, così non si vede dove finiscono */
  const sfuma = (alto: number, fine: number) => `linear-gradient(#000 ${Math.max(0, alto - fine)}px,transparent ${alto}px)`;
  function misura(W: number, Hs: number) {
    H = Hs;
    hz = Math.round(H * (mob() ? 0.5 : 0.52));
    P = Math.round(Math.max(W, H) * 0.62);
    CAM = Math.round((H - hz) * 0.42);
    const zVicino = P - (CAM * P) / (H - hz + MARGINE); // dove il piano incontra il bordo inferiore
    root.style.setProperty('--hz', hz + 'px');
    root.style.perspective = P + 'px';
    root.style.perspectiveOrigin = `50% ${hz}px`;
    terra.style.cssText = suolo.style.cssText = `top:${hz + CAM}px;width:${LARGO}px;height:${LUNGO}px;margin-left:${-LARGO / 2}px;transform:translateZ(${zVicino.toFixed(1)}px) rotateX(-90deg)`;
    /* larghezza che serve a una profondità y: quanto si vede di lato, più un margine */
    const d0 = P - zVicino, mezza = (y: number) => ((W / 2 + 60) * (d0 + y)) / P;
    for (const f of FASCE) {
      const w = Math.min(LARGO, Math.ceil((2 * mezza(f.y1 + TG)) / 600) * 600); // multiplo di 600: il motivo del prato combacia tra le fasce
      f.w = w; f.x0 = LARGO / 2 - w / 2;
      f.d.style.cssText = `width:${w / f.R}px;height:${(f.y1 - f.y0 + TG) / f.R}px;background-size:${300 / f.R}px ${150 / f.R}px` + (f.y1 === VICINO ? `;-webkit-mask-image:${sfuma((f.y1 - f.y0) / f.R, 1100 / f.R)};mask-image:${sfuma((f.y1 - f.y0) / f.R, 1100 / f.R)}` : '');
    }
    via.style.cssText = `left:${LARGO / 2 - VIA / 2}px;height:${VICINO + TG}px;-webkit-mask-image:${sfuma(VICINO, 1100)};mask-image:${sfuma(VICINO, 1100)}`;
    /* dove finisce il piano sullo schermo, e quanto è larga lì la strada */
    /* la strada disegnata anche piatta, dall'orizzonte al fondo dello schermo: se il telefono non fa in tempo a disegnare
       la parte lontana del piano 3D, sotto c'è comunque la strada (i bordi in prospettiva sono rette che partono dal punto di fuga) */
    const yB = H + 40, mz = ((VIA / 2) * (yB - hz)) / CAM;
    coda.style.cssText = `left:calc(50% - ${mz.toFixed(2)}px);width:${(2 * mz).toFixed(2)}px;top:${hz - 1}px;height:${(yB - hz + 1).toFixed(1)}px`;
  }
  misura(innerWidth, innerHeight);

  const ultimo: Record<string, string> = {};
  const set = (d: HTMLElement, k: string, v: string, id: string) => { if (ultimo[id] !== v) { ultimo[id] = v; (d.style as any)[k] = v; } };
  /* opacità: uno strato a zero viene proprio tolto dal disegno (sul telefono gli strati trasparenti a tutto schermo costano comunque) */
  const op = (d: HTMLElement, v: number, id: string, vicino = 0) => {
    const pronto = v < 0.002 && vicino > 0.002; // sta per comparire: quasi invisibile ma già disegnato
    set(d, 'opacity', pronto ? '0.004' : v.toFixed(3), id); set(d, 'visibility', v < 0.002 && !pronto ? 'hidden' : 'visible', id + 'v');
  };
  const D = 0.07; // quanto prima (in avanzamento del percorso) uno strato viene preparato
  const prima = (f: (q: number) => number, p: number) => Math.max(f(p - D), f(p + D));

  /* `oltre`: quanto si è andati dopo la fine del percorso. Lì il terreno sfuma e non si disegna più: sotto l'officina resta solo il cielo */
  function aggiorna(p: number, avanti: number, oltre: number) {
    /* la strada avanza: il motivo si ripete ogni T, quindi basta il resto della divisione */
    const off = ((avanti % T) + T) % T, offG = ((avanti % TG) + TG) % TG;
    FASCE.forEach((f, i) => set(f.d, 'transform', `translate3d(${f.x0}px,${(f.y0 - offG).toFixed(1)}px,0) scale(${f.R})`, 'p' + i + f.w));
    set(via, 'transform', `translate3d(0,${(-offG).toFixed(1)}px,0)`, 'n');
    set(oggetti, 'transform', `translate3d(0,${(-off).toFixed(1)}px,0)`, 'g');
    /* un oggetto passato sotto il bordo dello schermo si nasconde, prima di finire dietro la telecamera */
    /* distanza di ogni oggetto: lontano sbiadisce nella foschia (e così non «spunta» quando il motivo ricomincia), vicino sotto lo schermo sparisce */
    tutti.forEach((v, i) => {
      const d = v.y - off;
      const a = d < -40 ? 0 : Math.max(0, Math.min(1, (LONTANO - d) / 1500));
      op(v.d, Math.round(a * 20) / 20, 'v' + i);
    });
    const terreno = 1 - Math.max(0, Math.min(1, (oltre - 0.01) / 0.05));
    op(terra, terreno, 'te'); op(suolo, terreno, 'su'); op(coda, terreno, 'cd'); op(fondo, terreno, 'fo');
    [terra, suolo, coda, fondo].forEach((d, i) => set(d, 'display', terreno ? '' : 'none', 'dn' + i));
    ore.forEach((d, i) => op(d, pesoOra(p, i), 'o' + i, prima((q) => pesoOra(q, i), p)));
    foto.forEach((f, i) => op(f.d, tri(p, f.a, f.b, f.c), 'f' + i, prima((q) => tri(q, f.a, f.b, f.c), p)));
    const notteDi = (q: number) => Math.max(0, (q - 0.84) / 0.16), notte = notteDi(p), sera = tri(p, 0.6, 0.82, 1.2), notteVicina = prima(notteDi, p);
    op(stelle, notte, 's', notteVicina);
    const sw = tri(p, 0.4, 0.6, 0.78);
    op(sole, sw, 'so', prima((q) => tri(q, 0.4, 0.6, 0.78), p));
    set(sole, 'transform', `translate3d(0,${(sw * -40 + (1 - sw) * 30).toFixed(1)}px,0)`, 'st');
    op(luna, notte, 'lu', notteVicina);
    op(tinta, Math.min(1, sera * 0.55 + notte * 0.6), 't', prima((q) => tri(q, 0.6, 0.82, 1.2), p));
    set(tinta, 'background', notte > 0.2 ? 'rgba(8,10,26,.85)' : 'rgba(60,28,30,.6)', 'tb');
    /* la foschia prende il colore del cielo all'orizzonte, ora per ora */
    let r = 0, g = 0, b = 0, tot = 0;
    ORE.forEach((o, i) => { const w = pesoOra(p, i); if (!w) return; const c = parseInt(o[3].slice(1), 16); r += w * (c >> 16); g += w * ((c >> 8) & 255); b += w * (c & 255); tot += w; });
    const q = (x: number) => Math.round(x / tot / 6) * 6; // a gradini: il colore cambia di rado e non si ridisegna a ogni fotogramma
    set(nebbia, 'background', `linear-gradient(rgba(${q(r)},${q(g)},${q(b)},0),rgba(${q(r)},${q(g)},${q(b)},.6) 42%,rgba(${q(r)},${q(g)},${q(b)},.22) 70%,rgba(${q(r)},${q(g)},${q(b)},0))`, 'nb');
    set(nebbia, 'opacity', (0.75 * (1 - notte * 0.6)).toFixed(3), 'ne');
    set(colli, 'filter', `brightness(${(Math.round((1 - notte * 0.75 - sera * 0.25) * 20) / 20).toFixed(2)})`, 'co'); // a gradini: meno ridisegni
    op(lucciole, notte, 'lc', notteVicina);
  }
  return { aggiorna, misura, hz: () => hz };
}
