/* iCloud al posto del servizio online della PWA. Il motore di sincronizzazione (versioni, conflitti, eliminazioni) resta
   quello di 34b/34c: crede di parlare con il suo servizio a un indirizzo interno, e a rispondere è il nativo con CloudKit.
   Non c'è accesso con email: l'identità è l'account Apple del dispositivo (un identificativo opaco dato da iCloud). */
import { UI } from '../../../app/js/00a-stato.js';
import { SY } from '../../../app/js/34b-sync-rete.js';
import { syLinkMerge, syncNow } from '../../../app/js/34c-sync-motore.js';
import { syRender } from '../../../app/js/36b-sync-pannelli.js';

export const CLOUD_URL = 'https://icloud.ultimate.invalid';   // mai contattato in rete: lo intercetta il nativo
let on = false, linking = false;

export const cloudOn = () => on;

/* prima dell'avvio dei moduli: servizio e «sessione» fittizi (34b li legge all'avvio) */
export function cloudSetup(user) {
  on = true;
  globalThis.FSC_SYNC = { url: CLOUD_URL, key: 'icloud' };
  globalThis.localStorage.setItem('ult-auth', JSON.stringify({ access_token: 'icloud', refresh_token: 'icloud', expires_at: 4102444800, user: { id: String(user), email: 'iCloud' } }));
}

/* Primo collegamento fra i TUOI dispositivi: si uniscono i dati senza chiedere (prima il motore salva una copia).
   Se invece l'archivio apparteneva a un altro account Apple, la domanda della PWA resta. */
export function cloudAutoLink() {
  if (!on || linking || !SY.ask || (SY.ask.owner && !SY.ask.own)) return;
  linking = true;
  /* non riuscito (rete caduta a metà): si toglie la domanda, altrimenti la sincronizzazione resterebbe ferma; si riprova al prossimo giro */
  const forget = () => { SY.ask = null; if (UI.SHEET && UI.SHEET.k === 'sylink') UI.SHEET = null; };
  syLinkMerge().then(() => syncNow('full'), forget).then(() => { linking = false; syRender(); }, () => { linking = false; });
}
/* mentre si unisce da soli, la domanda non si mostra */
export const cloudLinking = () => linking;

/* I testi nati per il servizio online, detti per iCloud. Solo frasi intere dell'app (mai la parola «online» da sola):
   così nomi di partite, giocatori e note scritti dall'utente non cambiano. */
const PHRASES = [
  ['Tutto salvato, anche online', 'Tutto salvato, anche su iCloud'],
  ['Salvato solo online', 'Salvato solo su iCloud'],
  ['Su questo dispositivo e online', 'Su questo dispositivo e su iCloud'],
  ['di questo dispositivo a quelli online.', 'di questo dispositivo a quelli su iCloud.'],
  ['o spazio online è finito', 'o spazio su iCloud è finito'],
  ['Il servizio non risponde', 'iCloud non risponde'],
  ['Online ci sono', 'Su iCloud ci sono'],
  ['Online questo account è ancora vuoto.', 'iCloud è ancora vuoto.'],
  ['Online non cambia niente', 'Su iCloud non cambia niente'],
  ['Online è cambiato di nuovo', 'Su iCloud è cambiato di nuovo'],
  ['Dati online', 'Dati su iCloud'],
  ['Collegare i dati online?', 'Collegare i dati su iCloud?'],
  ['Usa solo i dati online', 'Usa solo i dati su iCloud'],
  ['dati non sono online', 'dati non sono su iCloud'],
  ['solo online: ', 'solo su iCloud: '],
  ['quelli online vengono sostituiti', 'quelli su iCloud vengono sostituiti'],
  ['Usa quelli online', 'Usa quelli su iCloud'],
  ['Elimina anche online', 'Elimina anche su iCloud'],
  ['la versione online viene cancellata', 'la versione su iCloud viene cancellata'],
  ['la ripristino anche online', 'la ripristino anche su iCloud'],
  ['quella online diventa', 'quella su iCloud diventa'],
  ['quella online viene sostituita', 'quella su iCloud viene sostituita'],
  ['Usa quella online', 'Usa quella su iCloud'],
  ['(versione online)', '(versione iCloud)'],
  ['la versione online', 'la versione su iCloud'],
  ['primo collegamento online', 'primo collegamento a iCloud'],
  ['Sincronizzazione online', 'Sincronizzazione iCloud'],
  ['il servizio non risponde', 'iCloud non risponde'],
  ['Hai fatto l’accesso come iCloud. ', ''],
  ['collegati all’account iCloud', 'di un altro account Apple'],
  ['li carico su questo account', 'li carico su iCloud']
];
export const cloudText = s => (s === 'Online' || s.startsWith('Online · ') ? 'iCloud' + s.slice(6) : PHRASES.reduce((out, [from, to]) => (out.includes(from) ? out.split(from).join(to) : out), s));

/* nella vista (dati, non HTML) si riscrivono solo le stringhe mostrate */
const SHOWN = new Set(['s', 'label', 'detail', 'why', 'hint', 'title', 'status', 'message', 'text', 'trailing', 'sub', 'note']);
export function cloudView(value, key) {
  if (typeof value === 'string') return SHOWN.has(key) ? cloudText(value) : value;
  if (Array.isArray(value)) return value.map(x => cloudView(x, key));
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = cloudView(value[k], k);
    return out;
  }
  return value;
}
