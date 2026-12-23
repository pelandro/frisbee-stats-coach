// S8 — Salvataggio di file (backup e PDF) senza i servizi degli Artifacts: foglio di condivisione (Web Share) o download.
// Scenario NUOVO (solo app): l'originale non ha questi percorsi.
import assert from 'node:assert/strict';
import { makeRoster, makeState, genGame, gid } from '../../fixtures/builders.mjs';

const roster = makeRoster(8);
const g = genGame({ id: gid(1), name: 'vs Torino', roster, seed: 41, nPoints: 12 });

export default {
  name: 's8-salvataggio-file',
  appOnly: true,
  shareMode: 'none',
  seed: makeState({ roster, games: [g] }),
  async run(h) {
    const toast = async () => (await h.page.evaluate(() => { const t = document.getElementById('toast'); return t ? t.textContent : ''; }));
    const nFiles = async () => (await h.files()).length;

    await h.act('tab', 'set'); await h.snap('impostazioni');
    // 1) nessun foglio di condivisione (es. computer): download normale
    await h.act('bkdl'); await h.tick(300); await h.snap('backup-download-normale');
    assert.equal(await toast(), 'Backup pronto ✓'); assert.equal(await nFiles(), 1); assert.equal(await h.shares(), 0);
    // 2) foglio di condivisione disponibile: il file passa da lì, NON dal download
    await h.setShare('ok'); await h.act('bkdl'); await h.tick(300); await h.snap('backup-condiviso');
    assert.equal(await toast(), 'Backup pronto ✓'); assert.equal(await nFiles(), 2); assert.equal(await h.shares(), 1);
    // 3) l'utente chiude il foglio senza scegliere: nessun file e messaggio dedicato
    await h.setShare('cancel'); await h.act('bkdl'); await h.tick(300); await h.snap('backup-annullato');
    assert.equal(await toast(), 'Download annullato'); assert.equal(await nFiles(), 2);
    // 4) iOS rifiuta la condivisione (gesto scaduto): ripiego sul download, un solo file
    await h.setShare('denied'); await h.act('bkdl'); await h.tick(300); await h.snap('backup-ripiego-download');
    assert.equal(await toast(), 'Backup pronto ✓'); assert.equal(await nFiles(), 3); assert.equal(await h.shares(), 1);

    // PDF della partita: condiviso e annullato
    await h.setShare('ok'); await h.act('tab', 'home'); await h.act('opg', gid(1)); await h.act('tab', 'stats'); await h.act('lv', 'd');
    await h.act('pdf', gid(1)); await h.tick(400); await h.snap('pdf-condiviso');
    assert.equal(await toast(), 'PDF pronto ✓'); assert.equal(await nFiles(), 4); assert.equal(await h.shares(), 2);
    await h.setShare('cancel'); await h.act('pdf', gid(1)); await h.tick(400); await h.snap('pdf-annullato');
    assert.equal(await toast(), 'Download annullato'); assert.equal(await nFiles(), 4);

    // il file condiviso è davvero un backup leggibile e un PDF valido
    const F = await h.files();
    const j = JSON.parse(Buffer.from(F[1].b64, 'base64').toString('utf8'));
    assert.equal(j.v, h.target === 'app' ? 2 : 1); assert.equal(j.games.length, 1); assert.equal(j.games[0].id, gid(1));
    assert.ok(Buffer.from(F[3].b64, 'base64').subarray(0, 8).toString('latin1').startsWith('%PDF-1.4'));
    assert.match(F[3].filename, /^(frisbee|ultimate)-vs-Torino\.pdf$/);
  }
};
