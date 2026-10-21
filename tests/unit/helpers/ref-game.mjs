import { E, mkPoint, mkGame } from '../../fixtures/builders.mjs';

// Partita di riferimento, 4 giocatori (a,b,c,d) in campo in tutte le mete, ogni meta dura 60 s:
//  1 ATT  goal(a←b)                                   → hold pulito
//  2 DIF  pull(a, dentro) · difesa(b) · goal(c←d)     → break, 1 break chance
//  3 ATT  turnover(a, presa, centro) · difesa(b) · goal(c←d, sparo) → hold NON pulito
//  4 DIF  pull(a, fuori) · meta subita                → difesa senza break
//  5 ATT  turnover(a, lancio) · meta subita           → attacco senza hold
export const REF = () => mkGame({ points: [
  mkPoint('O', [E.goal('a', 'b', 'n')]),
  mkPoint('D', [E.pull('a', false), E.def('b', 'n'), E.goal('c', 'd', 'n')]),
  mkPoint('O', [E.to('a', 'p', 'c'), E.def('b', 'n'), E.goal('c', 'd', 's')]),
  mkPoint('D', [E.pull('a', true), E.them()]),
  mkPoint('O', [E.to('a', 'l'), E.them()])
], tend: 301000 });

