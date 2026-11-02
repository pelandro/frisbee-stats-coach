// Numero progressivo delle versioni pubblicate (accanto al codice della versione): serve a dire «siamo alla 123» senza leggere un hash.
// Parte da `buildBase` (tools/hosting.json): l'ultimo numero già usato prima della prima pubblicazione che lo scrive nel sito.
// Regola: a ogni pubblicazione con contenuto diverso il numero sale di uno; ripubblicare lo stesso contenuto non lo cambia.

/* numero e codice dell'ultima versione pubblicata, ricavati dai messaggi dei commit di gh-pages (dal più recente) quando il sito non ha ancora build.json:
   ogni commit «Pubblica versione <codice di 12 caratteri> …» vale una versione */
export function prevFromLog(subjects, base) {
  const pubs = subjects.filter(s => /^Pubblica versione [0-9a-f]{12}\b/.test(s));
  if (!pubs.length) return null;
  return { n: base + pubs.length, v: pubs[0].match(/^Pubblica versione ([0-9a-f]{12})\b/)[1] };
}
/* prev = {n, v} dell'ultima pubblicata (o null se non ce n'è); version = codice del contenuto che si sta pubblicando */
export function nextBuild(prev, version, base) {
  if (!prev) return base + 1;
  return prev.v === version ? prev.n : prev.n + 1;
}
