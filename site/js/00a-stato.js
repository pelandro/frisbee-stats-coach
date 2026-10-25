/* ---- stato condiviso dell'app ----
   Con gli script classici ogni file poteva riassegnare le variabili globali degli altri. Con i moduli ES un modulo non può riassegnare
   ciò che importa: le variabili che più file modificano stanno qui, in tre posti:
     S    lo stato dei DATI (rosa, partite, eventi…): si legge importandolo, si SOSTITUISCE con setS(nuovo)
     UI   stato dell'interfaccia (selettore aperto, conferma, menu, filtri, animazioni…): UI.P, UI.CFM, UI.SHEET…
     SYS  stato di sistema (blocco dei salvataggi, archivio illeggibile, stato del salvataggio e del cloud…): SYS.SAVELOCK, SYS.cloud…
   Gli oggetti UI e SYS si modificano direttamente (UI.P = null): è l'oggetto ad essere esportato, non le singole variabili. */
export let S = {roster:[],games:[],events:[],evId:null,gid:null,tab:'home',nf:null};
export function setS(v) { return S = v; }
export const UI = {
  SHEET: null,
  P: null,
  msg: '',
  cpy: '',
  CFM: null,
  LASTB: null,
  FOCO: null,
  REP: null,
  repMsg: '',
  MENU: null,
  SWP: null,
  EDM: false,
  LPD: false,
  LPX: 0,
  LPT: 0,
  LPS: null,
  SWY: 0,
  SW: null,
  TSORT: 'ins',
  EVF: {cat:null,mode:null,tmax:null,team:null},
  LNV: 'l',
  LNALL: false,
  LEAD: 'g',
  TOASTUNDO: null,
  PER: 'all',
  CTX: 'all',
  GEN: 'all',
  NR: null,
  NL: null,
  NG: null,
  NAV: null,
  MODAL: false,
  ENT: 0,
  OPA: null,
  ENTNEW: false,
  FXO: null,
  PILL: null,
  NAVY: null,
  NAVSM: false,
  ED: null,
  PLY: null,
  SORT: {k:null,d:1},
  BACKY: null,
  PKEY: null,
  PENDR: false,
  LOCKT: 0,
  XPD: null,
  SELFX: false,
  ENDFX: false,
  MOREGO: null,
  SHOWX: false,
  CONALL: false,
  SELOPEN: false,
  ADVGO: false,
  BASEGO: false,
  T: {x: null, s: null, h: null, y: null, ch: false, k: null, o: 'r'},
  AN: {hk: 'arr', hw: null, pi: 0, st: 0, play: false, cp: [], cm: 'b', rs: 'mp', rg: [], rk: 'O', sp: ';'}
};
export const SYS = {
  SAVELOCK: false,
  RECOVER: null,
  BOOTST: 'none',
  localOk: null,
  cloudErr: '',
  cloud: 'off',
  APPVER: '',
  IMP: null
};
