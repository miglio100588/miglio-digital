// Misura la fluidità sul telefono vero (Android collegato via USB, debug attivo, suono spento).
// Prima: adb forward tcp:9333 localabstract:chrome_devtools_remote && adb reverse tcp:4330 tcp:4330, e apri la pagina in Chrome sul telefono.
// Uso: node qa/telefono.mjs [URL]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
const url = process.argv[2] || 'http://localhost:4330/';
const b = await chromium.connectOverCDP('http://localhost:9333');
const ctx = b.contexts()[0];
const p = ctx.pages().filter((x) => /4330|miglio[.-]digital/.test(x.url())).pop(); // l'ultima aperta è quella in primo piano
await p.goto(url + '?t=' + Date.now(), { waitUntil: 'load' });
await p.evaluate(() => { localStorage.setItem('consenso', 'denied'); localStorage.setItem('audio', 'off'); }); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2000);
const cdp = await ctx.newCDPSession(p);
// accendo
const r = await p.evaluate(() => { const b = document.querySelector('#key .placca').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0], y: r[1] }] }); await p.waitForTimeout(80);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(3000);
// misura fotogrammi durante swipe veri
await p.evaluate(() => { window.__f = []; let l = performance.now(); const g = (t) => { window.__f.push([t - l, scrollY]); l = t; if (window.__f.length < 5000) requestAnimationFrame(g); }; requestAnimationFrame(g);
  window.__lt = 0; new PerformanceObserver((x) => x.getEntries().forEach((e) => (window.__lt += e.duration))).observe({ type: 'longtask' }); });
let n = 0;
for (let i = 0; i < 26; i++) {
  await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 600, yDistance: -700, speed: 1300, gestureSourceType: 'touch', repeatCount: 1 });
  
}
const res = await p.evaluate(() => { const pc = document.getElementById('percorso'), of = document.getElementById('officina'), ch = document.getElementById('chi');
  const zona = (y) => y < pc.offsetTop ? 'hero' : y < pc.offsetTop + pc.offsetHeight - innerHeight ? 'percorso' : y < ch.offsetTop - innerHeight ? 'officina' : 'fine';
  const z = {}; window.__f.slice(5).forEach(([d, y]) => { const k = zona(y); (z[k] ||= []).push(d); });
  const o = {}; for (const k in z) { const f = z[k].sort((a, b) => a - b); o[k] = { n: f.length, fps: (1000 * f.length / f.reduce((s, x) => s + x, 0)).toFixed(0), p95: f[Math.floor(f.length * .95)].toFixed(1), lenti: f.filter((x) => x > 25).length }; }
  return { o, lt: Math.round(window.__lt) }; });
console.log(JSON.stringify(res));
await b.close().catch(() => {});
