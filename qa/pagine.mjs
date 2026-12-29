// Fotografa tutte le pagine (telefono e desktop) e controlla font sintetizzati, testo che esce, testi lunghi centrati.
// Uso: node qa/pagine.mjs URL-base [chrome] [cartella]
import { chromium } from 'playwright';
const [base = 'http://localhost:4330', exe, out] = process.argv.slice(2);
const pagine = ['/', '/officina/', '/officina/zio-oreste/', '/officina/ideagrafica/', '/officina/sommelite/', '/officina/tablet-di-casa/', '/officina/alluvione-polesine-1951/', '/officina/hp-p1006-linux/', '/officina/gp-boara-polesine/', '/en/side-gigs/gp-boara-polesine/', '/privacy/', '/404.html', '/en/', '/en/side-gigs/'];
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}) });
for (const [w, h, nome] of [[412, 915, 'tel'], [1280, 800, 'desk']].filter((x) => !process.env.SOLO || x[2] === process.env.SOLO)) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
  await ctx.addInitScript(() => { localStorage.setItem('consenso', 'denied'); localStorage.setItem('audio', 'off'); });
  for (const u of pagine) {
    const p = await ctx.newPage();
    await p.goto(base + u, { waitUntil: 'load' }); await p.waitForTimeout(700);
    const r = await p.evaluate(async () => {
      await document.fonts.ready;
      const facce = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')}|${f.weight}|${f.style}`));
      const out = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') continue;
        const fam = s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), w = s.fontWeight, st = s.fontStyle === 'normal' ? 'normal' : 'italic';
        if (['Barlow Condensed', 'IBM Plex Mono', 'Instrument Serif', 'Inter'].includes(fam) && !facce.has(`${fam}|${w}|${st}`)) out.add(`FONT FINTO ${fam} ${w} ${st}: «${el.textContent.trim().slice(0, 30)}» <${el.tagName.toLowerCase()}.${el.className}>`);
        const r = el.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth + 2 && s.overflow !== 'visible' && s.overflowX !== 'auto') out.add(`TESTO TAGLIATO «${el.textContent.trim().slice(0, 30)}»`);
        if (r.right > innerWidth + 1 && r.width < innerWidth * 1.5 && !el.closest('.track')) out.add(`ESCE A DESTRA «${el.textContent.trim().slice(0, 30)}» ${Math.round(r.right)}`);
        if (s.textAlign === 'center' && r.height > parseFloat(s.lineHeight || 20) * 2.6 && el.textContent.trim().length > 90) out.add(`PARAGRAFO LUNGO CENTRATO «${el.textContent.trim().slice(0, 30)}»`);
        if (parseFloat(s.fontSize) < 12 && el.textContent.trim().length > 3) out.add(`TESTO PICCOLO ${s.fontSize} «${el.textContent.trim().slice(0, 30)}»`);
      }
      return [...out];
    });
    console.log(`\n[${nome}] ${u}`); r.forEach((x) => console.log('  ' + x));
    if (out) await p.screenshot({ path: `${out}/${nome}${u.replace(/\//g, '_') || '_'}.png`, fullPage: u !== '/' && u !== '/en/' });
    await p.close();
  }
  await ctx.close();
}
await b.close();
