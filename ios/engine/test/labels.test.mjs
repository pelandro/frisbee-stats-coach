import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './harness.mjs';

import { actionsIn as items } from '../src/views/document.js';

test('titolo e spiegazione dei tasti restano separati; senza iCloud niente «Sincronizza ora»', async () => {
  const h = await createEngine();
  await h.act('tab', 'set');
  const all = items(h.call('view').blocks);
  const backup = all.find(i => i.a === 'bkdl');
  assert.equal(backup.label, 'Scarica backup');
  assert.equal(backup.detail, 'Un file con tutti i dati, da conservare fuori dall’app. Mai fatto: senza, se perdi il dispositivo perdi anche i dati');
  assert.equal(all.find(i => i.a === 'impick').label, 'Importa backup / PDF');
  assert.ok(!all.some(i => i.a === 'retrydb'));
});
