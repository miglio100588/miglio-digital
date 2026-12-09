// axe-core (WCAG 2.1 AA) su tutte le pagine del sito buildato. Uso: node qa/axe.mjs http://localhost:4321 [chrome]
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
const base = process.argv[2] || 'http://localhost:4321';
const exe = process.argv[3];
const xml = readFileSync('dist/sitemap-0.xml', 'utf8');
const urls = [...xml.matchAll(/<loc>https:\/\/miglio\.digital([^<]*)<\/loc>/g)].map((m) => m[1]).concat(['/404.html', '/en/404.html']);
const b = await chromium.launch(exe ? { executablePath: exe } : {});
let tot = 0;
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  for (const u of urls) {
    await p.goto(base + u, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (r.violations.length || sw > w) {
      tot += r.violations.length + (sw > w ? 1 : 0);
      console.log(`✗ ${w} ${u}${sw > w ? ` scroll orizzontale ${sw}` : ''}`);
      for (const v of r.violations) console.log(`   ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes[0].target.join(' ')}`);
    } else console.log(`✓ ${w} ${u}`);
  }
  await ctx.close();
}
await b.close();
console.log(tot ? `${tot} problemi` : 'axe: 0 violazioni');
process.exit(tot ? 1 : 0);
