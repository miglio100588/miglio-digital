// Misura la fluidità della home: frame time durante lo scroll, con CPU rallentata. Uso: node qa/perf.mjs URL [chrome] [throttle]
import { chromium } from 'playwright';
const [url = 'http://localhost:4321/', exe, thr = '4'] = process.argv.slice(2);
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
for (const [w, h, tag] of [[390, 844, 'mobile'], [1280, 800, 'desktop']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tag === 'mobile' ? 3 : 1 });
  await ctx.addInitScript(() => localStorage.setItem('consenso', 'denied'));
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('mondo')?.classList.contains('pronto'), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const dt = []; let last = performance.now(), run = true; let lt = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) lt += e.duration; }).observe({ type: 'longtask', buffered: false });
    const loop = (t) => { dt.push(t - last); last = t; if (run) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const tot = document.documentElement.scrollHeight - innerHeight;
    const t0 = performance.now();
    for (let i = 0; i <= 120; i++) { scrollTo(0, (tot * 0.7 * i) / 120); await new Promise((r) => setTimeout(r, 50)); }
    run = false;
    const s = dt.slice(2).sort((a, b) => a - b);
    const q = (x) => s[Math.floor(s.length * x)];
    return { frames: s.length, secs: ((performance.now() - t0) / 1000).toFixed(1), fps: (s.length / ((performance.now() - t0) / 1000)).toFixed(1), p50: q(0.5).toFixed(1), p90: q(0.9).toFixed(1), p99: q(0.99).toFixed(1), longTaskMs: Math.round(lt) };
  });
  console.log(tag, 'cpu x' + thr, JSON.stringify(r));
  await ctx.close();
}
await b.close();
