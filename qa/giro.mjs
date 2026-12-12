// Giro critico simulato su telefono in verticale: scorre tutta la home a piccoli passi come un dito,
// fotografa, e raccoglie errori, salti di layout, sovrapposizioni, overflow orizzontale, salti della scena al resize della barra.
// Uso: node qa/giro.mjs URL [chrome] [cartella-screenshot] [larghezza] [altezza]
import { chromium } from 'playwright';
const [url = 'http://localhost:4330/', exe, out, ww = '412', hh = '915'] = process.argv.slice(2);
const W = +ww, H = +hh;
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36' });
await ctx.addInitScript(() => {
  localStorage.setItem('consenso', 'denied'); localStorage.setItem('audio', 'off');
  window.__cls = 0; window.__shifts = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push([Math.round(scrollY), e.value.toFixed(4), (e.sources || []).map((s) => s.node?.className || s.node?.nodeName).join('|')]); } }).observe({ type: 'layout-shift', buffered: true });
});
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
p.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
p.on('response', (r) => { if (r.status() >= 400) errs.push('http ' + r.status() + ' ' + r.url()); });
await p.goto(url, { waitUntil: 'load' });
await p.waitForTimeout(1500);
const note = [];
const controlla = async (tag) => {
  const r = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('overflow orizzontale ' + document.documentElement.scrollWidth);
    const vis = (el) => { const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) return null; const r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight ? r : null; };
    const nav = document.querySelector('.top').getBoundingClientRect();
    const blocchi = ['.cart', '.p-tit', '.hud.on', '.quadro', '.interr', '.box-o', '.pz', '.chi', '.scendi'].flatMap((s) => [...document.querySelectorAll(s)]).map((e) => [e, vis(e)]).filter(([, r]) => r);
    for (const [e, r] of blocchi) {
      const nome = e.className.split(' ')[0] + (e.querySelector('.a') ? ':' + e.querySelector('.a').textContent.slice(0, 4) : '');
      if (r.left < -1 || r.right > innerWidth + 1) out.push(nome + ' esce di lato ' + Math.round(r.left) + '..' + Math.round(r.right));
      if (r.top < nav.bottom - 2 && r.bottom > nav.top && e.closest('#percorso, .cart')) out.push(nome + ' sotto il menu');
    }
    const cart = blocchi.filter(([e]) => e.classList.contains('cart'));
    const tit = blocchi.find(([e]) => e.classList.contains('p-tit'));
    for (const [e, r] of cart) { if (tit && !(r.bottom < tit[1].top || r.top > tit[1].bottom)) out.push('cartello sopra il titolo del percorso'); }
    // testo troppo piccolo
    return { y: Math.round(scrollY), hz: getComputedStyle(document.getElementById('mondo')).getPropertyValue('--hz'), out };
  });
  for (const o of r.out) note.push(`[${tag} y=${r.y}] ${o}`);
  return r;
};
await controlla('inizio');
if (out) await p.screenshot({ path: `${out}/g00-hero.png` });
// scroll a "colpi di dito": 120 px alla volta, 16 ms tra un passo e l'altro, foto ogni ~1.2 schermi
const tot = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
let y = 0, n = 1, prossimaFoto = H * 1.2;
const t0 = Date.now();
while (y < tot) {
  y = Math.min(tot, y + 120);
  await p.evaluate((y) => scrollTo(0, y), y);
  await p.waitForTimeout(16);
  if (y >= prossimaFoto || y === tot) {
    await p.waitForTimeout(500);
    await controlla('s' + n);
    if (out) await p.screenshot({ path: `${out}/g${String(n).padStart(2, '0')}.png` });
    n++; prossimaFoto += H * 1.2;
  }
}
console.log('scroll totale', tot, 'px in', Date.now() - t0, 'ms, foto', n);
// la barra degli indirizzi che compare e scompare: la scena non deve saltare
await p.evaluate(() => { const pc = document.getElementById('percorso'); scrollTo(0, pc.offsetTop + pc.offsetHeight * 0.3); });
await p.waitForTimeout(600);
const prima = await p.evaluate(() => [getComputedStyle(document.getElementById('mondo')).getPropertyValue('--hz'), scrollY, document.querySelector('.cart[style*="opacity: 0."], .cart[style*="opacity: 1"]')?.style.transform]);
if (out) await p.screenshot({ path: `${out}/barra-a.png` });
await p.setViewportSize({ width: W, height: H - 56 });
await p.waitForTimeout(600);
const dopo = await p.evaluate(() => [getComputedStyle(document.getElementById('mondo')).getPropertyValue('--hz'), scrollY, document.querySelector('.cart[style*="opacity: 0."], .cart[style*="opacity: 1"]')?.style.transform]);
if (out) await p.screenshot({ path: `${out}/barra-b.png` });
console.log('barra indirizzi: prima', JSON.stringify(prima), '\n                 dopo ', JSON.stringify(dopo));
await p.setViewportSize({ width: W, height: H });
const cls = await p.evaluate(() => [window.__cls.toFixed(3), window.__shifts.slice(0, 12)]);
console.log('CLS', cls[0], JSON.stringify(cls[1]));
console.log('NOTE (' + note.length + '):'); [...new Set(note)].slice(0, 60).forEach((x) => console.log(' ', x));
console.log('ERRORI (' + errs.length + '):'); [...new Set(errs)].slice(0, 30).forEach((x) => console.log(' ', x));
await b.close();
