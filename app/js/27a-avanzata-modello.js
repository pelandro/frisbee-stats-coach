/* ---- Registrazione avanzata: modello dei dati (funzioni pure: nessun accesso a S, UI o DOM) ----
   Una partita registrata in modo avanzato ha gli stessi eventi di sempre. In più, nelle mete tracciate c'è l'evento `ps` (passaggio completato) e gli eventi esistenti
   (goal, to, def, opp, pull) possono avere campi FACOLTATIVI. Gli eventi di prima non cambiano forma: la modalità semplice, i backup, la sincronizzazione e tutte le statistiche
   già esistenti funzionano come prima. Nessun evento è «doppio»: un turnover per lancio sbagliato è UN evento `to`, un assist sta nel `goal`, una difesa è un `def`.
   Campi nuovi (chiavi brevi, perché lo stato intero sta in un solo localStorage):
     q  progressivo dell'evento nella partita (stabile: non si riusa dopo un annulla; NON `i`: `inj` usa già `i` per il giocatore che entra) · d  secondi dall'inizio della meta
     c  posizioni, come TESTO base 36 a 2 caratteri per numero (trkEnc/trkDec/trkC). Un passaggio, un goal con assist, un turnover non di stall: o 4 numeri 'e88c8d9u' = x0,y0,x1,y1
        (partenza e arrivo scritti) oppure SOLO 2 = l'ARRIVO (dove il disco è stato preso o è finito); la partenza allora è l'arrivo dell'evento precedente nello stesso possesso
        (trkThrows la ricava) e non si ricava se la catena è interrotta o la posizione prima non si sa. Gli altri eventi hanno un solo punto.
     r  ricevitore · f  lanciatore: si salva SOLO se non si ricava, cioè al primo lancio di un possesso o se la catena si interrompe; altrimenti è il ricevitore del passaggio precedente
     y  tipo di lancio (facoltativo: chiesto solo se la partita ha `ty:1`; assente = non registrato) · ic  intercetto (facoltativo, su `def`)
   Evento `ps` = passaggio completato: {t:'ps', r, f?, c?, y?, q, d}.  Su `to`: `p` è chi commette l'errore (lanciatore se k='l'/'d'/'s', ricevitore se k='p', cioè un drop), `f` il lanciatore di un drop, `r` il ricevitore previsto.
   Posizioni: interi 0…1000 nel riferimento della NOSTRA squadra in attacco. x: 0 = fondo dell'end zone che difendiamo, 1000 = fondo di quella che attacchiamo; y: da 0 (sinistra) a 1000 (destra)
   guardando verso l'attacco. Il cambio di campo non altera i dati; come lo si vede sullo schermo è solo una scelta di visualizzazione. Posizione sconosciuta = nessun campo `c`: mai valori inventati.
   Campi già usati dagli eventi di prima (da NON riusare): t s a k p loc out o i n.
   Partita: `rec:'a'` (registrazione avanzata; assente = semplice) · `rv` (versione di questo formato) · `sq` (contatore degli id) · `fld:{L,W,Z}` (metri) · `hk` (soglia huck e sparo, metri; di base 35) · `ty:1` (chiedi il tipo di lancio).
   Meta: `ra` = indice dell'evento da cui si registra in avanzato (0 = dall'inizio della meta; assente = mai) · `rz` = indice da cui si è tornati alla registrazione semplice (assente = mai).
   Un possesso è «tracciato» solo se inizia a partire da `ra` ed è finito prima di `rz`.
   Piano e decisioni: docs/MODALITA-AVANZATA-PIANO.md. */
import {unaVolta} from './01-util.js';
import {FORMATI} from './01a-formati.js';
export const TRK_MAX=1000;
export const TRK_RV=1;
export const TRK_TIPI=['bh','fh','ha','sc','bl','ot'];   /* backhand, forehand, hammer, scoober, blade, altro (facoltativo) */
export const TRK_YL={bh:'Backhand',fh:'Forehand',ha:'Hammer',sc:'Scoober',bl:'Blade',ot:'Altro'};
/* metri (L = lunghezza totale comprese le end zone). BEACH: valori PROVVISORI (non verificati sul regolamento): `prov` lo segnala all'interfaccia e ai calcoli */
const TRK_FLD=Object.fromEntries(Object.entries(FORMATI).map(([k,q])=>[k,{L:q.fld.L,W:q.fld.W,Z:q.fld.Z,prov:0}]));   /* beach: 75 × 25 m scelti dall'utente; end zone 15 m (≈ 16 yard). `prov:1` fa comparire l'avviso «misure provvisorie» nel pannello del campo */
const isN=v=>typeof v==='number'&&isFinite(v);
const real=x=>!!x&&x!=='unk'&&x!=='team';
export const trkMode=g=>g&&g.rec==='a'?'a':'s';
export function trkFld(g){const f=g&&g.fld,d=TRK_FLD[g&&TRK_FLD[g.mode]?g.mode:'grass'];
 if(f&&isN(f.L)&&isN(f.W)&&f.L>=20&&f.L<=200&&f.W>=10&&f.W<=100)return{L:f.L,W:f.W,Z:isN(f.Z)&&f.Z>=0&&f.Z<=f.L/3?f.Z:d.Z,prov:0};
 return{L:d.L,W:d.W,Z:d.Z,prov:d.prov}}
export const trkHuckM=g=>{if(g&&isN(g.hk)&&g.hk>=5&&g.hk<=100)return g.hk;const q=g&&FORMATI[g.mode];return g&&g.mode==='custom'?Math.max(5,Math.min(100,Math.round(trkFld(g).L*0.35))):q&&q.huck||35};   /* soglia di partenza: 35 m (grass e beach come sempre), 12 m indoor, circa 35 % della lunghezza nelle personalizzate */

/* ---- coordinate: numeri 0…1000 (interfaccia, calcoli) ↔ testo base 36 (salvataggio) ---- */
export const trkCo=(c,n)=>Array.isArray(c)&&c.length===n*2&&c.every(v=>Number.isInteger(v)&&v>=0&&v<=TRK_MAX);
export const trkNorm=(fx,fy)=>[Math.round(Math.min(1,Math.max(0,fx))*TRK_MAX),Math.round(Math.min(1,Math.max(0,fy))*TRK_MAX)];   /* frazione 0…1 dello schermo → coordinate */
export const trkEnc=c=>c.map(v=>v.toString(36).padStart(2,'0')).join('');
export function trkDec(s){if(typeof s!=='string'||!/^(?:[0-9a-z]{4})+$/.test(s))return null;const o=[];for(let i=0;i<s.length;i+=2){const v=parseInt(s.slice(i,i+2),36);if(v>TRK_MAX)return null;o.push(v)}return o}
export const trkC=e=>e&&e.c!=null?trkDec(e.c):null;   /* le posizioni di un evento come numeri, o null se mancano (o non sono valide) */

/* ---- distanze (da coordinate e dimensioni del campo: mai misure fisse) ---- */
export const trkFwd=(g,c)=>(c[2]-c[0])/TRK_MAX*trkFld(g).L;                                  /* metri guadagnati verso la meta che attacchiamo (negativo = indietro) */
export const trkHuck=(g,c)=>trkCo(c,2)&&trkFwd(g,c)>=trkHuckM(g);                             /* huck = guadagno in avanti pari o oltre la soglia */
export function trkZona(g,x){const f=trkFld(g),z=f.Z/f.L*TRK_MAX;return x>=TRK_MAX-z?'att':x<=z?'dif':'mid'}   /* end zone che attacchiamo / che difendiamo / zona centrale */

/* Dentro la end zone che attacchiamo non si passa: chi riceve lì ha segnato. Un disco RECUPERATO (difesa o errore avversario) dentro quella end zone si rimette in gioco dalla linea di meta:
   `trkGoalX` è l'ultima x del campo di gioco prima della end zone, `trkRecov` porta lì un punto di recupero che sta dentro la meta (g facoltativo: senza, il campo standard). */
export const trkGoalX=g=>{const f=trkFld(g);return Math.ceil(TRK_MAX-f.Z/f.L*TRK_MAX)-1};
export const trkRecov=(g,pt)=>pt&&pt[0]>trkGoalX(g)?[trkGoalX(g),pt[1]]:pt;

/* ---- forma degli eventi ---- */
export function trkLen(e){   /* quanti punti porta `c`: 2 = origine e arrivo, 1 = un solo punto, 0 = l'evento non ha posizioni */
 if(e.t==='ps')return 2;
 if(e.t==='goal')return e.a?2:1;            /* senza assist (Callahan): solo dove si prende il disco */
 if(e.t==='to')return e.k==='s'?1:2;        /* stall: dove si tiene il disco; altrimenti da dove parte il lancio a dove arriva */
 if(e.t==='def'||e.t==='opp'||e.t==='pull')return 1;
 return 0}
const cOk=e=>{const n=trkLen(e),c=trkC(e);return !!n&&!!c&&(c.length===n*2||c.length===2)};   /* tutti i punti, oppure il solo arrivo */
export const trkEnd=e=>{const c=trkC(e);return c?[c[c.length-2],c[c.length-1]]:null;};   /* dove è finito il disco in questo evento, se si sa */
export function trkEvOk(e){   /* '' se la forma è valida, altrimenti il motivo (in italiano) */
 if(e.c!=null&&!cOk(e))return 'coordinate non valide';
 if(e.t==='ps'&&!e.r)return 'passaggio senza ricevitore';
 if(e.y!=null&&!TRK_TIPI.includes(e.y))return 'tipo di lancio sconosciuto';
 if(e.q!=null&&!(Number.isInteger(e.q)&&e.q>0))return 'identificativo non valido';
 if(e.d!=null&&!(Number.isInteger(e.d)&&e.d>=0))return 'tempo non valido';
 return ''}
/* dà all'evento nuovo il suo progressivo (stabile: non si riusa dopo un annulla) e il tempo, in secondi, dall'inizio della meta; `now` serve ai test */
export function trkId(g,e){e.q=g.sq=(Number.isInteger(g.sq)?g.sq:0)+1;return e}   /* solo il progressivo: per gli eventi aggiunti a mano da «Modifica meta» (il tempo non si conosce) */
export function trkStamp(g,p,e,now){trkId(g,e);if(isN(p.t0)){const d=((now==null?Date.now():now)-p.t0)/1000;if(d>=0)e.d=Math.round(d)}return e}

/* ---- pulizia alla lettura (chiamata da normG/normP): tiene solo ciò che ha una forma valida, senza mai inventare dati ---- */
export function trkNormG(g){
 if(g.rec!==undefined&&g.rec!=='a')delete g.rec;
 if(g.fld!=null&&!(typeof g.fld==='object'&&isN(g.fld.L)&&isN(g.fld.W)))delete g.fld;
 if(g.hk!=null&&!(isN(g.hk)&&g.hk>=5&&g.hk<=100))delete g.hk;
 if(g.ty!==undefined&&g.ty!==1)delete g.ty;
 if(g.sl!==undefined&&g.sl!=='l')delete g.sl;
 let m=0;g.points.concat(g.cur?[g.cur]:[]).forEach(p=>p.events.forEach(e=>{if(Number.isInteger(e.q)&&e.q>m)m=e.q}));
 if(m||g.sq!=null)g.sq=Math.max(Number.isInteger(g.sq)?g.sq:0,m);   /* il contatore non scende mai sotto il massimo id presente */
 return g}
export function trkNormP(p){
 if(p.ra!=null&&!(Number.isInteger(p.ra)&&p.ra>=0))delete p.ra;
 if(p.rz!=null&&!(Number.isInteger(p.rz)&&p.rz>=0))delete p.rz;
 p.events.forEach(e=>{
  if(e.c!=null&&!cOk(e))delete e.c;
  if(e.y!=null&&!TRK_TIPI.includes(e.y))delete e.y;
  if(e.q!=null&&!(Number.isInteger(e.q)&&e.q>0))delete e.q;
  if(e.d!=null&&!(Number.isInteger(e.d)&&e.d>=0))delete e.d});
 return p}

/* ---- possessi (derivati dagli eventi, mai salvati) ----
   Ogni possesso: {di:'us'|'them', from, a, b, n, end, tr, t0, t1}
   from = come inizia ('start' inizio meta in attacco · 'cont' inizio meta in difesa senza pull (continuous play: lo raccoglie l'avversario) · 'pull' dopo il nostro pull · 'to' dopo un nostro turnover · 'def'/'opp' dopo un recupero · 'callahan'),
   a/b = primo e ultimo evento (b = null se in corso), n = passaggi COMPLETATI (i `ps` più l'ultimo lancio di un goal con assist), end = 'goal'|'to'|'def'|'opp'|'them'|'callahan'|null,
   tr = tracciato (solo nostri): inizia a partire da `ra` e finisce prima di `rz` (se si è tornati al semplice), quindi ogni passaggio dovrebbe essere registrato · t0/t1 = tempi (secondi dall'inizio della meta) se noti. */
export const trkPoss=p=>unaVolta('poss',p,possDi);
function possDi(p){
 const E=p.events,ra=p.ra==null?Infinity:p.ra,out=[];let cur=null;
 const tm=e=>isN(e.d)?e.d:null;
 const open=(di,from,a,t)=>{cur={di,from,a,b:null,n:0,end:null,tr:di==='us'&&a>=ra,t0:t,t1:null};out.push(cur)};
 const shut=(end,b,t)=>{cur.end=end;cur.b=b;cur.t1=t;cur=null};
 if(p.type==='O')open('us','start',0,null);
 else if(p.np&&!E.some(e=>e.t==='pull'))open('them','cont',0,null);   /* continuous play: niente pull, il disco è a terra e lo raccoglie l'avversario */
 E.forEach((e,i)=>{
  if(e.t==='pull'){if(!cur)open('them','pull',i+1,tm(e))}
  else if(e.t==='ps'){if(cur&&cur.di==='us')cur.n++}
  else if(e.t==='goal'){
   if(cur&&cur.di==='us'){if(e.a)cur.n++;shut('goal',i,tm(e))}
   else if(cur){shut('callahan',i,tm(e));open('us','callahan',i,tm(e));shut('goal',i,tm(e))}}   /* Callahan: il disco passa a noi e si segna nello stesso evento */
  else if(e.t==='to'){if(cur&&cur.di==='us'){shut('to',i,tm(e));open('them','to',i+1,tm(e))}}
  else if(e.t==='def'||e.t==='opp'){if(cur&&cur.di==='them'){shut(e.t,i,tm(e));open('us',e.t,i+1,tm(e))}}
  else if(e.t==='them'){if(cur&&cur.di==='them')shut('them',i,tm(e))}});
 if(p.rz!=null)out.forEach(q=>{if(q.b==null||q.b>=p.rz)q.tr=false});   /* si è tornati al semplice: il possesso che finisce dopo (o è ancora aperto) ha passaggi non registrati */
 return out}
export const trkDur=q=>q.t0!=null&&q.t1!=null&&q.t1>=q.t0?q.t1-q.t0:null;   /* durata in secondi, solo se si conoscono entrambi i tempi: mai stimata */
/* copertura: quante mete e quanti nostri possessi sono tracciati (serve a dire «su N di M» accanto a ogni statistica dei passaggi) */
export function trkCover(pts){let pt=0,pk=0,poss=0,tr=0;
 pts.forEach(p=>{const Q=trkPoss(p).filter(q=>q.di==='us'),k=Q.filter(q=>q.tr).length;pt++;if(k)pk++;poss+=Q.length;tr+=k});
 return{pt,pk,poss,tr}}

/* ---- lanci di una meta, con il lanciatore RISOLTO e le posizioni RISOLTE ----
   Per ogni lancio dei nostri possessi: {ei, q, tr, kind, ok, f, r, s, e, c, err}
   kind 'ps' passaggio completato · 'goal' passaggio dell'assist (solo se c'è un assist) · 'to' lancio non riuscito (err 't' = errore del lanciatore: lancio sbagliato o grande difesa avversaria;
   err 'r' = errore del ricevitore: drop; ek = tipo di turnover: l errore di lancio · d grande difesa avversaria · i intercetto · p drop) · 'stall' il disco è tenuto troppo a lungo (non è un lancio) · ok = completato (true/false; null per lo stall)
   f = chi lancia (`f` salvato oppure il ricevitore del passaggio precedente nello stesso possesso; null se non si sa), r = chi riceve.
   s = partenza [x,y] e e = arrivo [x,y]: o null se non si sanno. La partenza è quella scritta (4 numeri) oppure l'arrivo dell'evento prima (o il punto in cui si è recuperato il disco),
   ma NON se la catena è interrotta (chi lancia non è chi aveva ricevuto: un passaggio non è stato registrato, il disco potrebbe stare altrove). c = [x0,y0,x1,y1] solo se si sanno entrambe.
   Lo stall non ha partenza né arrivo: `at` = dove si tiene il disco. Un lancio con f o r «non ricordo» ('unk') resta un lancio ma non si attribuisce a nessuno. */
export function trkThrows(p,g){const E=p.events,Q=trkPoss(p),out=[];
 Q.forEach((q,qi)=>{if(q.di!=='us')return;let h=null,pos=null;
  const o=q.a>0?E[q.a-1]:null;if(o&&(o.t==='def'||o.t==='opp'))pos=trkRecov(g,trkEnd(o));   /* appena recuperato: il disco sta dove è stato preso (se è dentro la end zone che attacchiamo, si riparte dalla linea di meta) */
  for(let i=q.a;i<=(q.b==null?E.length-1:q.b);i++){const e=E[i],c=trkC(e),base={ei:i,q:qi,tr:q.tr};
   const geo=(f,prev)=>{const s=c&&c.length===4?[c[0],c[1]]:(!real(f)||!real(prev)||f===prev?pos:null),en=c?[c[c.length-2],c[c.length-1]]:null;pos=en;
    return{s,e:en,c:s&&en?[s[0],s[1],en[0],en[1]]:null}};
   if(e.t==='ps'){const f=e.f||h;out.push(Object.assign(base,{kind:'ps',ok:true,f:f||null,r:e.r},geo(f,h),{y:e.y||null,prev:h}));h=e.r}
   else if(e.t==='goal'&&e.a)out.push(Object.assign(base,{kind:'goal',ok:true,f:e.a,r:e.s},geo(e.a,h),{y:e.y||null,prev:h}));
   else if(e.t==='to'){
    if(e.k==='s')out.push(Object.assign(base,{kind:'stall',ok:null,f:e.p,r:null,s:null,e:null,c:null,at:c&&c.length===2?c:null}));
    else if(e.k==='p'){const f=e.f||h||null;out.push(Object.assign(base,{kind:'to',ok:false,err:'r',ek:'p',f,r:e.p},geo(f,h),{y:e.y||null,prev:h}))}
    else out.push(Object.assign(base,{kind:'to',ok:false,err:'t',ek:e.k||'l',f:e.p,r:e.r||null},geo(e.p,h),{y:e.y||null,prev:h}))}}});
 return out}

/* ---- coerenza (si aggiunge ai controlli di issues() in 36-regole-modifica.js) ---- */
export function trkIssues(p,g){const o=[],E=p.events,Q=trkPoss(p),n=i=>'Azione '+(i+1)+': ';
 E.forEach((e,i)=>{const bad=trkEvOk(e);if(bad)o.push(n(i)+bad);
  if(e.t==='ps'&&!Q.some(q=>q.di==='us'&&i>=q.a&&(q.b==null||i<=q.b)))o.push(n(i)+'passaggio senza avere il disco')});
 trkThrows(p,g).forEach(t=>{if(!t.tr)return;const e=E[t.ei];
  if(t.kind==='ps'&&t.e&&trkZona(g,t.e[0])==='att')o.push(n(t.ei)+'passaggio con arrivo nella end zone che attacchiamo: chi riceve lì ha segnato (è una meta)');
  if((t.kind==='ps'||t.kind==='goal')&&t.s&&trkZona(g,t.s[0])==='att')o.push(n(t.ei)+'lancio che parte dalla end zone che attacchiamo: da lì non si passa');   /* la catena si controlla solo dove si è registrato ogni passaggio */
  if(t.kind==='ps'){
   if(!t.f)o.push(n(t.ei)+'passaggio senza lanciatore: il primo lancio di un possesso va indicato');
   else if(e.f&&real(e.f)&&real(t.prev)&&e.f!==t.prev)o.push(n(t.ei)+'il lanciatore non è chi ha ricevuto il passaggio precedente');
   if(real(t.f)&&t.f===t.r)o.push(n(t.ei)+'lanciatore e ricevitore coincidono')}
  else if(t.kind==='goal'&&real(t.f)&&real(t.prev)&&t.f!==t.prev)o.push(n(t.ei)+'chi fa assist non è chi ha ricevuto il passaggio precedente');
  else if(t.kind==='to'&&t.err==='t'&&real(t.f)&&real(t.prev)&&t.f!==t.prev)o.push(n(t.ei)+'chi lancia non è chi ha ricevuto il passaggio precedente');
  else if(t.kind==='to'&&t.err==='r'&&e.f&&real(e.f)&&real(t.prev)&&e.f!==t.prev)o.push(n(t.ei)+'chi lancia non è chi ha ricevuto il passaggio precedente')});
 return o}

/* ---- il disco ADESSO (serve a registrare il passaggio successivo; si ricava dagli eventi, non si salva) ----
   {us, h, x, q}: us = il disco è nostro · h = chi lo ha (il ricevitore dell'ultimo passaggio), null se non si sa · x = dove si trova [x,y] se nota ·
   q = il possesso nostro in corso (o null). Dopo un recupero (difesa/errore avversario) il disco è nostro ma NON si assume chi lo prende: h resta null. */
export function trkDisc(p,g){const Q=trkPoss(p),E=p.events,l=Q.length?Q[Q.length-1]:null;
 if(!l||l.b!=null||l.di!=='us')return{us:false,h:null,x:null,q:null,ez:false};
 const o=l.a>0?E[l.a-1]:null;let h=null,x=o&&(o.t==='def'||o.t==='opp')?trkEnd(o):null,ez=!!x&&x[0]>trkGoalX(g);if(ez)x=trkRecov(g,x);   /* appena recuperato: il disco sta dove è stato preso */
 for(let i=l.a;i<E.length;i++){const e=E[i];if(e.t==='ps'){h=real(e.r)?e.r:null;x=trkEnd(e);ez=false}}   /* dopo un passaggio: il disco sta dove è arrivato (null se non si sa) */
 return{us:true,h,x,q:l,ez}}

/* ---- modifica di un evento già registrato: ciò che l'evento nuovo non ridice resta (id, tempo, posizioni, tipo di lancio…) se ha ancora senso ---- */
export function trkKeep(old,ev){
 if(!old||!ev||old.t!==ev.t)return ev;
 ['q','d'].forEach(k=>{if(old[k]!=null&&ev[k]==null)ev[k]=old[k]});
 if(old.y!=null&&ev.y==null)ev.y=old.y;
 if(old.ic!=null&&ev.ic==null&&ev.t==='def')ev.ic=old.ic;
 if(old.t==='to'&&old.k===ev.k)['f','r'].forEach(k=>{if(old[k]!=null&&ev[k]==null)ev[k]=old[k]});
 if(old.c!=null&&ev.c==null&&(old.t!=='to'||(old.k==='s')===(ev.k==='s'))){const c=trkDec(old.c);if(c&&(c.length===trkLen(ev)*2||c.length===2))ev.c=old.c}   /* le posizioni restano se l'evento ne porta ancora lo stesso numero (o il solo arrivo); uno stall non è un lancio */
 return ev}

/* ---- campo sullo schermo: orientamento 'r' attacco verso destra · 'l' sinistra · 'u' in alto · 'd' in basso ----
   Le coordinate salvate non cambiano mai: x lungo l'attacco, y da sinistra a destra guardando verso l'attacco. Qui si passa da coordinate a frazioni dello schermo (0…1) e ritorno. */
export function trkScr(o,x,y){const a=x/TRK_MAX,b=y/TRK_MAX;
 return o==='l'?[1-a,1-b]:o==='u'?[b,1-a]:o==='d'?[1-b,a]:[a,b]}
export function trkUnscr(o,fx,fy){
 return o==='l'?trkNorm(1-fx,1-fy):o==='u'?trkNorm(1-fy,fx):o==='d'?trkNorm(fy,1-fx):trkNorm(fx,fy)}
