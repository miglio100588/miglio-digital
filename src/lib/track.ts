/**
 * Misurazione GA4: un solo modulo.
 * - track(): invia un evento (se gtag non c'è ancora, finisce nella dataLayer e parte dopo).
 * - avviaTracciamento(): listener delegato su ogni click di <a> e <button>, più apertura delle FAQ.
 *
 * Regole del listener:
 *  1. data-track="nome_evento" vince sempre; i parametri arrivano dagli attributi data-p-* (data-p-channel → channel).
 *     access_request {project, channel, placement, lang}: richiesta via mail di provare un progetto su invito
 *  2. Link ad Amazon → book_amazon_click {book, asin}
 *  3. Link a Telegram / WhatsApp / LinkedIn / GitHub del profilo → contact_click {channel, lang}
 *  4. Link con data-project → project_click {project, destination}
 *  5. Altri link esterni → outbound_click {domain, url}
 *  6. Tutto il resto (link interni, pulsanti) → ui_click {label, destination}
 */
type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(nome: string, params: Params = {}) {
  window.dataLayer = window.dataLayer || [];
  const g = window.gtag || function () { window.dataLayer.push(arguments); };
  g('event', nome, params);
  if (localStorage.getItem('debug-track')) console.log('[track]', nome, params);
}

const lingua = () => document.documentElement.lang || 'it';

const CANALI: [RegExp, string][] = [
  [/(^|\.)t\.me$|telegram\./, 'telegram'],
  [/(^|\.)wa\.me$|whatsapp\.com$/, 'whatsapp'],
  [/linkedin\.com$/, 'linkedin'],
];

function canaleContatto(u: URL): string | undefined {
  for (const [re, c] of CANALI) if (re.test(u.hostname)) return c;
  // solo il profilo GitHub, non i repo dei progetti
  if (u.hostname === 'github.com' && /^\/miglio100588\/?$/.test(u.pathname)) return 'github';
  return undefined;
}

function paramsDaDataset(el: HTMLElement): Params {
  const p: Params = {};
  for (const [k, v] of Object.entries(el.dataset)) {
    if (k.startsWith('p') && k.length > 1 && k[1] === k[1].toUpperCase()) {
      p[k[1].toLowerCase() + k.slice(2)] = v === 'true' ? true : v === 'false' ? false : v;
    }
  }
  return p;
}

function etichetta(el: HTMLElement) {
  return (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function suClick(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.('a,button') as HTMLAnchorElement | HTMLButtonElement | null;
  if (!el || el.hasAttribute('data-notrack')) return;
  const nome = el.dataset.track;
  const params = paramsDaDataset(el);

  if (el instanceof HTMLAnchorElement && el.href) {
    let u: URL;
    try { u = new URL(el.href, location.href); } catch { return; }
    const esterno = u.origin !== location.origin;
    // mai l'indirizzo o il testo di una mail in Analytics
    const dest = u.protocol === 'mailto:' ? 'email' : esterno ? u.href.slice(0, 100) : u.pathname + u.hash;

    if (nome) return track(nome, { destination: dest, ...params });
    if (/amazon\./.test(u.hostname)) {
      const asin = (u.pathname.match(/\/dp\/([A-Z0-9]{10})/) || [])[1];
      return track('book_amazon_click', { book: el.dataset.book, asin, ...params });
    }
    const canale = canaleContatto(u);
    if (canale) return track('contact_click', { channel: canale, lang: lingua(), ...params });
    if (el.dataset.project) return track('project_click', { project: el.dataset.project, destination: dest });
    if (esterno) return track('outbound_click', { domain: u.hostname, url: u.href.slice(0, 100) });
    return track('ui_click', { label: etichetta(el), destination: dest });
  }
  if (nome) return track(nome, params);
  track('ui_click', { label: etichetta(el) });
}

export function avviaTracciamento() {
  document.addEventListener('click', suClick, { capture: true });
  // FAQ: <details> aperte
  document.addEventListener('toggle', (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d instanceof HTMLDetailsElement && d.open) {
      track('faq_open', { question: (d.querySelector('summary')?.textContent || '').trim().slice(0, 100) });
    }
  }, true);
}

/** Evento una sola volta quando l'elemento entra nello schermo. */
export function quandoVisibile(els: Iterable<Element>, cb: (el: Element) => void, soglia = 0.5) {
  const io = new IntersectionObserver((voci) => {
    for (const v of voci) if (v.isIntersecting) { io.unobserve(v.target); cb(v.target); }
  }, { threshold: soglia });
  for (const el of els) io.observe(el);
}
