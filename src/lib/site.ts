export const SITO = 'https://miglio.digital';
export const GA_ID = 'G-FK4163ZK16';
/** Token di Cloudflare Web Analytics (pubblico per natura: finisce nell'HTML). Vuoto = beacon disattivato. */
export const CF_BEACON = import.meta.env.PUBLIC_CF_BEACON ?? '';

export const LINK = {
  gpBoara: 'https://miglio100588.github.io/gp-boara-2027/',
  telegram: 'https://t.me/miglio100588',
  /** Formato ufficiale dei nomi utente WhatsApp (faq.whatsapp.com): wa.me/<nomeutente>, senza numero. */
  whatsapp: 'https://wa.me/miglio100588',
  linkedin: 'https://www.linkedin.com/in/albertomigliorini88/',
  github: 'https://github.com/miglio100588',
  ideagrafica: 'https://www.ideacalcio.net/ideagrafica',
  sommelite: 'https://sommelite.it/',
  archivio1951: 'https://occhiobello-1951.it/archivio/?vista=filmati#a-500',
  film: 'https://protezionecivileocchiobello.it/2026/11/18/75-anni-rotta-po-video-alluvione-polesine-1951/',
  hpRepo: 'https://github.com/miglio100588/hp-laserjet-p1006-linux-mint-ubuntu',
  amazon: (asin: string) => `https://www.amazon.it/dp/${asin}`,
  pappaAsin: 'B0HMJR7MLJ',
};

export const telegramPrecompilato = (testo: string) => `${LINK.telegram}?text=${encodeURIComponent(testo)}`;
export const whatsappPrecompilato = (testo: string) => `${LINK.whatsapp}?text=${encodeURIComponent(testo)}`;
