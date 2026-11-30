'use strict';
// Separate security operations dashboard, durable hashed-network bans, and automatic spam enforcement.
const net = require('net');
module.exports = function securityPersonnel(z) {
  const { data, route, fail, clean, save, send, systemMessage, publicUser, broadcastUser, isFounder, isManager, crypto, rawAddress, networkOfAddr, ipBanKeyForAddress, modAction, limit, needReauth } = z;
  data.securityPersonnel ||= [];
  data.securityEvents ||= [];
  data.ipBans ||= [];
  // Optional bootstrap list is useful for first deployment; appointments are stored by user ID afterwards.
  const bootstrapNames = String(process.env.ZUNO_SECURITY_PERSONNEL || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  let bootstrapChanged = false;
  for (const name of bootstrapNames) { const u = Object.values(data.users).find(x => x && x.username === name && !x.system && !x.bot); if (u && !data.securityPersonnel.includes(u.id)) { data.securityPersonnel.push(u.id); bootstrapChanged = true; } }
  if (bootstrapChanged) save();
  const securityPassword = String(process.env.ZUNO_SECURITY_DASHBOARD_PASSWORD || process.env.ZUNO_STAFF_DASHBOARD_PASSWORD || '');
  const authMs = 8 * 60 * 60 * 1000;
  const isSecurity = me => !!me && (isFounder(me.id) || isManager(me) || data.securityPersonnel.includes(me.id) || bootstrapNames.includes(String(me.username || '').toLowerCase()));
  const validAuth = token => { const s = token && data.sessions[token]; return !!(s && typeof s === 'object' && s.securityAuthUntil > Date.now()); };
  const requireSecurity = (me, token) => {
    if (!isSecurity(me)) fail(403, 'Security Personnel access is required.');
    if (!validAuth(token)) fail(403, 'Unlock the Security Personnel dashboard first.');
  };
  const log = (by, action, target, detail = '') => {
    data.securityEvents.push({ id: Date.now().toString(36) + crypto.randomBytes(4).toString('hex'), at: Date.now(), by: by?.id || 'system', action, target: target || null, detail: clean(detail, 240) });
    data.securityEvents = data.securityEvents.slice(-1500);
    save();
  };

  route('GET', '/api/security/auth', async ({ me, token }) => {
    if (!isSecurity(me)) fail(403, 'Security Personnel access is required.');
    return { authenticated: validAuth(token), expiresAt: validAuth(token) ? data.sessions[token].securityAuthUntil : null };
  });
  route('POST', '/api/security/auth', async ({ req, me, token, body }) => {
    if (!isSecurity(me)) fail(403, 'Security Personnel access is required.');
    if (!securityPassword) fail(503, 'Set ZUNO_SECURITY_DASHBOARD_PASSWORD on Render first.');
    limit('security-auth:' + z.visitorTag(req), 5, 15 * 60e3, 'Too many security sign-in attempts. Try again in 15 minutes.');
    const a = Buffer.from(String(body.password || '')), b = Buffer.from(securityPassword);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) fail(403, 'Incorrect Security Personnel password.');
    const s = data.sessions[token]; if (!s || typeof s !== 'object') fail(401, 'Your session expired.');
    s.securityAuthUntil = Date.now() + authMs; save(); log(me, 'security-dashboard-unlocked', me.id, 'Security dashboard unlocked');
    return { authenticated: true, expiresAt: s.securityAuthUntil };
  });
  route('GET', '/api/security/dashboard', async ({ me, token }) => {
    requireSecurity(me, token);
    const now = Date.now();
    return { stats: { activeIpBans: data.ipBans.filter(x => !x.expiresAt || x.expiresAt > now).length, activeAccountBans: Object.values(data.users).filter(u => u?.banned && !u.banned.restored).length, autoEnforcements24h: data.securityEvents.filter(x => x.action === 'automatic-spam-enforcement' && x.at > now - 864e5).length, events: data.securityEvents.length }, events: data.securityEvents.slice(-40).reverse().map(x => ({ ...x })), personnel: data.securityPersonnel.map(id => publicUser(data.users[id])).filter(Boolean) };
  });
  route('GET', '/api/security/users', async ({ me, token, query }) => {
    requireSecurity(me, token);
    const q = clean(query.get('q'), 64).toLowerCase().replace(/^@/, '');
    if (q.length < 2) return { users: [] };
    return { users: Object.values(data.users).filter(u => u && !u.system && !u.bot && !u.webhook && ((u.username || '').toLowerCase().includes(q) || String(u.displayName || '').toLowerCase().includes(q) || u.id === q)).slice(0, 25).map(u => ({ id: u.id, username: u.username, displayName: u.displayName, banned: !!(u.banned && !u.banned.restored), suspendedUntil: u.suspendedUntil || 0 })) };
  });
  route('POST', '/api/security/users/:id/ban', async ({ me, token, params, body }) => {
    requireSecurity(me, token);
    const target = data.users[params.id]; if (!target || target.system || target.bot) fail(404, 'Account not found.');
    if (isFounder(target.id) && !isFounder(me.id)) fail(403, 'Only the founder can enforce against the founder account.');
    const reason = clean(body.reason, 300); if (reason.length < 3) fail(400, 'Enter a clear enforcement reason.');
    needReauth(token);
    modAction(me, target, body.action === 'unban' ? 'unban' : 'ban', { note: reason });
    log(me, body.action === 'unban' ? 'account-unban' : 'account-ban', target.id, reason);
    return { ok: true };
  });
  route('GET', '/api/security/ip-bans', async ({ me, token }) => {
    requireSecurity(me, token);
    return { bans: data.ipBans.map(({ key, ...x }) => x).sort((a,b) => b.createdAt-a.createdAt) };
  });
  route('POST', '/api/security/ip-bans', async ({ me, token, body }) => {
    requireSecurity(me, token);
    if (typeof ipBanKeyForAddress !== 'function' || !process.env.ZUNO_IP_BAN_SECRET || process.env.ZUNO_IP_BAN_SECRET.length < 32) fail(503, 'IP bans are disabled until ZUNO_IP_BAN_SECRET (32+ random characters) is configured on Render.');
    const address = String(body.address || '').trim().replace(/^\[|\]$/g, '');
    if (net.isIP(address) === 0) fail(400, 'Enter a valid IPv4 or IPv6 address.');
    const key = ipBanKeyForAddress(address); if (!key) fail(400, 'That address could not be normalized.');
    const reason = clean(body.reason, 240); if (reason.length < 3) fail(400, 'Enter a reason for the network ban.');
    if (data.ipBans.some(x => x.key === key && (!x.expiresAt || x.expiresAt > Date.now()))) fail(409, 'That network is already banned.');
    const days = Math.max(0, Math.min(3650, Number(body.days) || 0));
    const item = { id: Date.now().toString(36) + crypto.randomBytes(4).toString('hex'), key, scope: address.includes(':') ? 'IPv6 /48' : 'IPv4 /24', reason, createdAt: Date.now(), createdBy: me.id, expiresAt: days ? Date.now() + days * 864e5 : null };
    data.ipBans.push(item); data.ipBans = data.ipBans.slice(-1000); log(me, 'ip-network-ban', item.id, `${item.scope}: ${reason}`);
    return { ban: (({ key, ...x }) => x)(item) };
  });
  route('DELETE', '/api/security/ip-bans/:id', async ({ me, token, params }) => {
    requireSecurity(me, token);
    const i = data.ipBans.findIndex(x => x.id === params.id); if (i < 0) fail(404, 'IP ban not found.');
    data.ipBans.splice(i, 1); log(me, 'ip-network-unban', params.id, 'Network ban removed'); return { ok: true };
  });
  route('POST', '/api/security/personnel/:id', async ({ me, token, params, body }) => {
    requireSecurity(me, token);
    if (!isFounder(me.id)) fail(403, 'Only the founder can appoint or remove Security Personnel.');
    const u = data.users[params.id]; if (!u || u.system || u.bot) fail(404, 'User not found.');
    if (body.on === false) data.securityPersonnel = data.securityPersonnel.filter(id => id !== u.id);
    else if (!data.securityPersonnel.includes(u.id)) data.securityPersonnel.push(u.id);
    log(me, body.on === false ? 'security-personnel-removed' : 'security-personnel-appointed', u.id, 'Security Personnel role changed');
    return { personnel: data.securityPersonnel.map(id => publicUser(data.users[id])).filter(Boolean) };
  });

  // Global, per-account sliding window. A burst of messages or images is rate-limited and escalates
  // to a temporary account ban; thresholds intentionally avoid banning on one accidental double-send.
  const windows = new Map();
  const WINDOW_MS = 20_000;
  const notePost = ({ me, content, extra }) => {
    if (!me || me.system || me.bot || me.webhook) return;
    const now = Date.now(), rec = windows.get(me.id) || { times: [], images: [], hashes: [] };
    rec.times = rec.times.filter(t => now - t < 10_000); rec.images = rec.images.filter(t => now - t < 60_000); rec.hashes = rec.hashes.filter(x => now - x.at < WINDOW_MS);
    rec.times.push(now);
    const imageCount = (extra?.attachments || []).filter(a => a.kind === 'image').length;
    for (let i=0; i<imageCount; i++) rec.images.push(now);
    const normalized = String(content || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 500);
    if (normalized.length >= 8) rec.hashes.push({ at: now, hash: crypto.createHash('sha256').update(normalized).digest('hex') });
    const repeated = normalized.length >= 8 && rec.hashes.filter(x => x.hash === crypto.createHash('sha256').update(normalized).digest('hex')).length >= 5;
    windows.set(me.id, rec);
    if (rec.times.length < 12 && rec.images.length < 7 && !repeated) return;
    const strikes = (me.autoEnforcement?.strikes || 0) + 1;
    const durations = [60 * 60e3, 24 * 60 * 60e3, 7 * 864e5];
    const duration = durations[Math.min(strikes - 1, durations.length - 1)];
    me.autoEnforcement = { strikes, lastAt: now, until: now + duration, reason: rec.images.length >= 7 ? 'excessive image spam' : repeated ? 'repeated message spam' : 'excessive message rate' };
    me.suspendedUntil = Math.max(me.suspendedUntil || 0, now + duration);
    rec.times = []; rec.images = []; rec.hashes = []; windows.set(me.id, rec);
    const reason = me.autoEnforcement.reason;
    data.securityEvents.push({ id: now.toString(36) + crypto.randomBytes(4).toString('hex'), at: now, by: 'system', action: 'automatic-spam-enforcement', target: me.id, detail: `${reason}; strike ${strikes}; ${Math.ceil(duration / 60000)} minute(s)` });
    data.securityEvents = data.securityEvents.slice(-1500);
    try { systemMessage(me.id, `⛔ **Zuno automatically restricted your account for ${Math.ceil(duration / 60000)} minutes.** Our anti-spam system detected ${reason}. Further incidents can result in longer restrictions. If this was a mistake, contact Zuno Support.`); } catch {}
    try { broadcastUser(me); } catch {}
    save();
    fail(429, `Zuno's anti-spam system temporarily restricted your account for ${Math.ceil(duration / 60000)} minutes.`);
  };
  // ZUNO_AUTOSPAM=0 turns this off (the smoke tests post quickly on purpose).
  if (process.env.ZUNO_AUTOSPAM !== '0') z.hooks.beforePost.push(notePost);
  setInterval(() => { const now = Date.now(); for (const [id, r] of windows) if (![...r.times, ...r.images, ...r.hashes.map(x=>x.at)].some(t => now - t < 60_000)) windows.delete(id); }, 60_000).unref();
};
