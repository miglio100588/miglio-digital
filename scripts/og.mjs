// Genera le immagini Open Graph 1200×630 con Playwright (serve `astro preview` attivo).
// Uso: node scripts/og.mjs http://localhost:4330 [percorso-chrome]
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://localhost:4321';
const exe = process.argv[3];
const b = await chromium.launch(exe ? { executablePath: exe } : {});
const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
await ctx.addInitScript(() => localStorage.setItem('consenso', 'denied'));
const p = await ctx.newPage();
const nasc = '.consenso,.top,.salta,.scendi,.hud,.ferma{display:none!important}';
// home: l'hero col cruscotto acceso
await p.goto(base + '/', { waitUntil: 'load' });
await p.addStyleTag({ content: nasc + '.hero{min-height:630px!important;padding:20px 16px!important}.elica,.vento{display:none!important}' });
await p.waitForFunction(() => document.getElementById('mondo')?.classList.contains('pronto'), null, { timeout: 15000 });
await p.waitForTimeout(800);
await p.screenshot({ path: 'public/og/home.jpg', type: 'jpeg', quality: 82 });
// libri: l'hero della pagina
for (const [u, f] of [['/officina/zio-oreste/e-ora-della-pappa/', 'pappa'], ['/officina/zio-oreste/libri-da-colorare/', 'colorare']]) {
  await p.goto(base + u, { waitUntil: 'load' });
  await p.addStyleTag({ content: nasc + '.testata .briciole,.testata .lingua{display:none}.pagina{padding-top:10px}' });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `public/og/${f}.jpg`, type: 'jpeg', quality: 82 });
}
await b.close();
