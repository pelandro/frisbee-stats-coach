// S4 — Esportazione (backup JSON, PDF partita, PDF generali) e importazione (JSON, PDF, duplicati, file non validi, più file),
// più i messaggi dei tasti "spenti" (motivo in toast) in partite semplici.
import { makeRoster, makeState, genGame, gid, eid, tid, BASE_TS } from '../../fixtures/builders.mjs';

const roster = makeRoster(8);
const day = k => new Date(BASE_TS - k * 86400000).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' });
const G = (k, o) => genGame(Object.assign({ id: gid(k), roster, date: day(k), startTs: BASE_TS - k * 86400000 }, o));
const events = [{ id: eid(1), name: 'Torneo Roma', cat: 'O', mode: 'grass', tmax: 2 }];
const games = [
  G(1, { name: 'vs Torino', seed: 31, nPoints: 12, ev: eid(1), day: 1 }),
  G(2, { name: 'vs Milano', seed: 32, nPoints: 12, cat: 'M', first: 'D' }),
  G(3, { name: 'vs Genova', seed: 33, nPoints: 11, mode: 'beach', maxp: 5, cap: 13, tmax: 1, ids: roster.slice(0, 6).map(p => p.id) })
];
const buf = f => Buffer.from(f.b64, 'base64');

export default {
  name: 's4-esporta-importa',
  seed: makeState({ roster, games, events }),
  async run(h) {
    // ---- esportazione
    await h.settings(); await h.act('bkdl'); await h.tick(300); await h.snap('backup-json');
    await h.act('tab', 'home'); await h.act('opg', gid(3)); await h.snap('partita-conclusa-beach'); await h.act('pdf', gid(3)); await h.tick(400); await h.snap('pdf-dalla-partita');
    await h.act('tab', 'stats'); await h.act('lv', 'd'); await h.act('pdf', gid(3)); await h.tick(400); await h.act('back');
    await h.act('tab', 'all'); await h.act('pdf', 'all'); await h.tick(400); await h.snap('pdf-generali');
    const F = await h.files();                    // [backup, pdf partita, pdf partita, pdf generali]
    // ---- importazione in un archivio vuoto
    await h.reset(); await h.snap('archivio-vuoto');
    await h.act('impick'); await h.snap('scegli-file');
    await h.importFile('backup.json', buf(F[0]), 'application/json'); await h.snap('importato-json');
    await h.importFile('backup.json', buf(F[0]), 'application/json');
    if (h.target === 'app') {   // l'app chiede se unire o ripristinare; l'originale unisce senza chiedere
      await h.snap('scelta-importazione'); await h.act('impno'); await h.snap('importazione-annullata');
      await h.importFile('backup.json', buf(F[0]), 'application/json'); await h.act('impall'); await h.tick(300); await h.snap('ripristina-tutto');
      await h.importFile('backup.json', buf(F[0]), 'application/json'); await h.act('impmerge'); await h.tick(300);
    }
    await h.snap('json-gia-presente');
    await h.reset();
    await h.importFile('partita.pdf', buf(F[1]), 'application/pdf'); await h.snap('importato-pdf-partita');
    await h.importFile('generali.pdf', buf(F[3]), 'application/pdf'); await h.snap('importato-pdf-generali');
    await h.reset();
    await h.importFile('note.pdf', Buffer.from('%PDF-1.4 non e\' un file dell\'app'), 'application/pdf'); await h.snap('pdf-non-valido');
    await h.importFile('rotto.json', Buffer.from('{ non json'), 'application/json'); await h.snap('json-non-valido');
    await h.importFile('vuoto.json', Buffer.from(JSON.stringify({ v: 1, roster: [], games: [] })), 'application/json'); await h.snap('json-senza-partite');
    await h.importFiles([{ name: 'a.json', buffer: buf(F[0]), mimeType: 'application/json' }, { name: 'b.pdf', buffer: buf(F[1]), mimeType: 'application/pdf' }, { name: 'x.pdf', buffer: Buffer.from('xx'), mimeType: 'application/pdf' }]); await h.snap('importa-piu-file');
    await h.act('tab', 'all'); await h.snap('generali-dopo-import');
    await h.act('opg', gid(1), { root: '#app' }).catch(() => {}); // la partita è dentro un evento: si apre dall'evento
    await h.act('tab', 'home'); await h.act('evo', eid(1)); await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.snap('statistiche-dopo-import');

    // ---- tasti spenti con motivo (rosa minima, partita da 2 giocatori)
    await h.reset();
    await h.act('tab', 'team'); for (const [n, i] of [['Anna', 1], ['Bruno', 2]]) { await h.set('#np', n); await h.set('#npn', String(i)); await h.act('add'); }
    await h.act('add'); await h.snap('nome-mancante');
    await h.act('tab', 'home'); await h.act('newg'); await h.act('nfc'); await h.snap('nfc-senza-tipo');
    await h.act('nfm', 'grass'); await h.act('nfc'); await h.snap('nfc-senza-inizio'); await h.act('nff', 'O'); await h.act('nfs', (await h.ids())[0]); await h.act('nfs', (await h.ids())[1]); await h.act('nfc'); await h.snap('nfc-senza-giocatori');
    await h.act('nfs', (await h.ids())[0]); await h.act('nfs', (await h.ids())[1]); await h.act('nfc');
    const I = await h.ids();
    await h.act('start'); await h.snap('start-senza-linea');
    await h.act('tog', I[0]); await h.act('tog', I[1]); await h.act('start'); await h.tick(5000);
    await h.act('goal'); await h.act('pick', I[0]); await h.act('pick', I[1]); await h.act('pick', 'n'); await h.snap('goal-1-0');
    await h.act('tog', I[0]); await h.act('tog', I[1]); await h.act('start'); await h.act('pull'); await h.act('pick', I[0]); await h.act('pick', 'in'); await h.act('them'); await h.snap('pari-1-1');
    await h.act('endg'); await h.snap('pareggio-non-termina');
    await h.act('tog', I[0]); await h.act('tog', I[1]); await h.act('start'); await h.act('to'); await h.snap('turnover-con-disco-scelta-giocatore');
    await h.act('tmo', 'us'); await h.act('tmo', 'us'); await h.snap('timeout-finiti');
  }
};
