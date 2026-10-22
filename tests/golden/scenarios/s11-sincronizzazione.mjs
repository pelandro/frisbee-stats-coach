// S11 — Sincronizzazione online con il servizio FINTO (richieste vere dal browser, intercettate): accesso con email e password,
// invio, secondo dispositivo, primo collegamento con dati da entrambe le parti, assenza di rete, uscita. Solo app.
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';
import { createHarness, T0 } from '../lib/harness.mjs';

const roster = makeRoster(8);
const G = (k, o) => Object.assign(genGame(Object.assign({ id: gid(k), roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000 }, o)), { u: 1000 + k });
const seed = makeState({ roster, games: [G(1, { name: 'vs Torino', seed: 11, nPoints: 8 }), G(2, { name: 'vs Milano', seed: 12, nPoints: 8 })], extra: { ru: 1000 } });
const idle = h => h.until('!SY.busy && !SYUI.busy');
const PW = 'una-password-lunga';
const login = async d => { await d.act('syin'); await d.set('#syem', 'anna@esempio.it'); await d.set('#sypwd', PW); await d.act('sypw'); };
// le istantanee dei dispositivi B e C vanno nell'elenco di A (l'ordine è quello della storia)
// le azioni toccate su B, C e D contano per la copertura
const merge = async (main, d) => { await d.harvest(); for (const [k, v] of Object.entries(d._acts)) main._acts[k] = (main._acts[k] || 0) + v; };
const snapOf = (main, d) => async name => { await d.snap(name); main.snaps.push(d.snaps.pop()); };
// Con l'orologio fermo due modifiche avrebbero la stessa data e la sincronizzazione non potrebbe distinguerle: prima di ogni modifica il tempo avanza di un minuto
// (per tutti i dispositivi e per il servizio finto)
let now = T0; const devices = [];
const adv = async () => { now += 60000; for (const d of devices) await d.page.clock.setFixedTime(now); devices[0].fake.t = now; };
const label = async h => h.page.evaluate(() => `${cloud}-${syIn() ? 'accesso' : 'senza-accesso'}-in-attesa-${syIn() ? syPending().length : 0}`);

export default {
  name: 's11-sincronizzazione',
  appOnly: true,
  sync: true,
  seed,
  async run(h) {
    const fake = h.fake, email = 'anna@esempio.it'; devices.length = 0; devices.push(h); now = T0;
    // 1) non ancora collegato
    await h.act('tab', 'set'); await h.snap('card-senza-accesso-' + await label(h));

    // 2) accesso con email e password (l'account esiste già: lo ha creato l'utente nel pannello del servizio)
    fake.addUser(email, PW);
    await h.act('syin'); await h.snap('foglio-accesso');
    await h.set('#syem', 'non-una-email'); await h.set('#sypwd', 'x'); await h.act('sypw'); await h.snap('email-non-valida');
    await h.set('#syem', email); await h.set('#sypwd', ''); await h.act('sypw'); await h.snap('password-mancante');
    await h.set('#sypwd', 'sbagliata'); await h.act('sypw'); await idle(h); await h.snap('password-errata');
    await h.set('#sypwd', PW); await h.act('sypw'); await h.until("cloud==='ok'"); await h.snap('collegato-' + await label(h));
    await h.snap('dati-online-' + [...fake.userDocs(email).keys()].sort().join('+'));

    // 3) una modifica parte da sola dopo un attimo
    await adv(); await h.act('tab', 'team'); await h.set('#np', 'Nuova'); await h.act('add'); await h.act('tab', 'set'); await h.snap('modifica-in-attesa-' + await label(h));
    await h.tick(1000); await idle(h); await h.snap('modifica-inviata-' + await label(h));
    await h.snap('giocatori-online-' + fake.userDocs(email).get('roster').data.list.length);

    // 4) secondo dispositivo vuoto: accede e scarica tutto
    const b = await createHarness({ target: 'app', syncFake: fake }); devices.push(b); await adv();
    await b.act('tab', 'set'); await login(b); await b.until("cloud==='ok'");
    const sb = snapOf(h, b);
    await sb('secondo-dispositivo-' + await b.page.evaluate(() => `partite-${S.games.length}-giocatori-${S.roster.length}`));
    await adv(); await b.act('tab', 'team'); await b.set('#np', 'Da B'); await b.act('add'); await b.act('tab', 'set'); await b.tick(1000); await idle(b);

    // 5) «Riprova online» su A: arriva la modifica di B
    await adv(); await h.act('retrydb'); await idle(h); await h.snap('riprova-online-giocatori-' + await h.page.evaluate(() => S.roster.length));

    // 6) senza rete
    await adv(); fake.offline = true; await h.act('tab', 'team'); await h.set('#np', 'Offline'); await h.act('add'); await h.act('tab', 'set'); await h.tick(1000); await idle(h);
    await h.snap('senza-rete-' + await label(h));
    await adv(); fake.offline = false; await h.act('retrydb'); await idle(h); await h.snap('rete-tornata-' + await label(h));
    await merge(h, b); await b.close(); devices.pop();

    // 7) un terzo dispositivo con dati propri: primo collegamento con dati da entrambe le parti
    const c = await createHarness({ target: 'app', syncFake: fake, seed: makeState({ roster: roster.slice(0, 3), games: [G(7, { name: 'vs Genova', seed: 13, nPoints: 6 })], extra: { ru: 2000 } }) }); devices.push(c); await adv();
    const sc = snapOf(h, c);
    await c.act('tab', 'set'); await login(c); await c.until("SHEET && SHEET.k === 'sylink'"); await sc('primo-collegamento-scelta');
    await c.act('sybk'); await sc('tocco-fuori-non-chiude');
    await c.act('sylink'); await c.until("cloud==='ok'"); await sc('uniti-' + await c.page.evaluate(() => `partite-${S.games.length}-giocatori-${S.roster.length}`));
    await c.act('syout'); await sc('uscito-' + await label(c));
    await merge(h, c); await c.close(); devices.pop();

    // 7b) un quarto dispositivo con dati propri sceglie «Non collegare»
    const d = await createHarness({ target: 'app', syncFake: fake, seed: makeState({ roster: roster.slice(0, 2), games: [G(8, { name: 'vs Pisa', seed: 14, nPoints: 5 })], extra: { ru: 3000 } }) }); devices.push(d); await adv();
    const sd = snapOf(h, d);
    await d.act('tab', 'set'); await login(d); await d.until("SHEET && SHEET.k === 'sylink'");
    const docsPrima = fake.userDocs(email).size; await d.act('synolink'); await sd('non-collegato-' + await label(d) + '-partite-' + await d.page.evaluate(() => S.games.length) + '-online-invariato-' + (fake.userDocs(email).size === docsPrima));
    await merge(h, d); await d.close(); devices.pop();

    // 7c) accesso con il codice via email (opzione `otp: true`, per chi ha un server email proprio): email → codice → sessione
    const e = await createHarness({ target: 'app', syncFake: fake, syncOtp: true }); devices.push(e); await adv();
    const se = snapOf(h, e);
    await e.act('tab', 'set'); await e.act('syin'); await se('foglio-accesso-con-opzione-codice');
    await e.set('#syem', email); await e.act('sysend'); await idle(e); await se('foglio-codice');
    await e.set('#syco', '000000'); await e.act('syver'); await idle(e); await se('codice-errato');
    await e.set('#syco', fake.lastCode(email)); await e.act('syver'); await e.until("cloud==='ok'");
    await se('accesso-con-codice-' + await e.page.evaluate(() => `partite-${S.games.length}-giocatori-${S.roster.length}`));
    await merge(h, e); await e.close(); devices.pop();

    // 8) uscita da A e di nuovo «non collegare» non serve: A esce e i dati restano
    await h.act('syout'); await h.snap('uscito-dati-restano-' + await label(h) + '-partite-' + await h.page.evaluate(() => S.games.length));
  }
};
