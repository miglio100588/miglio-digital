// Scorre tutto il percorso e controlla che i cartelli restino nella zona sicura (mai fuori schermo, mai due insieme).
// Uso: node qa/cartelli.mjs URL [chrome] [cartella-screenshot]
import { chromium } from 'playwright';
const [url = 'http://localhost:4330/', exe, out] = process.argv.slice(2);
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
let ko = 0;
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => localStorage.setItem('consenso', 'denied'));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('mondo')?.classList.contains('pronto'), null, { timeout: 30000 });
  await p.waitForTimeout(800);
  if (out) await p.screenshot({ path: `${out}/hero-${w}.png` });
  let fuori = 0, visti = new Set();
  for (let i = 1; i <= 40; i++) {
    const f = i / 40;
    await p.evaluate((f) => { const pc = document.getElementById('percorso'); scrollTo(0, pc.offsetTop + (pc.offsetHeight - innerHeight) * f); }, f);
    await p.waitForTimeout(i % 10 === 4 ? 2500 : 300);
    const vis = await p.evaluate(() => [...document.querySelectorAll('.cart')].filter((c) => +c.style.opacity > 0.05).map((c) => { const r = c.getBoundingClientRect(); return [c.querySelector('.a').textContent.slice(0, 4), Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    for (const v of vis) { visti.add(v[0]); if (v[1] < 0 || v[2] < 60 || v[3] > w || v[4] > h - 10) { fuori++; console.log('  fuori zona', w, f, v); } }
    if (vis.length > 1) { fuori++; console.log('  due cartelli insieme', w, f, JSON.stringify(vis)); }
    if (i % 10 === 4) { console.log(w, 'p', f.toFixed(2), JSON.stringify(vis)); if (out) await p.screenshot({ path: `${out}/p${f.toFixed(2)}-${w}.png` }); }
  }
  console.log(w, 'cartelli visti:', visti.size, '| problemi:', fuori, '| errori:', errs.length ? errs.slice(0, 3) : 'nessuno');
  ko += fuori + errs.length;
  await ctx.close();
}
await b.close();
process.exit(ko ? 1 : 0);
