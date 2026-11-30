// Regression checks for 0.64: the Cloudflare edge secret and the founder being pinned to an ID.
// Run: node test/edge.js
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const PORT = 3600 + Math.floor(Math.random() * 300), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'zuno-edge-'));
const SECRET = 'edge-test-secret-0123456789abcdef';
const server = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'index.js')], { env: { ...process.env, PORT: String(PORT), ZUNO_DATA_DIR: DIR, RENDER: '1', ZUNO_REQUIRE_TURNSTILE: '0', ZUNO_EDGE_SECRET: SECRET, ZUNO_STAFF_SETUP: '1', ZUNO_SIGNUP_NET_MAX: '100000', ZUNO_SHIELD_MAX: '100000', ZUNO_TEST_ALLOW_BEARER: '1', STRIPE_SECRET_KEY: '', RESEND_API_KEY: '', TURNSTILE_SECRET_KEY: '', ANTHROPIC_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = ''; server.stdout.on('data', d => (out += d)); server.stderr.on('data', d => (out += d));
const req = (p, { method = 'GET', headers = {}, body } = {}) => new Promise(res => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { Host: 'heyzuno.uk', 'X-Forwarded-For': '203.0.113.' + Math.floor(Math.random() * 200), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers } }, x => { let d = ''; x.on('data', c => (d += c)); x.on('end', () => res({ status: x.statusCode, body: d })); });
  r.on('error', () => res({ status: 0, body: '' }));
  if (body) r.write(JSON.stringify(body));
  r.end();
});
let failed = 0;
const check = (name, ok) => { console.log(`  ${ok ? '✓' : '✗'} ${name}`); if (!ok) failed++; };
(async () => {
  for (let i = 0; i < 80 && !out.includes('Zuno is running'); i++) await new Promise(r => setTimeout(r, 250));
  const E = { 'x-zuno-edge': SECRET };
  check('a request without the edge header is dropped', (await req('/api/version')).status === 0);
  check('a request with a wrong edge header is dropped', (await req('/api/version', { headers: { 'x-zuno-edge': 'x'.repeat(SECRET.length) } })).status === 0);
  check('a request with the edge header is answered', (await req('/api/version', { headers: E })).status === 200);
  check("Render's health check still works", (await req('/healthz')).status === 200);
  const syl = JSON.parse((await req('/api/register', { method: 'POST', headers: E, body: { email: 'syl.edge@gmail.com', username: 'syl', password: 'secret123' } })).body);
  const bob = JSON.parse((await req('/api/register', { method: 'POST', headers: E, body: { email: 'bob.edge@gmail.com', username: 'bobedge', password: 'secret123' } })).body);
  if (!syl.token || !bob.token) console.log('register:', JSON.stringify(syl), JSON.stringify(bob));
  const me = t => req('/api/me', { headers: { ...E, Authorization: 'Bearer ' + t } }).then(r => JSON.parse(r.body).me || {});
  check('the founder account is the founder', (await me(syl.token)).isFounder === true);
  check('another account is not', (await me(bob.token)).isFounder === false);
  server.kill('SIGTERM'); await new Promise(r => setTimeout(r, 800));
  // The founder is pinned by ID: even with the account gone from the name, nobody else becomes founder.
  const db = new (require('node:sqlite').DatabaseSync)(path.join(DIR, 'zuno.sqlite'));
  const pinned = db.prepare("SELECT body FROM docs WHERE kind = '_value' AND id = 'founderId'").get();
  check('the founder ID is saved', !!pinned && JSON.parse(pinned.body).length > 4);
  db.close();
  console.log(failed ? `\n${failed} edge check(s) failed.` : '\nAll edge checks passed.');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); server.kill(); process.exit(1); });
