# Da fare dopo il lancio

Note non bloccanti raccolte durante la costruzione di v2. I testi si correggono in `src/i18n/it.json` e `src/i18n/en.json`.

## Testi
- [ ] **Traduzioni inglesi da rivedere**: tutto `src/i18n/en.json` è una prima stesura.
- [ ] IdeaGrafica, film, HP, tablet: testi brevi scritti da me partendo dal mockup e dai repo; da rileggere.
- [ ] Alluvione: la data «14 novembre 1951» è storica; verifica che il film duri davvero 13:41 (dal mockup).
- [ ] Privacy: testo breve scritto da me, non è una consulenza legale. Aggiungere un contatto diretto (email) quando decidi.
- [ ] «E poi…»: Template video AI e Radici di famiglia restano senza pagina (come richiesto).

## Grafica
- [ ] Copertine vere dei libri al posto dei segnaposto (pappa, bosco, savana, doppio) e nelle immagini OG (`node scripts/og.mjs`).
- [ ] 404: il coniglio Zio Oreste è un disegno mio in SVG; se esiste l'illustrazione ufficiale, sostituirlo.
- [ ] Tema «Mario» dell'iPad del tifoso: omaggio generico (cielo, mattoncini, monete), nessun personaggio Nintendo. Da tenere così.

## Contatti
- [ ] WhatsApp: `wa.me/miglio100588?text=…` (formato ufficiale dei nomi utente). Verificare dal telefono che apra la chat e che il testo precompilato arrivi: `?text=` con i nomi utente non è documentato ufficialmente. Il nome utente deve essere attivo nell'app.
- [ ] Verificare dal telefono che Telegram precompili il messaggio (`t.me/miglio100588?text=…`).

## Misurazione
- [ ] GA4: segnare come eventi chiave contact_click e book_amazon_click appena compaiono in Amministrazione › Eventi (l'11/12 la lista era ancora vuota: GA4 impiega fino a 24-48 ore).
- [ ] Link al sito da profili esterni con UTM (chiedere ad Alberto prima di toccarli): LinkedIn, GitHub, Linktree, bio Telegram. La firma Gmail è già fatta (utm_source=gmail, utm_medium=email, utm_campaign=firma_email).
- [ ] Firma nell'app Gmail del telefono: va impostata dall'app (Impostazioni › account › Firma per dispositivi mobili), è separata da quella web.
- [ ] Dopo 3 e 7 giorni: Search Console › Pagine, GA4, errori di scansione.
- WhatsApp: Alberto segnala un errore col nome utente. Il link wa.me/<nomeutente> reindirizza a api.whatsapp.com/send/?username=… (verificato 12/12): capire se il nome utente è attivo e visibile nell'app e se l'app lo supporta su tutti i telefoni. Da approfondire.
