# Licenze di codice di terzi

Il sito non carica nulla da reti esterne (nessuna CDN, nessuna libreria): il codice di terzi che contiene è stato **adattato e copiato nel progetto**, e qui sotto c'è l'avviso di copyright che la licenza richiede.

## LiquidLens (effetto «Liquid Glass» sulla barra delle schede)

- Origine: <https://github.com/DevBehindYou/LiquidLens> · licenza **MIT** · © 2026 Ashutosh Sharma (DevBehindYou)
- Che cosa è stato preso: l'**idea e il calcolo** della mappa di spostamento per la rifrazione dei bordi (profilo di bordo convesso «squircle», legge di Snell con indice 1 → 1,5, distanza con segno dal rettangolo arrotondato, canali R/G = spostamento in x/y con 128 = nessuno spostamento, filtro SVG `feImage` + `feDisplacementMap`, tre passate sfalsate per l'aberrazione cromatica).
- Dove sta: `app/js/31b-vetro.js` (funzioni `profilo`, `camp`, `sd`, `mappaSpostamento`, `filtro`). Il codice è riscritto in italiano, in JavaScript senza dipendenze e con correzioni proprie (bitmap grande quanto l'elemento, ombra gemella, livelli di compatibilità: vedi `docs/ARCHITETTURA.md`).
- Che cosa NON è stato preso: i componenti React/Vue, i pacchetti npm, i token CSS e gli altri componenti della libreria.

```
MIT License

Copyright (c) 2026 Ashutosh Sharma (DevBehindYou)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

«Liquid Glass» è un linguaggio di design di Apple Inc. LiquidLens è un'implementazione indipendente della comunità e non è affiliata né approvata da Apple Inc.; lo stesso vale per questo progetto.

## Plus Jakarta Sans (carattere dei testi e dei numeri)

- Origine: <https://github.com/tokotype/PlusJakartaSans> · licenza **SIL Open Font License 1.1** · © 2020 The Plus Jakarta Sans Project Authors
- Che cosa è stato preso: il file `plus-jakarta-sans-latin-wght.woff2` (sottoinsieme latino, peso variabile 200–800, 27 KB) dal pacchetto `@fontsource-variable/plus-jakarta-sans` 5.2.8. Non è stato modificato.
- Dove sta: `app/fonts/` (con il testo della licenza in `OFL.txt`, come richiede la licenza). Viene dichiarato in `app/css/14a-stile-sportivo.css` e finisce nella copia per l'uso senza rete come ogni altro file dell'app.
- Il sito continua a non caricare nulla da reti esterne: il carattere è servito dallo stesso indirizzo dell'app.
