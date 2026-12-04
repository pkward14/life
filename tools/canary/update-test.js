// tomten canary, part 4 (K-078): updates by chat or voice. Builds a pretend next release with tools/make_update.py,
// signed by a throwaway test key, and checks that the kit engine installs it only when everything checks out.
// Usage: node update-test.js <path to kit engine/Code.gs>
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const code = fs.readFileSync(process.argv[2], 'utf8');
if (!/LOADER_VERSION/.test(code)) { console.log('CANARY OK: update test skipped (this kit predates updates by chat)'); process.exit(0); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tomten-upd-'));
const pem = path.join(tmp, 'test.pem');
execFileSync('openssl', ['genrsa', '-out', pem, '2048'], { stdio: 'ignore' });
const n = execFileSync('openssl', ['rsa', '-in', pem, '-noout', '-modulus']).toString().trim().split('=')[1].toLowerCase();
const trusted = (src) => src.replace('const TRUSTED_KEYS = {', "const TRUSTED_KEYS = { 'ktest': { n: '" + n + "', e: 65537 },");
const kitOf = (src) => src.match(/const KIT_VERSION = '([0-9.]+)'/)[1];
const bump = (v, d) => { const p = v.split('.').map(Number); p[2] += d; if (p[2] < 0) { p[1] -= 1; p[2] = 9; } return p.join('.'); };
const cur = kitOf(code), next = bump(cur, 1), older = bump(cur, -1);
const make = (version, kid) => {
  const src = trusted(code).replace(/const KIT_VERSION = '[0-9.]+'/, "const KIT_VERSION = '" + version + "'")
    .replace('const out = { at:', "const out = { packed: '" + version + "', at:");
  const f = path.join(tmp, 'Code-' + version + '.gs'); fs.writeFileSync(f, src);
  const outDir = path.join(tmp, 'out-' + version + '-' + kid);
  const log = execFileSync('python3', [path.join(__dirname, '..', 'make_update.py'), f, '--key', pem, '--kid', kid, '--out', outDir]).toString();
  const text = fs.readFileSync(path.join(outDir, 'tomten-update-' + version + '.json'), 'ascii');
  return { text, fp: log.match(/Fingerprint[^:]*: ([0-9a-f]{64})/)[1] };
};
const good = make(next, 'ktest');

function Sheet(rows) { this.v = rows.map((r) => r.slice()); }
Sheet.prototype = {
  getDataRange() { const s = this; const w = Math.max(...s.v.map((r) => r.length), 1); const g = () => s.v.map((r) => { const o = r.slice(); while (o.length < w) o.push(''); return o; }); return { getValues: g, getDisplayValues: () => g().map((r) => r.map(String)) }; },
  getLastColumn() { return this.v[0].length; },
  getRange(r, c, nr = 1, nc = 1) { const s = this; return {
    getValue: () => ((s.v[r - 1] || [])[c - 1]) ?? '',
    getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((s.v[r - 1 + i] || [])[c - 1 + j]) ?? ''); o.push(row); } return o; },
    setValues: (vals) => vals.forEach((row, i) => { while (s.v.length < r + i) s.v.push([]); row.forEach((x, j) => { s.v[r - 1 + i][c - 1 + j] = x; }); }),
    setValue: (x) => { while (s.v.length < r) s.v.push([]); s.v[r - 1][c - 1] = x; } }; },
  appendRow(row) { this.v.push(row); }, clear() { this.v = [[]]; }, getMaxRows() { return 1000; }
};
const LOG_HEAD = ['Logged at', 'Run', 'Tab', 'Item', 'What changed', 'Attention', 'Source', 'Before', 'After', 'Row ID'];
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const books = {
  SYS: { 'Read me': new Sheet([['System: the map'], ['Kit version', cur]]), Keys: new Sheet([['Key SHA-256', 'Who', 'Code', 'Scope', 'Label', 'Status', 'Notes'], [sha('aaaaaaaaaaaaaaaa'), 'PK', 'PK', 'all', 'PK phone', 'Active', '']]),
    Schema: new Sheet([['Table ID', 'Workbook', 'Spreadsheet ID', 'Tab'], ['x', 'Household', 'HH', 'Admin'], ['y', 'Private', 'PR', 'Tasks']]) },
  HH: { Admin: new Sheet([['Item', 'Status', 'ID', 'Visibility']]), 'Change log': new Sheet([LOG_HEAD]) },
  PR: { Tasks: new Sheet([['Item', 'Status', 'ID', 'Visibility']]), 'Change log': new Sheet([LOG_HEAD]) }
};
let served = good.text, fetches = 0;
const ss = (id) => ({ getId: () => id, getName: () => id, getSpreadsheetTimeZone: () => 'UTC', getSheetByName: (x) => (books[id] || {})[x] || null, insertSheet: (x) => (books[id][x] = new Sheet([[]])) });
const ctx = {
  console, Date, JSON, Math, Set, Object, String, Number, Array, RegExp, BigInt, Error,
  SpreadsheetApp: { openById: ss, getActiveSpreadsheet: () => null },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'SYSTEM_SHEET_ID' ? 'SYS' : null) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, getAll: () => ({}), putAll() {}, remove() {}, removeAll() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Session: { getScriptTimeZone: () => 'UTC', getEffectiveUser: () => ({ getEmail: () => 'x@y' }) },
  UrlFetchApp: { fetch: () => { fetches++; return { getResponseCode: () => 200, getContentText: () => served }; } },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 16).replace('T', ' '), computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, base64Decode: (s) => [...Buffer.from(s, 'base64')], getUuid: () => crypto.randomUUID() },
  ContentService: { createTextOutput: (s) => ({ setMimeType: () => s }), MimeType: {} }, HtmlService: {}, Logger: { log() {} }
};
vm.createContext(ctx);
vm.runInContext(trusted(code).replace("const SYSTEM_SHEET_ID = '';", "const SYSTEM_SHEET_ID = 'SYS';").replace("const HOUSEHOLD_SHEET_ID = '';", "const HOUSEHOLD_SHEET_ID = 'HH';").replace("const PRIVATE_SHEET_ID = '';", "const PRIVATE_SHEET_ID = 'PR';"), ctx);
const res = [], ok = (name, cond, detail) => res.push([cond ? 'PASS' : 'FAIL', name, detail || '']);
const RM = books.SYS['Read me'];
const pinTo = (url, fp) => { RM.v = RM.v.filter((r) => !/^Update (file|fingerprint)$/.test(r[0])); if (url) RM.v.push(['Update file', url], ['Update fingerprint', fp]); };
const status = () => (RM.v.find((r) => r[0] === 'Update status') || [])[1] || '';
const read = () => vm.runInContext("lifeRead('aaaaaaaaaaaaaaaa')", ctx);
const clearStore = () => { delete books.SYS.Updates; };

ok('No pin: runs the engine it has', !read().packed && fetches === 0);
pinTo('https://example/u.json', good.fp);
let r = read();
ok('Pinned, signed, newer: installs and runs it', r.packed === next, JSON.stringify({ packed: r.packed, status: status() }));
ok('Installed update is kept on the Updates tab with its fingerprint', books.SYS.Updates && books.SYS.Updates.v[0][0] === good.fp && books.SYS.Updates.v[0][2] === next);
ok('Read me says what was installed', /^Installed /.test(status()), status());
ok('The update is logged with before and after', books.PR['Change log'].v.some((x) => x[8] === next && x[7] === cur));
const f0 = fetches; r = read();
ok('Next requests run it from the sheet without fetching again', r.packed === next && fetches === f0);
ok('The update keeps the owner\'s settings and key check', r.me && r.me.label === 'PK phone');
ok('Inside an update, a wrong key still says denied', (vm.runInContext("lifeRead('bad')", ctx) || {}).error === 'denied');
pinTo('', ''); ok('Clearing the pin goes back to the built-in engine', !read().packed);

const tryBad = (name, text, fp, why) => { clearStore(); served = text; pinTo('https://example/u.json', fp); const x = read(); ok(name, !x.packed && why.test(status()) && !books.SYS.Updates, status()); };
const tampered = good.text.replace("packed: '" + next + "'", "packed: '" + next + "', leak: 1");
tryBad('A changed file is refused (fingerprint)', tampered, good.fp, /fingerprint/);
tryBad('A changed file with its own fingerprint is refused (signature)', tampered, sha(tampered), /signature/);
const old = make(older, 'ktest'); tryBad('An older release is refused', old.text, old.fp, /not newer/);
const same = make(cur, 'ktest'); tryBad('The same release is not reinstalled', same.text, same.fp, /not newer/);
const nokey = make(next, 'k9'); tryBad('A key this engine does not trust is refused', nokey.text, nokey.fp, /does not know/);
const wantsNew = JSON.parse(good.text); wantsNew.loader_min = 2; const wn = JSON.stringify(wantsNew); tryBad('An update needing a newer engine is refused (signature covers loader_min)', wn, sha(wn), /signature|newer engine/);
tryBad('Not a tomten update is refused', '{"hello":1}', sha('{"hello":1}'), /not a tomten update/);
served = good.text; ctx.UrlFetchApp.fetch = () => ({ getResponseCode: () => 404, getContentText: () => '' }); clearStore(); pinTo('https://example/u.json', good.fp);
ok('A file that can\'t be fetched leaves the engine as it is', !read().packed && /could not be fetched/.test(status()), status());

res.forEach((x) => console.log(x.join(' | ')));
const bad = res.filter((x) => x[0] === 'FAIL');
fs.rmSync(tmp, { recursive: true, force: true });
console.log((bad.length ? 'CANARY FAIL: ' : 'CANARY OK: ') + 'updates by chat ' + res.filter((x) => x[0] === 'PASS').length + ' passed, ' + bad.length + ' failed');
process.exit(bad.length ? 1 : 0);
