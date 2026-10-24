// "Test dei test" per il codice NUOVO dell'app (Fase 3): introduce un difetto alla volta in una copia di app/ e verifica che i test unitari lo RILEVINO.
// Uso: node tools/mutation-check-app.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = [
  // [nome, file, testo da cambiare, testo nuovo]
  ['il blocco dei salvataggi non c\'è', 'js/02a-archivio-base.js', 'function persistLocal(){if(SYS.SAVELOCK)return false;', 'function persistLocal(){'],
  ['la quarantena non scrive nulla', 'js/02a-archivio-base.js', 'if(localStorage.getItem(k)==null)localStorage.setItem(k,raw)', 'void 0'],
  ['un valore che non è un oggetto sembra valido', 'js/02a-archivio-base.js', "if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('forma inattesa');", ''],
  ['copia prima della migrazione con versione sbagliata', 'js/03-stato-dati.js', "'premig-v'+preV", "'premig-v'+S.tmv"],
  ['i pannelli bloccanti si chiudono toccando fuori', 'js/02a-archivio-base.js', 'const sheetClosable=()=>!!UI.SHEET&&!UI.SHEET.lock;', 'const sheetClosable=()=>!!UI.SHEET;'],
  ['uno stato vuoto sostituisce l\'ultimo salvataggio', 'js/02b-archivio-copie.js', 'async function archPutCur(){if(archEmpty())return false;', 'async function archPutCur(){'],
  ['si conservano troppe copie di inizio sessione', 'js/02b-archivio-copie.js', 'avvio:3,', 'avvio:50,'],
  ['l\'elenco mostra anche le copie con gli stessi dati', 'js/02b-archivio-copie.js', 'if(seen.has(k))return false;', ''],
  ['la copia non verifica l\'impronta', 'js/02b-archivio-copie.js', 'typeof j===\'string\'&&h53(j)===m.h?j:null', 'typeof j===\'string\'?j:null'],
  ['il recupero non blocca le scritture', 'js/02b-archivio-copie.js', 'ARCH.offerK=SYS.RECOVER?\'rcv\':\'rcvi\';SYS.SAVELOCK=true;', 'ARCH.offerK=SYS.RECOVER?\'rcv\':\'rcvi\';'],
  ['il ripristino non salva prima i dati attuali', 'js/36a-archivio-pannelli.js', "if(!SYS.SAVELOCK&&!archEmpty())await archSnapshot('prima-ripristino'", "if(false)await archSnapshot('prima-ripristino'"],
  ['due copie uguali si duplicano', 'js/02b-archivio-copie.js', 'if(last&&last.h===h)return last.id;', ''],
  ['un errore blocca la fila delle operazioni', 'js/02b-archivio-copie.js', 'ARCH.q=p.catch(e=>{ARCH.err=String(e&&e.message||e)});', 'ARCH.q=p;'],
  ['il tetto di spazio non si applica', 'js/02b-archivio-copie.js', 'if(tot<=SNAPBYTES)break;', 'break;'],
  ['la copia non annota che il telefono non salvava', 'js/02b-archivio-copie.js', 'lok=SYS.localOk!==false;', 'lok=true;'],
  ['dati più recenti: si propone anche se la memoria funzionava', 'js/02b-archivio-copie.js', 'ARCH.cur.lok===false&&ARCH.cur.hd', 'ARCH.cur.hd'],
  ['dati più recenti: si propone anche se i dati sono uguali', 'js/02b-archivio-copie.js', 'ARCH.cur.hd!==archData()&&', ''],
  ['l\'id della partita non viene controllato', 'js/34a-backup-importa.js', "typeof x.id==='string'&&IMP_ID.test(x.id)", "typeof x.id==='string'"],
  ['«testo libero» vale anche per nomi che esistono in ogni oggetto (toString…)', 'js/34a-backup-importa.js', 'Object.prototype.hasOwnProperty.call(IMP_FREE,key)', '(key in IMP_FREE)'],
  ['dai nomi non si tolgono < e >', 'js/34a-backup-importa.js', "if(key==='name'&&/[<>]/.test(v)){st.fields++;v=v.replace(/[<>]/g,'')}", ''],
  ['il numero di maglia è testo libero', 'js/34a-backup-importa.js', 'const IMP_FREE={name:500,notes:100000};', "const IMP_FREE={name:500,notes:100000,num:100};"],
  ['i testi tecnici non vengono controllati', 'js/34a-backup-importa.js', "return IMP_SAFE.test(v)?v:(st.fields++,undefined)", 'return v'],
  ['i nomi dei campi non vengono controllati', 'js/34a-backup-importa.js', "||!IMP_SAFE.test(k)){st.fields++;return}", "){st.fields++;return}"],
  ['__proto__ non viene scartato', 'js/34a-backup-importa.js', "if(k==='__proto__'||k==='constructor'||k==='prototype'||", 'if('],
  ['l\'integrità del backup non viene verificata', 'js/34a-backup-importa.js', "impSum(o)!==o.checksum", "false"],
  ['Unisci aggiunge anche le partite già presenti', 'js/34a-backup-importa.js', "if(S.games.some(x=>x.id===g.id))dup++;", "if(false)dup++;"],
  ['Ripristina non segna come eliminate le partite che spariscono', 'js/34a-backup-importa.js', ".concat(was.filter(x=>!now.includes(x)&&!(S.dels||[]).includes(x)))", ""],
  ['Ripristina applica un filtro squadra inesistente', 'js/34a-backup-importa.js', "if(st.tf&&S.teams.some(t=>t.id===st.tf))S.tf=st.tf;", "if(st.tf)S.tf=st.tf;"],
  ['il backup si ricorda anche se annullato', 'js/34a-backup-importa.js', "if(r.status==='declined')return 'Download annullato';", ""],
  ['importazione senza copia di sicurezza', 'js/34a-backup-importa.js', "async function impBackupFirst(){if(archEmpty())return;", "async function impBackupFirst(){return;"],
  ['il foglio di scelta compare anche con più file', 'js/34a-backup-importa.js', "if(fs.length===1&&cs.length===1&&", "if(cs.length>=1&&"],
  ['il foglio di scelta compare anche con l\'archivio vuoto', 'js/34a-backup-importa.js', "cs[0].games.length&&!archEmpty()", "cs[0].games.length"],
  ['sync: una modifica rifiutata perché online c\'è di meglio risulta inviata', 'js/34c-sync-motore.js', 'if(mine&&(x.ok===true||+x.u===mine.u))SY.known[x.id]=mine.u;', 'if(mine)SY.known[x.id]=mine.u;'],
  ['sync: il piano scarica anche ciò che qui è più recente', 'js/34c-sync-motore.js', 'if(r.u>l.u)pull.push(id);else if(l.u>r.u)push.push(id);else same.push(id)', 'if(r.u>=l.u)pull.push(id);else if(l.u>r.u)push.push(id);else same.push(id)'],
  ['sync: le eliminazioni non si propagano', 'js/34c-sync-motore.js', "if(r.deleted){if(i>=0){S.games.splice(i,1);", "if(false){if(i>=0){S.games.splice(i,1);"],
  ['sync: nessuna copia prima di sostituire modifiche non inviate', 'js/34c-sync-motore.js', 'if(rows.some(r=>pend.has(r.id)))await syBackupFirst', 'if(false)await syBackupFirst'],
  ['sync: i dati dal servizio non vengono puliti', 'js/34c-sync-motore.js', "function syCleanGame(d,id){const g=impClean(d,'',0,{fields:0});", "function syCleanGame(d,id){const g=d;"],
  ['sync: il token non si rinnova prima della scadenza', 'js/34b-sync-rete.js', 'SY.sess.expires_at-Math.floor(Date.now()/1000)<90', 'false'],
  ['sync: un 401 non riprova dopo il rinnovo', 'js/34b-sync-rete.js', 'if(e.status!==401||e.retried)throw e;', 'throw e;'],
  ['sync: il primo collegamento non chiede nulla', 'js/34c-sync-motore.js', 'if(syHas()&&remoteHas){', 'if(false){'],
  ['sync: i tentativi non si allungano', 'js/34c-sync-motore.js', 'Math.min(300000,5000*Math.pow(3,SY.tries++))', '5000'],
  ['sync: una modifica fatta durante lo scarico viene sovrascritta', 'js/34c-sync-motore.js', 'if(lu>r.u)return;', ''],
  ['sync: la lapide per una partita mai inviata resta in attesa', 'js/34c-sync-motore.js', 'if(L[id].del&&!R[id])SY.known[id]=L[id].u', 'void 0'],
  ['sync: l\'uscita lascia la sessione', 'js/34b-sync-rete.js', "async function syLogout(){const t=SY.sess&&SY.sess.access_token;SY.sess=null;", "async function syLogout(){const t=SY.sess&&SY.sess.access_token;"],
  ['sync: un codice sbagliato viene scambiato per sessione scaduta', 'js/34b-sync-rete.js', "'account non confermato':/otp_expired", "'account non confermato':status===403?'accesso scaduto':/otp_expired"],
  ['sync: la password errata non ha il suo messaggio', 'js/34b-sync-rete.js', "/invalid_credentials|invalid login credentials/i.test(raw+code)?'email o password errate'", "false?'email o password errate'"],
  ["avanzata: la soglia dell'huck è esclusiva (30 m esatti non basta)", "js/27a-avanzata-modello.js", "trkCo(c,2)&&trkFwd(g,c)>=trkHuckM(g)", "trkCo(c,2)&&trkFwd(g,c)>trkHuckM(g)"],
  ["avanzata: l'huck conta anche la distanza laterale", "js/27a-avanzata-modello.js", "trkCo(c,2)&&trkFwd(g,c)>=trkHuckM(g)", "trkCo(c,2)&&trkDist(g,c)>=trkHuckM(g)"],
  ["avanzata: le coordinate fuori scala sembrano valide", "js/27a-avanzata-modello.js", "c.every(v=>Number.isInteger(v)&&v>=0&&v<=TRK_MAX)", "c.every(v=>Number.isInteger(v)&&v>=0)"],
  ["avanzata: la codifica delle coordinate non riempie a 2 caratteri", "js/27a-avanzata-modello.js", "v.toString(36).padStart(2,'0')", "v.toString(36).padStart(1,'0')"],
  ["avanzata: la lettura delle coordinate accetta valori oltre 1000", "js/27a-avanzata-modello.js", "if(v>TRK_MAX)return null;", "void 0;"],
  ["avanzata: un possesso iniziato prima del cambio di modalità risulta tracciato", "js/27a-avanzata-modello.js", "tr:di==='us'&&a>=ra", "tr:di==='us'"],
  ["avanzata: il Callahan non chiude il possesso avversario", "js/27a-avanzata-modello.js", "else if(cur){shut('callahan',i,tm(e));open('us','callahan',i,tm(e));shut('goal',i,tm(e))}}", "else if(cur){shut('goal',i,tm(e))}}"],
  ["avanzata: il passaggio dell'assist non conta fra i completati", "js/27a-avanzata-modello.js", "if(e.a)cur.n++;shut('goal',i,tm(e))", "shut('goal',i,tm(e))"],
  ["avanzata: la durata di un possesso si calcola anche senza i tempi", "js/27a-avanzata-modello.js", "q.t0!=null&&q.t1!=null&&q.t1>=q.t0?q.t1-q.t0:null", "q.t1-q.t0"],
  ["avanzata: il lanciatore non si ricava dal ricevitore precedente", "js/27a-avanzata-modello.js", "if(e.t==='ps'){const f=e.f||h;", "if(e.t==='ps'){const f=e.f;"],
  ["avanzata: un drop è attribuito al lanciatore", "js/27a-avanzata-modello.js", "{kind:'to',ok:false,err:'r',", "{kind:'to',ok:false,err:'t',"],
  ["avanzata: il contatore degli id non avanza", "js/27a-avanzata-modello.js", "e.q=g.sq=(Number.isInteger(g.sq)?g.sq:0)+1;", "e.q=(Number.isInteger(g.sq)?g.sq:0)+1;"],
  ["avanzata: la pulizia toglie il campo `i` degli eventi di cambio (collisione con `inj`)", "js/27a-avanzata-modello.js", "  if(e.q!=null&&!(Number.isInteger(e.q)&&e.q>0))delete e.q;", "  if(e.i!=null&&!(Number.isInteger(e.i)&&e.i>0))delete e.i;"],
  ["avanzata: la catena dei passaggi non si controlla", "js/27a-avanzata-modello.js", "trkThrows(p).forEach(t=>{if(!t.tr)return;", "trkThrows(p).forEach(t=>{return;"],
  ["avanzata: la catena si controlla anche nelle mete non tracciate", "js/27a-avanzata-modello.js", "trkThrows(p).forEach(t=>{if(!t.tr)return;", "trkThrows(p).forEach(t=>{"],
  ["avanzata: il contatore degli id può scendere sotto l'id più alto", "js/27a-avanzata-modello.js", "g.sq=Math.max(Number.isInteger(g.sq)?g.sq:0,m);", "g.sq=Number.isInteger(g.sq)?g.sq:0;"],
  ["avanzata: dopo il ritorno al semplice il possesso aperto risulta ancora tracciato", "js/27a-avanzata-modello.js", "if(q.b==null||q.b>=p.rz)q.tr=false", "if(q.b!=null&&q.b>=p.rz)q.tr=false"],
  ["avanzata: il ritorno al semplice non toglie il possesso che finisce dopo", "js/27a-avanzata-modello.js", "if(q.b==null||q.b>=p.rz)q.tr=false", "if(q.b==null)q.tr=false"],
  ["avanzata: un `rz` negativo sopravvive alla lettura", "js/27a-avanzata-modello.js", "if(p.rz!=null&&!(Number.isInteger(p.rz)&&p.rz>=0))delete p.rz;", ""],
  ["avanzata: dopo una difesa si assume chi ha il disco", "js/27a-avanzata-modello.js", "let h=null,x=o&&(o.t==='def'||o.t==='opp')?trkEnd(o):null;", "let h=o&&o.p&&real(o.p)?o.p:null,x=o&&(o.t==='def'||o.t==='opp')?trkEnd(o):null;"],
  ["avanzata: il portatore è il lanciatore invece del ricevitore", "js/27a-avanzata-modello.js", "if(e.t==='ps'){h=real(e.r)?e.r:null;x=trkEnd(e)}", "if(e.t==='ps'){h=real(e.f)?e.f:null;x=trkEnd(e)}"],
  ["avanzata: il disco non è più nostro dopo il turnover? (sempre nostro)", "js/27a-avanzata-modello.js", "if(!l||l.b!=null||l.di!=='us')return{us:false,h:null,x:null,q:null};", "if(!l)return{us:false,h:null,x:null,q:null};"],
  ["avanzata: la posizione del disco è l'origine del passaggio", "js/27a-avanzata-modello.js", "if(e.t==='ps'){h=real(e.r)?e.r:null;x=trkEnd(e)}", "if(e.t==='ps'){h=real(e.r)?e.r:null;x=trkC(e)&&trkC(e).length===4?[trkC(e)[0],trkC(e)[1]]:null}"],
  ["avanzata: la modifica di un evento perde l'id", "js/27a-avanzata-modello.js", "['q','d'].forEach(k=>{if(old[k]!=null&&ev[k]==null)ev[k]=old[k]});", ""],
  ["avanzata: la modifica di un evento tiene posizioni di forma sbagliata", "js/27a-avanzata-modello.js", "if(c&&(c.length===trkLen(ev)*2||c.length===2))ev.c=old.c", "if(c)ev.c=old.c"],
  ["avanzata: la modifica passa dati fra eventi di tipo diverso", "js/27a-avanzata-modello.js", "if(!old||!ev||old.t!==ev.t)return ev;", "if(!old||!ev)return ev;"],
  ["avanzata: il campo ruotato mostra la destra al posto della sinistra", "js/27a-avanzata-modello.js", "o==='u'?[b,1-a]:o==='d'?[1-b,a]:[a,b]", "o==='u'?[1-b,1-a]:o==='d'?[1-b,a]:[a,b]"],
  ["avanzata: dal tocco alle coordinate non si inverte la rotazione", "js/27a-avanzata-modello.js", "o==='u'?trkNorm(1-fy,fx):", "o==='u'?trkNorm(fy,fx):"],
  ["avanzata dal vivo: l'assist automatico vale anche se chi segna è il portatore", "js/05a-avanzata-stato.js", "return k.us && k.tr && realId(k.h) && k.h !== s ? k.h : null;", "return k.us && k.tr && realId(k.h) ? k.h : null;"],
  ["avanzata dal vivo: l'assist automatico vale anche nei possessi non tracciati", "js/05a-avanzata-stato.js", "return k.us && k.tr && realId(k.h) && k.h !== s ? k.h : null;", "return k.us && realId(k.h) && k.h !== s ? k.h : null;"],
  ["avanzata dal vivo: il punto toccato sopravvive a un annulla (posizione «vecchia» su un evento nuovo)", "js/05a-avanzata-stato.js", "if (T.k !== k) {", "if (false) {"],
  ["avanzata dal vivo: il portatore scelto a mano non salva il lanciatore", "js/33b-avanzata-azioni.js", "if (k.man) e.f = k.h;", ""],
  ["avanzata dal vivo: scegliere come portatore chi lo è già salva comunque un lanciatore", "js/33b-avanzata-azioni.js", "T.h = v === k.d.h ? null : v;", "T.h = v;"],
  ["avanzata dal vivo: la partenza scelta a mano non si salva", "js/33b-avanzata-azioni.js", "trkEnc(k.man && T.s ? [T.s[0], T.s[1], T.x[0], T.x[1]] : T.x)", "trkEnc(T.x)"],
  ["avanzata dal vivo: la partenza si salva sempre (4 numeri) anche quando si ricava", "js/33b-avanzata-azioni.js", "trkEnc(k.man && T.s ? [T.s[0], T.s[1], T.x[0], T.x[1]] : T.x)", "trkEnc(k.from ? [k.from[0], k.from[1], T.x[0], T.x[1]] : T.x)"],
  ["avanzata dal vivo: gli eventi di sempre non ricevono id e tempo", "js/33b-avanzata-azioni.js", "    trkStamp(g, p, e);\n    if (i !== sn.n) continue;", "    if (i !== sn.n) continue;"],
  ["avanzata dal vivo: gli eventi aggiunti da «Modifica meta» ricevono il tempo di adesso", "js/33b-avanzata-azioni.js", "if (!g || UI.ED !== null || !trkLive(g)) return null;", "if (!g || !trkLive(g)) return null;"],
  ["avanzata dal vivo: un drop non salva il lanciatore scelto a mano", "js/33b-avanzata-azioni.js", "if (e.k === 'p' && sn.h && !sn.ph && sn.h !== e.p) e.f = sn.h;", ""],
  ["avanzata dal vivo: lo stall non prende la posizione del disco", "js/33b-avanzata-azioni.js", "if (e.k === 's') { const s = x || f; if (s) e.c = trkEnc(s); }", "if (e.k === 's') { if (x) e.c = trkEnc(x); }"],
  ["avanzata dal vivo: il turnover chiede sempre «chi è coinvolto»", "js/05a-avanzata-stato.js", "return h ? { k: 'to2', p: h, av: 1 } : { k: 'to1' };", "return { k: 'to1' };"],
  ["avanzata dal vivo: l'errore di presa nel flusso di sempre chiede un giocatore in più", "js/06-regole-partita.js", "if(UI.P.av&&v==='p')nx({k:'to2r',p:UI.P.p})", "if(v==='p')nx({k:'to2r',p:UI.P.p})"],
  ["avanzata dal vivo: l'errore di presa nel flusso nuovo non chiede chi ha lasciato cadere", "js/06-regole-partita.js", "if(UI.P.av&&v==='p')nx({k:'to2r',p:UI.P.p})", "if(false)nx({k:'to2r',p:UI.P.p})"],
  ["avanzata dal vivo: il goal chiede sempre l'assist", "js/06-regole-partita.js", "if(h)nx({k:'g3',s:v,a:h});else nx({k:'g2',s:v})", "nx({k:'g2',s:v})"],
  ["avanzata dal vivo: l'annulla non riporta `ra`/`rz` dentro la meta", "js/06-regole-partita.js", " if(g.cur)trkClamp(g.cur)\n", "\n"],
  ["avanzata dal vivo: togliere un evento non sposta `ra`", "js/05a-avanzata-stato.js", "if (p[k] != null && i < p[k]) p[k] = Math.max(0, p[k] + d);", ""],
  ["avanzata dal vivo: aggiungere un evento non sposta `ra`", "js/36-regole-modifica.js", "c.events.splice(at,0,ev);trkShift(c,at,1)", "c.events.splice(at,0,ev)"],
  ["avanzata dal vivo: la modifica di un evento perde id e posizioni", "js/36-regole-modifica.js", "c.events[ed.ei]=trkKeep(c.events[ed.ei],ev)", "c.events[ed.ei]=ev"],
  ["avanzata dal vivo: tornando a semplice a metà meta non si segna dove", "js/05a-avanzata-stato.js", "if (c && c.ra != null && c.rz == null) c.rz = c.events.length;", ""],
  ["avanzata dal vivo: passando ad avanzata a metà meta non si segna da dove", "js/05a-avanzata-stato.js", "if (c && c.ra == null) { c.ra = c.events.length;", "if (c && c.ra == null) { c.ra = 0;"],
  ["avanzata dal vivo: la partita passata ad avanzata non ha versione e contatore", "js/05a-avanzata-stato.js", "g.rec = 'a'; if (!g.rv) g.rv = TRK_RV; if (!Number.isInteger(g.sq)) g.sq = 0;", "g.rec = 'a';"],
  ["avanzata dal vivo: «Cambia lato» non ruota", "js/33b-avanzata-azioni.js", "const FLIP = {r: 'l', l: 'r', u: 'd', d: 'u'}", "const FLIP = {r: 'r', l: 'l', u: 'u', d: 'd'}"],
  ["avanzata dal vivo: il tocco sul campo non tiene conto dell'orientamento", "js/33b-avanzata-azioni.js", "T.x = trkUnscr(T.o || 'r',", "T.x = trkUnscr('r',"],
  ["avanzata dal vivo: i comandi funzionano anche in una meta non tracciata", "js/33b-avanzata-azioni.js", "  if (!trkLive(g)) return;\n  const T = trkPend(g);", "  const T = trkPend(g);"],
  ["avanzata dal vivo: si può passare il disco a chi lo ha già (lanciatore = ricevitore)", "js/33a-avanzata-campo.js", "${hold && id === k.h ? offA(wH, 'on') : ''}", "${hold && id === k.h ? ' class=\"on\"' : ''}"],
  ["avanzata dal vivo: l'end zone supera un terzo del campo", "js/05a-avanzata-stato.js", "n.Z = Math.min(n.Z, Math.floor(n.L / 3));", ""],
  ["avanzata dal vivo: la soglia huck scende sotto il minimo", "js/05a-avanzata-stato.js", "g.hk = Math.max(5, Math.min(100, trkHuckM(g) + 5 * d))", "g.hk = Math.min(100, trkHuckM(g) + 5 * d)"],
  ["avanzata dal vivo: le misure standard non ripristinano la soglia huck", "js/05a-avanzata-stato.js", "if (v === 'R') { delete g.fld; delete g.hk; return; }", "if (v === 'R') { delete g.fld; return; }"],
  ["avanzata dal vivo: un tipo di lancio inesistente viene accettato", "js/33b-avanzata-azioni.js", "T.y = T.y === v || !TRK_TIPI.includes(v) ? null : v;", "T.y = T.y === v ? null : v;"],
  ["avanzata dal vivo: il tipo di lancio resta per i passaggi dopo", "js/05a-avanzata-stato.js", "T.h = null; T.y = null; T.ch = false; T.k = k;", "T.h = null; T.ch = false; T.k = k;"],
  ["avanzata dal vivo: il passaggio non salva il tipo di lancio", "js/33b-avanzata-azioni.js", "    if (T.y) e.y = T.y;\n", ""],
  ["avanzata dal vivo: l'assist non riceve il tipo di lancio", "js/33b-avanzata-azioni.js", "if (x) e.c = arr(); if (sn.y) e.y = sn.y; } else if (x) e.c = trkEnc(x); }", "if (x) e.c = arr(); } else if (x) e.c = trkEnc(x); }"],
  ["avanzata dal vivo: lo stall riceve il tipo di lancio", "js/33b-avanzata-azioni.js", "if (e.k === 's') { const s = x || f; if (s) e.c = trkEnc(s); }", "if (e.k === 's') { const s = x || f; if (s) e.c = trkEnc(s); if (sn.y) e.y = sn.y; }"],
  ["avanzata dal vivo: la riga del tipo di lancio compare anche se non richiesta", "js/33a-avanzata-campo.js", "const yr = g.ty === 1 && ok ?", "const yr = ok ?"],
  ["avanzata: un valore strano di `ty` sopravvive alla lettura", "js/27a-avanzata-modello.js", " if(g.ty!==undefined&&g.ty!==1)delete g.ty;\n", "\n"],
  ["avanzata: il drop non porta il tipo di lancio", "js/27a-avanzata-modello.js", "geo(f,h),{y:e.y||null,prev:h}))}", "geo(f,h),{prev:h}))}"],
  ["avanzata dal vivo: il pannello del campo compare anche nelle partite semplici", "js/33a-avanzata-campo.js", "if (trkMode(g) !== 'a' && !g.points.concat(g.cur ? [g.cur] : []).some(p => p.ra != null)) return '';", ""],
  ["avanzata: la lettura dei dati non pulisce i campi avanzati delle mete", "js/03-stato-dati.js", "delete p.marks;return trkNormP(p)}", "delete p.marks;return p}"],
  ["avanzata: la lettura dei dati non pulisce i campi avanzati della partita", "js/03-stato-dati.js", "g.half=null;return trkNormG(g)}", "g.half=null;return g}"],
  ["avanzata: i controlli di coerenza ignorano la catena dei passaggi", "js/36-regole-modifica.js", " return o.concat(trkIssues(p))}", " return o}"],
  ["avanzata: l'annulla non ha l'etichetta del passaggio", "js/06-regole-partita.js", ",ps:'Passaggio annullato'}", "}"],
];
// Prova di controllo: l'app non modificata deve passare, altrimenti i risultati non valgono.
const TESTS = fs.readdirSync(path.join(ROOT, 'tests/unit')).filter(f => f.endsWith('.test.mjs')).map(f => 'tests/unit/' + f);
const run = dir => spawnSync('node', ['--test', ...TESTS], { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { APP_TARGET: 'app', APP_DIR: dir }) });
const c = run(path.join(ROOT, 'app'));
if (c.status !== 0) { console.log('✗ Prova di controllo FALLITA sull\'app non modificata: il test dei test non è affidabile.\n' + c.stdout.slice(-600)); process.exit(2); }
console.log('✓ Prova di controllo: l\'app non modificata passa i test unitari\n');
let missed = 0; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut-app-'));
for (const [name, file, from, to] of M) {
  fs.rmSync(tmp, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, 'app'), tmp, { recursive: true });
  const f = path.join(tmp, file), src = fs.readFileSync(f, 'utf8'), n = src.split(from).length - 1;
  if (n !== 1) { console.log(`? ${name}: il testo da modificare compare ${n} volte (deve essere 1)`); missed++; continue; }
  fs.writeFileSync(f, src.replace(from, () => to));
  const r = run(tmp), bad = [...r.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map(m => m[1]);
  if (r.status !== 0 && bad.length) console.log(`✓ rilevato   — ${name}  (${bad.length} test falliti, es.: ${bad[0].slice(0, 70)})`);
  else { console.log(`✗ NON RILEVATO — ${name}`); missed++; }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(missed ? `\n${missed} difetti non rilevati: i test hanno dei buchi.` : `\nTutti i ${M.length} difetti introdotti sono stati rilevati.`);
process.exit(missed ? 1 : 0);
