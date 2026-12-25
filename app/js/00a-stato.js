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
  TSORT: 'num',
  EVF: {cat:null,mode:null,tmax:null,team:null},
  LNV: 'l',
  LNALL: false,
  TOASTUNDO: null,
  REDO: null,   /* ultimo passo annullato, per «Ripristina» (06, undoStep) */
  GSEL: null,   /* evento o avversario toccato in Generali (16, inc) */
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
  PILL: null,
  NAVY: null,
  NAVSM: false,
  ED: null,
  PLY: null,
  PIMG: null,
  PF: null,
  SORT: {k:null,d:1},
  SORTP: {k:null,d:-1},
  BACKY: null,
  PKEY: null,
  PENDR: false,
  LOCKT: 0,
  XPD: null,
  SELFX: false,
  ENDFX: false,
  MOREGO: null,
  LV: 'r',        /* Statistiche: livello (r Riepilogo · a Analisi · g Giocatori · m Mete/Storico) */
  LVS: 'at',      /* sezione dell'Analisi */
  LVG: 'ta',      /* sezione di Giocatori */
  LVM: 'pa',      /* sezione dello Storico */
  TB: 'p',        /* gruppo di colonne della tabella dei giocatori */
  MF: 'all',      /* filtro delle mete: tutte · break fatti (f) · break subiti (s) */
  MO: null,       /* la meta aperta nella cronologia: {n: quante mete c'erano, i} */
  BK: null,       /* da quale scheda si sono aperte le statistiche di una partita (Generali → Storico, scheda di un giocatore): «indietro» torna lì */
  LVDIR: 0,
  LVI: {},
  CONALL: false,
  SELOPEN: false,
  T: {x: null, s: null, h: null, y: null, ch: false, mv: false, k: null, o: 'r'},
  AN: {hk: 'arr', hw: null, hf: 'all', pi: 0, st: 0, play: false, cp: [], cm: 'b', rr: 0, sp: ';'}
};
export const SYS = {
  SAVELOCK: false,
  RECOVER: null,
  BOOTST: 'none',
  localOk: null,
  stored: 0,
  cloudErr: '',
  cloud: 'off',
  APPVER: '',
  BUILD: '',
  IMP: null,
  NATIVE: false,  /* app iOS: i cronometri a schermo li muove iOS, qui non serve ridisegnare ogni secondo */
  NEWER: null,   /* {schema, raw}: l'archivio di questo telefono è stato scritto da una versione più recente dell'app: non si scrive (vedi 03-stato-dati.js) */
  upd: ''        /* aggiornamento dell'app: '' · 'checking' · 'ready' (versione nuova pronta, si applica alla ricarica) · 'none' (già aggiornata) · 'err' */
};
