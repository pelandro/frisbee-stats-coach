import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './harness.mjs';

const items = blocks => blocks.flatMap(b => (b.t === 'buttons' ? b.items : b.t === 'card' ? items(b.blocks) : []));

test('titolo e spiegazione dei tasti restano separati; senza iCloud niente «Riprova online»', async () => {
  const h = await createEngine();
  await h.act('tab', 'set');
  const all = items(h.call('view').blocks);
  const backup = all.find(i => i.a === 'bkdl');
  assert.equal(backup.label, 'Scarica backup');
  assert.equal(backup.detail, 'Un file .json con tutti i dati, da reimportare quando vuoi');
  assert.equal(all.find(i => i.a === 'impick').label, 'Importa backup / PDF');
  assert.ok(!all.some(i => i.a === 'retrydb'));
});
