// Dopo l'invio a TestFlight: revoca il certificato di SVILUPPO che Xcode ha creato su questo Mac di GitHub.
// Il Mac viene distrutto a fine esecuzione e con lui la chiave privata: il certificato resterebbe inutilizzabile sull'account Apple, fino al limite.
// Regole: solo su Mac ospitati da GitHub; solo certificati la cui chiave privata è nel portachiavi di questo Mac (impronta → numero di serie,
// mai per nome o per data); solo i tipi DEVELOPMENT e IOS_DEVELOPMENT, mai quelli di distribuzione. Non scrive chiavi, nomi o numeri di serie nel registro.
// Se un giorno il flusso importasse un certificato di sviluppo salvato (.p12), questo passo va tolto: revocherebbe anche quello.
import { execFileSync } from 'node:child_process';
import { X509Certificate, createPrivateKey, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const API = 'https://api.appstoreconnect.apple.com/v1/certificates';
export const TYPES = ['DEVELOPMENT', 'IOS_DEVELOPMENT'];
const serial = s => String(s || '').toUpperCase().replace(/[^0-9A-F]/g, '').replace(/^0+/, '');

/* certificati del portachiavi che hanno qui anche la chiave privata: «find-identity» elenca solo quelli, con l'impronta SHA-1 */
export function localCerts(identities, pems) {
  const own = new Set([...identities.matchAll(/^\s*\d+\)\s+([0-9A-F]{40})\b/gmi)].map(m => m[1].toUpperCase()));
  const out = new Map();
  for (const pem of pems.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []) {
    let c; try { c = new X509Certificate(pem); } catch { continue; }
    if (own.has(c.fingerprint.replaceAll(':', ''))) out.set(serial(c.serialNumber), c.raw.toString('base64'));
  }
  return out;   // numero di serie → contenuto
}

/* quali certificati dell'account si possono revocare: tipo di sviluppo, stesso numero di serie e, se Apple lo manda, stesso contenuto */
export function pickRevocable(remote, local) {
  return remote.filter(({ id, attributes: a = {} }) => {
    const mine = local.get(serial(a.serialNumber));
    return !!id && !!mine && TYPES.includes(a.certificateType) && (!a.certificateContent || a.certificateContent.replace(/\s/g, '') === mine);
  });
}

/* gettone per l'API di App Store Connect (ES256, vale 5 minuti) */
export function token({ APPSTORE_KEY_ID: kid, APPSTORE_ISSUER_ID: iss, APPSTORE_KEY_P8: p8 }, now = Date.now()) {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), iat = Math.floor(now / 1000);
  const body = b({ alg: 'ES256', kid, typ: 'JWT' }) + '.' + b({ iss, iat, exp: iat + 300, aud: 'appstoreconnect-v1' });
  return body + '.' + sign('sha256', Buffer.from(body), { key: createPrivateKey(p8), dsaEncoding: 'ieee-p1363' }).toString('base64url');
}

const security = (...args) => execFileSync('/usr/bin/security', args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });

/* ritorna quanti certificati ha revocato */
export async function run({ env = process.env, sec = security, http = fetch, log = console.log } = {}) {
  if (env.RUNNER_ENVIRONMENT !== 'github-hosted') { log('Non è un Mac ospitato da GitHub: non faccio nulla.'); return 0; }
  const local = localCerts(sec('find-identity', '-p', 'codesigning'), sec('find-certificate', '-a', '-p'));
  log(`Certificati con la chiave privata su questo Mac: ${local.size}`);
  if (!local.size) return 0;
  const call = async (url, method) => {
    const r = await http(url, { method, headers: { Authorization: 'Bearer ' + token(env) }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`App Store Connect ha risposto ${r.status} (${method})`);
    return r;
  };
  const { data } = await (await call(`${API}?filter[certificateType]=${TYPES.join(',')}&limit=200`, 'GET')).json();
  const mine = pickRevocable(data, local);
  for (const c of mine) await call(`${API}/${encodeURIComponent(c.id)}`, 'DELETE');
  log(`Certificati di sviluppo revocati: ${mine.length}`);
  return mine.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run().catch(e => {
  console.log(`::warning::Certificato di sviluppo non revocato: ${e.message}. Si può revocare a mano su developer.apple.com → Certificates.`);
  process.exitCode = 1;
});
