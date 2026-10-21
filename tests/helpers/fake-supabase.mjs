// Servizio online FINTO (stessi indirizzi, stesse regole di Supabase + schema.sql) per provare la sincronizzazione senza toccare nulla di vero.
// Accesso (/auth/v1): otp, verify, token (rinnovo), logout. Archivio (/rest/v1): GET docs e rpc/put_docs, con la regola "vince u più alto".
// Si può simulare: assenza di rete, errori (500, 401, 429), scadenza e revoca delle sessioni, orologio.
export class FakeSupabase {
  constructor({ ttl = 3600 } = {}) {
    this.t = Date.parse('2026-10-20T10:00:00Z'); this.ttl = ttl;
    this.users = new Map(); this.codes = new Map(); this.access = new Map(); this.refresh = new Map(); this.docs = new Map();
    this.log = []; this.faults = []; this.offline = false; this.n = 0; this.otpLimit = false; this.pwLimit = false; this.pw = new Map();
  }
  advance(ms) { this.t += ms; }
  // account creato dal pannello (Authentication → Users → Add user); confirmed=false = «Auto Confirm User» non spuntato
  addUser(email, password, { confirmed = true } = {}) { const id = 'user-' + (this.users.size + 1); this.users.set(email, id); this.pw.set(email, { password, confirmed }); return id; }
  // errori programmati: { path: RegExp, status, body, times, net }
  fail(f) { this.faults.push(Object.assign({ times: 1 }, f)); }
  lastCode(email) { return this.codes.get(email); }
  userDocs(email) { const u = this.users.get(email); return this.docs.get(u) || new Map(); }
  calls(re) { return this.log.filter(l => re.test(l.path)); }
  revokeAll() { this.refresh.clear(); this.access.clear(); }
  expireAccess() { for (const s of this.access.values()) s.exp = 0; }

  async handle(method, path, { token, body } = {}) {
    if (this.offline) { const e = new Error('rete'); e.fakeNet = true; throw e; }
    this.log.push({ method, path, body });
    if (this.hook) await this.hook(method, path);   // permette a un test di fare qualcosa «mentre la richiesta è in corso»
    const fi = this.faults.findIndex(f => f.path.test(path));
    if (fi >= 0) { const f = this.faults[fi]; if (--f.times <= 0) this.faults.splice(fi, 1); if (f.net) { const e = new Error('rete'); e.fakeNet = true; throw e; } return { status: f.status, json: f.body === undefined ? { message: 'errore simulato' } : f.body }; }
    const url = new URL('https://x' + path), p = url.pathname;
    if (p === '/auth/v1/otp') return this.otp(body);
    if (p === '/auth/v1/verify') return this.verify(body);
    if (p === '/auth/v1/token') return url.searchParams.get('grant_type') === 'password' ? this.password(body) : this.refreshTok(body);
    if (p === '/auth/v1/logout') { this.access.delete(token); return { status: 204, json: null }; }
    const uid = this.auth(token); if (uid.status) return uid;
    if (p === '/rest/v1/docs' && method === 'GET') return this.list(uid.id, url.searchParams);
    if (p === '/rest/v1/rpc/put_docs' && method === 'POST') return this.put(uid.id, body && body.p_docs);
    return { status: 404, json: { message: 'non trovato' } };
  }
  auth(token) {
    const s = this.access.get(token);
    if (!s) return { status: 401, json: { code: 'PGRST301', message: 'JWT expired or invalid' } };
    if (s.exp <= this.t) return { status: 401, json: { code: 'PGRST301', message: 'JWT expired' } };
    return { id: s.uid };
  }
  otp(b) {
    if (this.otpLimit) return { status: 429, json: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' } };
    const email = b && b.email; if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { status: 400, json: { code: 400, error_code: 'validation_failed', msg: 'Unable to validate email address: invalid format' } };
    if (!this.users.has(email)) { if (b.create_user === false) return { status: 400, json: { code: 400, error_code: 'otp_disabled', msg: 'Signups not allowed for otp' } }; this.users.set(email, 'user-' + (this.users.size + 1)); }
    this.codes.set(email, String(100000 + ++this.n * 7919 % 900000)); this.codeAt = this.t;
    return { status: 200, json: {} };
  }
  session(uid, email) {
    const a = 'at_' + (++this.n), r = 'rt_' + (++this.n); this.access.set(a, { uid, exp: this.t + this.ttl * 1000 }); this.refresh.set(r, { uid, email });
    return { access_token: a, token_type: 'bearer', expires_in: this.ttl, expires_at: Math.floor(this.t / 1000) + this.ttl, refresh_token: r, user: { id: uid, email } };
  }
  verify(b) {
    const ok = b && b.type === 'email' && this.codes.get(b.email) && this.codes.get(b.email) === String(b.token) && this.t - this.codeAt < 3600000;
    if (!ok) return { status: 403, json: { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' } };
    this.codes.delete(b.email); return { status: 200, json: this.session(this.users.get(b.email), b.email) };
  }
  password(b) {
    if (this.pwLimit) return { status: 429, json: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' } };
    const a = b && this.pw.get(b.email);
    if (!a || a.password !== b.password) return { status: 400, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } };
    if (!a.confirmed) return { status: 400, json: { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' } };
    return { status: 200, json: this.session(this.users.get(b.email), b.email) };
  }
  refreshTok(b) {
    const r = this.refresh.get(b && b.refresh_token);
    if (!r) return { status: 400, json: { error: 'invalid_grant', error_description: 'Invalid Refresh Token: Refresh Token Not Found' } };
    this.refresh.delete(b.refresh_token); return { status: 200, json: this.session(r.uid, r.email) };
  }
  mine(uid) { if (!this.docs.has(uid)) this.docs.set(uid, new Map()); return this.docs.get(uid); }
  list(uid, q) {
    const sel = (q.get('select') || '*').split(','), m = this.mine(uid);
    let rows = [...m.entries()].map(([id, d]) => ({ id, ...d })).sort((a, b) => (a.id < b.id ? -1 : 1));
    const inn = q.get('id'); if (inn && inn.startsWith('in.(')) { const set = new Set(inn.slice(4, -1).split(',')); rows = rows.filter(r => set.has(r.id)); }
    const lim = +q.get('limit') || 1000, off = +q.get('offset') || 0; rows = rows.slice(off, off + Math.min(lim, 1000));
    return { status: 200, json: rows.map(r => Object.fromEntries(sel.filter(k => k === '*' || k in r).flatMap(k => (k === '*' ? Object.entries(r) : [[k, r[k]]])))) };
  }
  put(uid, docs) {
    if (!Array.isArray(docs) || docs.length > 200) return { status: 400, json: { code: '22023', message: 'richiesta non valida' } };
    const m = this.mine(uid), out = [];
    for (const d of docs) {
      if (!/^(roster|g_[A-Za-z0-9_-]{1,64})$/.test(d.id)) return { status: 400, json: { code: '23514', message: 'violates check constraint' } };
      if (d.u > this.t + 172800000) return { status: 400, json: { code: '22023', message: 'orologio del dispositivo troppo avanti' } };
      const cur = m.get(d.id);
      if (!cur || cur.u < d.u) { m.set(d.id, { data: d.deleted ? null : d.data, u: d.u, deleted: !!d.deleted }); out.push({ id: d.id, u: d.u, ok: true }); } else out.push({ id: d.id, u: cur.u, ok: false });
    }
    return { status: 200, json: out };
  }
}
