// Formati di partita (js/01a-formati.js + campo e soglia huck in 27a): Grass e Beach come sempre, Indoor 5v5 (regole del beach, 36 × 18 m, mete 4 m) e Personalizzata.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = process.env.APP_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const F = await import(pathToFileURL(path.join(APP, 'js/01a-formati.js')).href);
const M = await import(pathToFileURL(path.join(APP, 'js/27a-avanzata-modello.js')).href);

test('valori di partenza: grass 7v7 a 15, beach 5v5 a 13, indoor 5v5 a 13 con le regole del beach (1 timeout), personalizzata partendo dall\'indoor', () => {
  const t = k => [F.FORMATI[k].n, F.FORMATI[k].cap, F.FORMATI[k].tmax];
  assert.deepEqual(t('grass'), [7, 15, 2]); assert.deepEqual(t('beach'), [5, 13, 1]); assert.deepEqual(t('indoor'), [5, 13, 1]); assert.deepEqual(t('custom'), [5, 13, 1]);
  assert.deepEqual(F.FORMATI.indoor.fld, { L: 36, W: 18, Z: 4 });   // dentro 30–40 × 15–20 m con mete da 3–5 m
  const i = F.FORMATI.indoor.fld; assert.ok(i.L >= 30 && i.L <= 40 && i.W >= 15 && i.W <= 20 && i.Z >= 3 && i.Z <= 5);
  assert.deepEqual(F.FMT_ORD, ['grass', 'beach', 'indoor', 'custom']);
  assert.equal(F.fmtTmax('indoor'), 1); assert.equal(F.fmtTmax('grass'), 2); assert.equal(F.fmtTmax(null), 2);   // senza formato: come il grass di sempre
});
test('nomi e riepilogo; nella personalizzata contano i valori scelti', () => {
  assert.equal(F.fmtLabel({ mode: 'grass', maxp: 7 }), '🌱 Grass 7v7'); assert.equal(F.fmtLabel({ mode: 'beach', maxp: 5 }), '🏖 Beach 5v5'); assert.equal(F.fmtLabel({ mode: 'indoor', maxp: 5 }), '🏟 Indoor 5v5');
  assert.equal(F.fmtLabel({ mode: 'custom', maxp: 4 }), '⚙️ Personalizzata 4v4'); assert.equal(F.fmtLabel({ mode: 'beach' }), '🏖 Beach 5v5');   // senza maxp salvato: quello del formato
  assert.equal(F.fmtLabel({}), ''); assert.equal(F.fmtLabel(null), ''); assert.equal(F.fmtLabel({ mode: 'indoor' }, true), 'Indoor');
  assert.equal(F.fmtInfo({ mode: 'indoor' }), '5v5 · fino a 13 · campo 36 × 18 m, mete 4 m');
  assert.deepEqual(F.fmtSpec({ mode: 'custom', n: 4, cap: 11, fld: { L: 41, W: 20, Z: 5 } }), { n: 4, cap: 11, fld: { L: 41, W: 20, Z: 5 }, cont: false });
  assert.deepEqual(F.fmtSpec({ mode: 'beach', n: 3 }), { n: 5, cap: 13, fld: { L: 75, W: 25, Z: 15 } });   // gli altri formati ignorano i valori sparsi
});
test('passi dei valori personalizzati: dentro i limiti, mete al massimo un terzo della lunghezza', () => {
  assert.equal(F.fmtStep('n', 3, -1), 3); assert.equal(F.fmtStep('n', 9, +1), 9); assert.equal(F.fmtStep('n', 5, +1), 6);
  assert.equal(F.fmtStep('cap', 3, -1), 3); assert.equal(F.fmtStep('cap', 25, +1), 25);
  assert.equal(F.fmtStep('L', 36, +1), 41); assert.equal(F.fmtStep('L', 20, -1), 20); assert.equal(F.fmtStep('W', 18, +1), 19); assert.equal(F.fmtStep('W', 10, -1), 10);
  assert.equal(F.fmtStep('Z', 4, +1, 36), 5); assert.equal(F.fmtStep('Z', 12, +1, 36), 12); assert.equal(F.fmtStep('Z', 0, -1, 36), 0);
});
test('campo e soglia huck: grass e beach come prima (nessun dato cambia), indoor 36 × 18 e soglia 12 m, personalizzata con il suo campo', () => {
  assert.deepEqual(M.trkFld({ mode: 'grass' }), { L: 100, W: 37, Z: 18, prov: 0 }); assert.deepEqual(M.trkFld({ mode: 'beach' }), { L: 75, W: 25, Z: 15, prov: 0 });
  assert.deepEqual(M.trkFld({}), { L: 100, W: 37, Z: 18, prov: 0 });   // partita senza formato: come il grass
  assert.deepEqual(M.trkFld({ mode: 'indoor' }), { L: 36, W: 18, Z: 4, prov: 0 });
  assert.deepEqual(M.trkFld({ mode: 'custom', fld: { L: 41, W: 20, Z: 5 } }), { L: 41, W: 20, Z: 5, prov: 0 });
  assert.deepEqual(M.trkFld({ mode: 'indoor', fld: { L: 40, W: 20, Z: 5 } }), { L: 40, W: 20, Z: 5, prov: 0 });   // misure scelte per la partita
  assert.equal(M.trkHuckM({ mode: 'grass' }), 35); assert.equal(M.trkHuckM({ mode: 'beach' }), 35); assert.equal(M.trkHuckM({}), 35);   // com'era
  assert.equal(M.trkHuckM({ mode: 'indoor' }), 12); assert.equal(M.trkHuckM({ mode: 'indoor', hk: 15 }), 15);
  assert.equal(M.trkHuckM({ mode: 'custom', fld: { L: 40, W: 20, Z: 5 } }), 14);   // circa il 35 % della lunghezza
  // un lancio da 15 m in avanti: huck nell'indoor (soglia 12), non nel grass (soglia 35)
  const c = [100, 500, 100 + Math.round(15 / 36 * 1000), 500];
  assert.equal(M.trkHuck({ mode: 'indoor' }, c), true); assert.equal(M.trkHuck({ mode: 'grass' }, [100, 500, 250, 500]), false);
  // le zone seguono la profondità delle mete: 4 m su 36 sono l'11 % ai due lati
  assert.equal(M.trkZona({ mode: 'indoor' }, 100), 'dif'); assert.equal(M.trkZona({ mode: 'indoor' }, 500), 'mid'); assert.equal(M.trkZona({ mode: 'indoor' }, 900), 'att');
});

test('regole personalizzate di un evento: fmtSwitch e fmtTweak sul suo oggetto, etichetta corta con i giocatori', () => {
  const ev = { id: 'e1', name: 'Torneo for fun', tmax: null };
  F.fmtSwitch(ev, 'custom');                                               // parte dai valori dell'indoor (nessun formato prima)
  assert.deepEqual([ev.mode, ev.n, ev.cap, ev.fld], ['custom', 5, 13, { L: 36, W: 18, Z: 4 }]);
  F.fmtTweak(ev, 'n', -1); F.fmtTweak(ev, 'cap', -2); F.fmtTweak(ev, 'L', +1); F.fmtTweak(ev, 'Z', +1);
  assert.deepEqual([ev.n, ev.cap, ev.fld], [4, 11, { L: 41, W: 18, Z: 5 }]);
  assert.equal(F.fmtLabel(ev, true), 'Personalizzata 4v4'); assert.equal(F.fmtLabel({ mode: 'beach' }, true), 'Beach');
  F.fmtSwitch(ev, 'beach'); assert.deepEqual([ev.mode, ev.n, ev.cap, ev.fld], ['beach', undefined, undefined, undefined]);   // i valori personalizzati spariscono
  F.fmtTweak(ev, 'n', +1); assert.equal(ev.n, undefined);                  // fuori dalla personalizzata non si cambia nulla
  const g = { mode: 'beach' }; F.fmtSwitch(g, 'custom'); assert.deepEqual([g.n, g.cap, g.fld], [5, 13, { L: 75, W: 25, Z: 15 }]);   // dal beach: i valori del beach
  g.fld = { L: 36, W: 18, Z: 12 }; F.fmtTweak(g, 'Z', +1); assert.equal(g.fld.Z, 12);                   // le mete non superano un terzo della lunghezza
  F.fmtTweak(g, 'L', -1); assert.equal(g.fld.L, 31); assert.equal(g.fld.Z, 10);                          // accorciando il campo le mete si adeguano
});

test('misure del campo cambiabili in ogni formato: valgono per la partita o l\'evento, «Misure standard» le toglie', () => {
  const g = { mode: 'grass' };
  assert.equal(F.fmtFldStd(g), true);
  F.fmtTweak(g, 'L', +1); F.fmtTweak(g, 'W', -1);
  assert.deepEqual(g.fld, { L: 105, W: 36, Z: 18 }); assert.deepEqual(F.fmtSpec(g).fld, { L: 105, W: 36, Z: 18 }); assert.equal(F.fmtSpec(g).n, 7);   // giocatori e punti restano quelli del formato
  assert.equal(F.fmtFldStd(g), false); assert.equal(F.fmtInfo(g), '7v7 · fino a 15 · campo 105 × 36 m, mete 18 m'); assert.equal(F.fmtInfo(g, true), '7v7 · fino a 15');
  F.fmtTweak(g, 'n', +1); F.fmtTweak(g, 'cap', +1); assert.equal(F.fmtSpec(g).n, 7); assert.equal(g.n, undefined);   // n e punti solo nella personalizzata
  F.fmtTweak(g, 'R'); assert.equal(g.fld, undefined); assert.equal(F.fmtFldStd(g), true);
  const i = { mode: 'indoor' }; F.fmtTweak(i, 'L', -1); F.fmtTweak(i, 'W', +1); F.fmtTweak(i, 'Z', +1);
  assert.deepEqual(i.fld, { L: 31, W: 19, Z: 5 });                                                                // un campo da 31 × 19 con mete da 5 m
  F.fmtTweak(i, 'L', +1); F.fmtTweak(i, 'W', -1); F.fmtTweak(i, 'Z', -1);   // L 36, W 18, Z 4: di nuovo come lo standard
  assert.deepEqual(i.fld, { L: 36, W: 18, Z: 4 }); assert.equal(F.fmtFldStd(i), true);
  const beach = { mode: 'beach', fld: { L: 70, W: 22, Z: 12 } }; assert.deepEqual(M.trkFld(beach), { L: 70, W: 22, Z: 12, prov: 0 });   // il modello usa le misure scelte
  F.fmtSwitch(beach, 'grass'); assert.equal(beach.fld, undefined);                                                // cambiando formato si torna alle misure del nuovo formato
  F.fmtTweak({}, 'L', +1);                                                                                         // senza formato scelto non succede nulla (nessun errore)
});

test('continuous play: solo nella personalizzata; si alterna col tasto, sparisce cambiando formato, compare nel riepilogo', () => {
  const o = { mode: 'custom', n: 4, cap: 11 };
  assert.equal(F.fmtSpec(o).cont, false); assert.equal(F.fmtSpec({ mode: 'beach', cont: 1 }).cont, undefined);   // gli altri formati ignorano il valore
  F.fmtTweak(o, 'cont'); assert.equal(o.cont, 1); assert.equal(F.fmtSpec(o).cont, true); assert.ok(F.fmtInfo(o).includes('continuous play'));
  F.fmtTweak(o, 'cont'); assert.equal(o.cont, undefined); assert.ok(!F.fmtInfo(o).includes('continuous play'));
  const b = { mode: 'beach' }; F.fmtTweak(b, 'cont'); assert.equal(b.cont, undefined);                           // nel beach non si imposta
  F.fmtTweak(o, 'cont'); F.fmtSwitch(o, 'custom'); assert.equal(o.cont, 1);                                       // riscegliere la personalizzata non lo perde
  F.fmtSwitch(o, 'grass'); assert.equal(o.cont, undefined); F.fmtSwitch(o, 'custom'); assert.equal(o.cont, undefined);   // grass lo toglie e non torna da solo
  assert.ok(F.fmtContHtml('gcp', true).includes('data-v="1" class="on"')); assert.ok(F.fmtContHtml('gcp', false).includes('data-v="0" class="on"'));
});
// npSet e locked (05-helper-partita.js) hanno bisogno del browser: li copre lo scenario golden s20-continuous-play.
