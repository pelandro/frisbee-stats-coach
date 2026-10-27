// S18 — La foto del giocatore viaggia con la sincronizzazione online (servizio FINTO): A mette una foto, il servizio la riceve, un secondo dispositivo B la scarica;
// una foto non valida arrivata dal servizio viene scartata (stessa pulizia dei file importati). Solo app.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid, BASE_TS } from '../../fixtures/builders.mjs';
import { createHarness, T0 } from '../lib/harness.mjs';

const roster = makeRoster(8);
const G = (k, o) => Object.assign(genGame(Object.assign({ id: gid(k), roster, date: '20/10/2026', startTs: BASE_TS - k * 86400000 }, o)), { u: 1000 + k });
const seed = makeState({ roster, games: [G(1, { name: 'vs Torino', seed: 11, nPoints: 8 })], extra: { ru: 1000 } });
const idle = h => h.until('!SY.busy && !SYUI.busy');
const PW = 'una-password-lunga', email = 'anna@esempio.it';
const login = async d => { await d.act('syin'); await d.set('#syem', email); await d.set('#sypwd', PW); await d.act('sypw'); };
let now = T0; const devices = [];
const adv = async () => { now += 60000; for (const d of devices) await d.page.clock.setFixedTime(now); devices[0].fake.t = now; };

export default {
  name: 's18-foto-sincronizzazione',
  appOnly: true,
  sync: true,
  seed,
  async run(h) {
    const fake = h.fake; devices.length = 0; devices.push(h); now = T0;
    const I = await h.ids();
    fake.addUser(email, PW);   // l'account esiste già (lo crea l'utente nel pannello del servizio)
    await h.act('tab', 'set'); await login(h); await h.until("SHEET && SHEET.k === 'sylink'"); await h.act('sylink'); await h.until("cloud==='ok'");

    // A: una foto per il primo giocatore (dalla rosa di Squadra: tondo → scelta del file)
    await adv(); await h.act('tab', 'team');
    const png = await h.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#26c'; x.fillRect(0, 0, 300, 200); x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 80, 50, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; });
    await h.act('pimgt', I[0]);
    await h.page.setInputFiles('#pimgin', { name: 'f.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await h.tick(1500); await h.act('tab', 'set'); await h.tick(1000); await idle(h);
    const mine = (await h.state()).roster.find(p => p.id === I[0]).img;
    assert.match(mine, /^data:image\/jpeg;base64,/);
    const online = fake.userDocs(email).get('roster').data.list.find(p => p.id === I[0]);
    assert.equal(online.img, mine);                                              // il servizio ha ricevuto la stessa foto
    await h.page.evaluate(() => document.querySelectorAll('.tpop').forEach(e => e.classList.remove('tpop'))); await h.snap('foto-inviata');   // l'effetto di pressione della barra schede dura un attimo: qui non conta

    // B: secondo dispositivo vuoto, accede e scarica: ha la foto
    const b = await createHarness({ target: 'app', syncFake: fake }); devices.push(b); await adv();
    await b.act('tab', 'set'); await login(b); await b.until("cloud==='ok'");
    const theirs = (await b.state()).roster.find(p => p.id === I[0]);
    assert.equal(theirs && theirs.img, mine);                                    // arrivata sul secondo dispositivo
    await b.act('tab', 'team'); await b.snap('foto-su-b');
    assert.equal(await b.page.evaluate(id => !!document.querySelector(`#app button[data-a="pimgt"][data-v="${id}"] img`), I[0]), true);   // e si vede nella rosa

    // una foto non valida nel servizio (un testo qualunque) non entra nell'app: viene scartata alla lettura
    const doc = fake.userDocs(email).get('roster'); doc.data.list.find(p => p.id === I[1]).img = '"><img src=x onerror=alert(1)>'; doc.u += 5000;
    await adv(); await h.act('retrydb'); await idle(h);
    assert.equal((await h.state()).roster.find(p => p.id === I[1]).img, undefined);
    // una versione dell'app che non conosce le foto manda una rosa SENZA il campo `img`: la foto che c'è qui resta, e torna online (la ritrovano tutti)
    await adv(); const doc2 = fake.userDocs(email).get('roster'); delete doc2.data.list.find(p => p.id === I[0]).img; doc2.u += 5000;
    await h.act('retrydb'); await idle(h); await h.tick(1000); await idle(h);
    assert.equal((await h.state()).roster.find(p => p.id === I[0]).img, mine);                                  // la foto non è sparita da A
    assert.equal(fake.userDocs(email).get('roster').data.list.find(p => p.id === I[0]).img, mine);              // ed è tornata online
    // «Rimuovi foto» invece si propaga: online arriva null e B la toglie
    await adv(); await h.act('tab', 'all'); await h.act('lv', 'd'); await h.act('pl', I[0]); await h.act('pimgx'); await h.tick(1000); await idle(h);
    assert.equal((await h.state()).roster.find(p => p.id === I[0]).img, null);
    assert.equal(fake.userDocs(email).get('roster').data.list.find(p => p.id === I[0]).img, null);
    await adv(); await b.act('tab', 'set'); await b.act('retrydb'); await idle(b);
    assert.ok(!(await b.state()).roster.find(p => p.id === I[0]).img);                                         // B non ha più la foto
    await b.close(); devices.pop();
  }
};
