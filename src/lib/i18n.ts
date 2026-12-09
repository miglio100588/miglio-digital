import it from '../i18n/it.json';
import en from '../i18n/en.json';

export type Lang = 'it' | 'en';
export const testi = { it, en } as const;
export const t = (lang: Lang) => testi[lang];

/** Path IT ("/side-gigs/") → path nella lingua richiesta ("/en/side-gigs/"). */
export const percorso = (lang: Lang, p: string) => (lang === 'en' ? '/en' + p : p);
