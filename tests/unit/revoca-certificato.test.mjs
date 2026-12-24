// Scelta del certificato da revocare dopo l'invio a TestFlight (tools/revoca-certificato-ci.mjs).
// I certificati qui sotto sono inventati, firmati da sé e senza chiave privata; hanno apposta tutti lo stesso nome.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { X509Certificate, generateKeyPairSync, verify } from 'node:crypto';
import { localCerts, pickRevocable, token, run } from '../../tools/revoca-certificato-ci.mjs';

const MAC = `-----BEGIN CERTIFICATE-----
MIIBmDCCAT+gAwIBAgIQChssPU5fYHGCk6S1xtfo+TAKBggqhkjOPQQDAjAjMSEw
HwYDVQQDDBhBcHBsZSBEZXZlbG9wbWVudDogUHJvdmEwIBcNMjYxMjI0MTg0OTU5
WhgPMjEyNjExMzAxODQ5NTlaMCMxITAfBgNVBAMMGEFwcGxlIERldmVsb3BtZW50
OiBQcm92YTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABOKfai6cq81KTT8cGNDZ
oUusOQ7QqBjdyeu881RtCrDu7x0ndlDJtAP9/9Rl9SpfJmrGilUeztzLFddt2zGN
D9OjUzBRMB0GA1UdDgQWBBS4to/3eRzIhXSjWDM6uA4KWvWqwzAfBgNVHSMEGDAW
gBS4to/3eRzIhXSjWDM6uA4KWvWqwzAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49
BAMCA0cAMEQCIACeb6JAoDAgG+BlSex4xX5bNDnDo9UmYr/cB1O6AG2+AiB72Jo/
DqNe4IDrZDCnmfPu1T+ck2GCvMh6pxc39XHMWw==
-----END CERTIFICATE-----`;
const ALTRO = `-----BEGIN CERTIFICATE-----
MIIBmTCCAT+gAwIBAgIQWxssPU5fYHGCk6S1xtfo8DAKBggqhkjOPQQDAjAjMSEw
HwYDVQQDDBhBcHBsZSBEZXZlbG9wbWVudDogUHJvdmEwIBcNMjYxMjI0MTg0OTU5
WhgPMjEyNjExMzAxODQ5NTlaMCMxITAfBgNVBAMMGEFwcGxlIERldmVsb3BtZW50
OiBQcm92YTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABMK9O2qlp03qq6rkkNcG
kBUfDoiyK9HlcLVKtzqjCoKIF4ilo6HkG9IApKq/LMWKsEdmcEmR65Tkwg5hquhj
HBWjUzBRMB0GA1UdDgQWBBSJYmRxtwi4Rk9j6DL+IF2TTRqZfzAfBgNVHSMEGDAW
gBSJYmRxtwi4Rk9j6DL+IF2TTRqZfzAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49
BAMCA0gAMEUCIQDn0w7niRGKiYbljUpWenKC6F23fiGNe60O55uRn3j5cQIgK0CK
nT81SQqeMM7jNG8UBqDrt9Rs4asNsEAWen59RmU=
-----END CERTIFICATE-----`;
const DIST = `-----BEGIN CERTIFICATE-----
MIIBmjCCAT+gAwIBAgIQbBssPU5fYHGCk6S1xtfo8TAKBggqhkjOPQQDAjAjMSEw
HwYDVQQDDBhBcHBsZSBEZXZlbG9wbWVudDogUHJvdmEwIBcNMjYxMjI0MTg0OTU5
WhgPMjEyNjExMzAxODQ5NTlaMCMxITAfBgNVBAMMGEFwcGxlIERldmVsb3BtZW50
OiBQcm92YTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABBYqkPFSRCmTna4HEjOz
1OwgiqLF3rRsjm4fYL0ltiNqvw4O7jMGYPbhnYt0oaqRMi5i8LAJcfmRzySxYfmI
InGjUzBRMB0GA1UdDgQWBBThRp8/E3FQqjakmmbAe0IRN0AVrTAfBgNVHSMEGDAW
gBThRp8/E3FQqjakmmbAe0IRN0AVrTAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49
BAMCA0kAMEYCIQDrEDD9ygddVGzH3r58HXztUb90Hok1NIB/XZ2m5w4nIwIhAJSA
K2/yhWKWRV1xCSgKbRnh1pOiH3Zqu041gZjOInaD
-----END CERTIFICATE-----`;
const x = p => new X509Certificate(p), sha = p => x(p).fingerprint.replaceAll(':', ''), der = p => x(p).raw.toString('base64');
const ident = (...p) => 'Policy: Code Signing\n  Matching identities\n' + p.map((c, i) => `  ${i + 1}) ${sha(c)} "Apple Development: Prova" (CSSMERR_TP_NOT_TRUSTED)\n`).join('') + `     ${p.length} identities found\n\n  Valid identities only\n     0 valid identities found\n`;
const api = (id, pem, certificateType, more = {}) => ({ type: 'certificates', id, attributes: { name: 'Apple Development: Prova', certificateType, serialNumber: x(pem).serialNumber, certificateContent: der(pem), ...more } });
const PEMS = [ALTRO, MAC, DIST].join('\n');

test('dal portachiavi: conta solo il certificato con la chiave privata su questo Mac', () => {
  assert.deepEqual([...localCerts(ident(MAC), PEMS).values()], [der(MAC)]);
  assert.equal(localCerts(ident(), PEMS).size, 0);
});

test('scelta: stesso numero di serie e tipo di sviluppo, mai per nome o data', () => {
  const local = localCerts(ident(MAC), PEMS);
  const remote = [api('altro', ALTRO, 'DEVELOPMENT', { expirationDate: '2099-01-01T00:00:00Z' }), api('mio', MAC, 'DEVELOPMENT'), api('ios', MAC, 'IOS_DEVELOPMENT')];
  assert.deepEqual(pickRevocable(remote, local).map(c => c.id), ['mio', 'ios']);
  const n = x(MAC).serialNumber;
  for (const serialNumber of [n.toLowerCase(), n.replace(/^0+/, ''), '00' + n]) assert.equal(pickRevocable([api('mio', MAC, 'DEVELOPMENT', { serialNumber })], local).length, 1, serialNumber);
  assert.equal(pickRevocable([api('finto', ALTRO, 'DEVELOPMENT', { serialNumber: n })], local).length, 0, 'stesso numero ma contenuto diverso');
  assert.equal(pickRevocable([api('vuoto', MAC, 'DEVELOPMENT', { serialNumber: undefined })], local).length, 0);
});

test('scelta: un certificato di distribuzione non si tocca, nemmeno con la chiave su questo Mac', () => {
  const local = localCerts(ident(MAC, DIST), PEMS); assert.equal(local.size, 2);
  for (const t of ['DISTRIBUTION', 'IOS_DISTRIBUTION', 'MAC_APP_DISTRIBUTION', 'DEVELOPER_ID_APPLICATION', 'MAC_APP_DEVELOPMENT', undefined])
    assert.equal(pickRevocable([api('d', DIST, t), api('m', MAC, t)], local).length, 0, String(t));
});

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ENV = { RUNNER_ENVIRONMENT: 'github-hosted', APPSTORE_KEY_ID: 'CHIAVE', APPSTORE_ISSUER_ID: 'EMITTENTE', APPSTORE_KEY_P8: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
const prova = async (env, identities, remote, status = 200) => {
  const calls = [], out = [];
  const http = async (url, o) => { calls.push(o.method + ' ' + url); return { ok: status < 300, status, json: async () => ({ data: remote }) }; };
  const p = run({ env, sec: c => (calls.push(c), c === 'find-identity' ? identities : PEMS), http, log: s => out.push(s) });
  return { n: await p.catch(e => e), calls, out: out.join('\n') };
};

test('esecuzione: revoca solo il proprio, senza scrivere numeri di serie o chiavi', async () => {
  const r = await prova(ENV, ident(MAC, DIST), [api('altro', ALTRO, 'DEVELOPMENT'), api('mio', MAC, 'DEVELOPMENT'), api('dist', DIST, 'DISTRIBUTION')]);
  assert.equal(r.n, 1);
  assert.deepEqual(r.calls.filter(c => c.startsWith('DELETE')), ['DELETE https://api.appstoreconnect.apple.com/v1/certificates/mio']);
  assert.doesNotMatch(r.out, new RegExp([x(MAC).serialNumber, 'PRIVATE', 'Prova', 'EMITTENTE'].join('|')));
});

test('esecuzione: fuori dai Mac di GitHub o senza certificati non chiama Apple', async () => {
  for (const e of ['self-hosted', '', undefined]) assert.deepEqual((await prova({ ...ENV, RUNNER_ENVIRONMENT: e }, ident(MAC), [api('mio', MAC, 'DEVELOPMENT')])).calls, []);
  assert.deepEqual((await prova(ENV, ident(), [api('mio', MAC, 'DEVELOPMENT')])).calls, ['find-identity', 'find-certificate']);
  const ko = await prova(ENV, ident(MAC), [], 403); assert.match(ko.n.message, /403/); assert.equal(ko.calls.some(c => c.startsWith('DELETE')), false);
});

test('gettone: firma ES256 valida e durata sotto i 20 minuti chiesti da Apple', () => {
  const [h, p, s] = token(ENV, 1e12).split('.'), j = t => JSON.parse(Buffer.from(t, 'base64url'));
  assert.deepEqual(j(h), { alg: 'ES256', kid: 'CHIAVE', typ: 'JWT' });
  assert.deepEqual(j(p), { iss: 'EMITTENTE', iat: 1e9, exp: 1e9 + 300, aud: 'appstoreconnect-v1' });
  assert.equal(verify('sha256', Buffer.from(h + '.' + p), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), true);
});

test('flusso TestFlight: il passo gira anche se la build fallisce, dopo la firma', () => {
  const y = fs.readFileSync(new URL('../../.github/workflows/testflight.yml', import.meta.url), 'utf8');
  const at = y.indexOf('- name: Revoca del certificato di sviluppo'), step = y.slice(at, y.indexOf('- name:', at + 5));
  assert.ok(at > y.indexOf('- name: Firma e invio a TestFlight'));
  assert.match(step, /if: \$\{\{ always\(\) && !inputs\.solo_prova && runner\.environment == 'github-hosted' \}\}/);
  assert.match(step, /node tools\/revoca-certificato-ci\.mjs/);
});
