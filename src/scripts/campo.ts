/** Card IdeaGrafica: due giocatori che corrono lungo lo schema. Si ferma con la pausa o con reduced-motion. */
export function animaCampi() {
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll<SVGSVGElement>('.campo svg').forEach((svg) => {
    const path = svg.querySelector<SVGPathElement>('.schema');
    const g1 = svg.querySelector('.g1'), g2 = svg.querySelector('.g2');
    if (!path || !g1 || !g2) return;
    const L = path.getTotalLength();
    const metti = (a: number) => {
      const p1 = path.getPointAtLength(L * a), p2 = path.getPointAtLength(L * ((a + 0.35) % 1));
      g1.setAttribute('cx', String(p1.x)); g1.setAttribute('cy', String(p1.y));
      g2.setAttribute('cx', String(p2.x)); g2.setAttribute('cy', String(p2.y));
    };
    metti(0);
    if (ridotto) return;
    let t = 0, prima = 0, visibile = false;
    new IntersectionObserver(([e]) => { visibile = e.isIntersecting; }).observe(svg);
    const giro = (now: number) => {
      requestAnimationFrame(giro);
      const dt = prima ? now - prima : 0; prima = now;
      if (!visibile || document.documentElement.classList.contains('fermo') || document.documentElement.classList.contains('scorre')) { prima = now; return; }
      t += dt / 5000;
      const a = (1 - Math.cos(Math.PI * (t % 2))) / 2; // avanti e indietro, morbido
      metti(a);
    };
    requestAnimationFrame(giro);
  });
}
