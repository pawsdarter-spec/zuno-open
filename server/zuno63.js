'use strict';
// Zuno 0.63 (server): after the 30 Nov attack.
// - New accounts wait 5 minutes before they can chat.
// - Heavy limits on mass moderation (bans, kicks, timeouts, deleting channels/roles/emoji, role
//   changes, staff account actions, Community takedowns, appeals). Everyone except the founder.
//   Going over a limit is refused; keep pushing and that person's moderation powers are frozen for
//   24 hours, their Employee Dashboard is locked, and the founder is told at once.
// - Fake maintenance notices: founder only. Giving the Staff / Zuno Manager badge: founder only.
// - At start-up, the staff list (usernames, and why each is staff) goes to the log.
module.exports = function (z) {
  const { data, save, route, fail, hooks, isFounder } = z;
  const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const log = (...a) => console.log('Guard:', ...a);

  // ---------------- new accounts wait before chatting ----------------
  const WAIT_MIN = process.env.ZUNO_NEW_CHAT_WAIT !== undefined ? Number(process.env.ZUNO_NEW_CHAT_WAIT) || 0 : 5;
  hooks.beforePost.push(({ me, conv }) => {
    if (!WAIT_MIN || !me || me.bot || me.system || z.isStaff(me)) return;
    if (conv?.kind === 'dm' && conv.other?.system) return; // they can still ask Zuno for help
    const left = (me.createdAt || 0) + WAIT_MIN * MIN - Date.now();
    if (left > 0) fail(403, `New accounts can start chatting ${WAIT_MIN} minutes after signing up. Try again in ${Math.ceil(left / MIN)} minute${left > MIN ? 's' : ''}.`);
  });

  // ---------------- mass-moderation limits ----------------
  // [method, path, bucket]. Buckets: [per 10 minutes, per day] for non-owners / server owners.
  const BUCKETS = {
    remove: { mod: [3, 15], owner: [10, 60], label: 'bans and kicks' },
    timeout: { mod: [5, 25], owner: [15, 80], label: 'timeouts' },
    roles: { mod: [10, 60], owner: [40, 300], label: 'role changes' },
    destroy: { mod: [2, 6], owner: [6, 30], label: 'deleting channels, categories and roles' },
    clutter: { mod: [5, 20], owner: [15, 80], label: 'deleting emoji, stickers, sounds and invites' },
    purge: { mod: [2, 8], owner: [5, 30], label: 'clearing messages' },
    msgdel: { mod: [20, 150], owner: [40, 400], label: 'deleting messages' },
    staff: { mod: [3, 10], label: 'staff account actions (bans, timeouts, warnings, unbans)' },
    staffEdit: { mod: [8, 40], label: 'staff profile and restriction changes' },
    creations: { mod: [5, 15], label: 'taking down Community creations' },
    appeals: { mod: [5, 20], label: 'deciding appeals' },
    serverLift: { mod: [3, 10], label: 'lifting server bans' },
  };
  const RULES = [
    ['POST', /^\/api\/servers\/([^/]+)\/bans$/, 'remove'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/members\/[^/]+$/, 'remove'],
    ['POST', /^\/api\/servers\/([^/]+)\/members\/[^/]+\/timeout$/, 'timeout'],
    ['PUT', /^\/api\/servers\/([^/]+)\/members\/[^/]+\/roles(\/[^/]+)?$/, 'roles'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/members\/[^/]+\/roles\/[^/]+$/, 'roles'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/roles\/[^/]+$/, 'destroy'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/categories\/[^/]+$/, 'destroy'],
    ['DELETE', /^\/api\/channels\/([^/]+)$/, 'destroy', 'channel'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/(emojis|stickers|sounds)\/[^/]+$/, 'clutter'],
    ['DELETE', /^\/api\/servers\/([^/]+)\/invites\/[^/]+$/, 'clutter'],
    ['DELETE', /^\/api\/channels\/([^/]+)\/messages\/[^/]+$/, 'msgdel', 'channel'],
    ['POST', /^\/api\/mod\/users\/[^/]+$/, 'staff'],
    ['POST', /^\/api\/security\/users\/[^/]+\/ban$/, 'staff'],
    ['POST', /^\/api\/mod\/reports\/[^/]+$/, 'staff'],
    ['POST', /^\/api\/employee\/users\/[^/]+\/(profile|restrictions)$/, 'staffEdit'],
    ['POST', /^\/api\/mod\/users\/[^/]+\/(profile|2fa-off|reset-link)$/, 'staffEdit'],
    ['DELETE', /^\/api\/creations\/[^/]+$/, 'creations'],
    ['PATCH', /^\/api\/creations\/[^/]+\/review$/, 'creations'],
    ['POST', /^\/api\/mod\/appeals\/[^/]+$/, 'appeals'],
    ['DELETE', /^\/api\/mod\/appeals\/[^/]+$/, 'appeals'],
    ['POST', /^\/api\/mod\/users\/[^/]+\/servers\/[^/]+\/lift$/, 'serverLift'],
  ];
  const FOUNDER_ONLY = [
    ['POST', /^\/api\/staff\/maintenance$/, 'scheduling maintenance notices'],
    ['DELETE', /^\/api\/mod\/log$/, 'clearing the moderation log'],
    ['POST', /^\/api\/security\/personnel\/[^/]+$/, 'appointing Security Personnel'],
  ];
  const hits = new Map(); // actor|bucket|scope -> [times] (memory only)
  const refusals = new Map(); // actor -> [times]
  const serverOfChannel = id => Object.values(data.servers).find(s => s.channels.some(c => c.id === id));
  const frozen = u => (u?.modFreezeUntil || 0) > Date.now();

  function freeze(u, why) {
    u.modFreezeUntil = Date.now() + DAY;
    for (const s of Object.values(data.sessions)) if (s && typeof s === 'object' && s.uid === u.id) { delete s.employeeAuthUntil; delete s.securityAuthUntil; }
    save();
    log(`froze @${u.username}'s moderation powers for 24 hours (${why}).`);
    const f = Object.values(data.users).find(u => isFounder(u.id));
    if (f && f.id !== u.id) {
      z.systemMessage(f.id, `🚨 **Moderation freeze:** @${u.username} hit Zuno's mass-moderation limit (${why}). Their moderation and staff tools are frozen for 24 hours and their Employee Dashboard is locked.\n\nIt lifts by itself after 24 hours.`);
      z.send(f.id, 'staff-activity', { by: z.publicUser(u), text: `was frozen by the mass-moderation limit (${why})` });
    }
  }
  function refuse(u, msg, why) {
    const now = Date.now();
    const list = (refusals.get(u.id) || []).filter(t => now - t < 10 * MIN);
    list.push(now); refusals.set(u.id, list);
    if (list.length >= 3 && !frozen(u)) freeze(u, why);
    fail(429, msg);
  }
  // Counts one action and refuses it when over the limit. `scope` is the server (or 'global').
  function guard(me, bucket, sv) {
    if (!me || me.bot || me.system || isFounder(me.id)) return;
    const b = BUCKETS[bucket];
    if (frozen(me)) fail(403, 'Your moderation tools are frozen for now after too many actions in a short time. The founder has been told.');
    const owner = sv && sv.ownerId === me.id && !sv.official;
    const [per10, perDay] = (owner && b.owner) || b.mod;
    const key = `${me.id}|${bucket}|${sv?.id || 'global'}`, now = Date.now();
    const list = (hits.get(key) || []).filter(t => now - t < DAY);
    const recent = list.filter(t => now - t < 10 * MIN).length;
    if (recent >= per10) refuse(me, `Slow down: you can do at most ${per10} ${b.label} every 10 minutes${sv ? ' in this server' : ''}.`, `${b.label}${sv ? ` in ${sv.name}` : ''}`);
    if (list.length >= perDay) { if (!frozen(me)) freeze(me, `daily limit of ${perDay} ${b.label}${sv ? ` in ${sv.name}` : ''}`); fail(429, `That's the most ${b.label} anyone can do in a day${sv ? ' in this server' : ''}.`); }
    list.push(now); hits.set(key, list);
  }
  z.modGuard = guard;
  hooks.modGuard = (req, pathname, me) => {
    if (!me || req.method === 'GET') return;
    for (const [m, re, what] of FOUNDER_ONLY) if (req.method === m && re.test(pathname) && !isFounder(me.id)) fail(403, `Only the founder can do that (${what}).`);
    if (isFounder(me.id)) return;
    if (/^\/api\/(employee|security)\/auth$/.test(pathname) && req.method === 'POST') {
      if (frozen(me)) fail(403, 'Your staff tools are frozen for now. The founder has been told.');
      z.tellFounder?.(me, 'is unlocking a staff dashboard');
      return;
    }
    for (const [m, re, bucket, kind] of RULES) {
      if (req.method !== m) continue;
      const hit = re.exec(pathname);
      if (!hit) continue;
      const sv = kind === 'channel' ? serverOfChannel(hit[1]) : hit[1] && /servers/.test(re.source) ? data.servers[hit[1]] : null;
      // Deleting your own message, or a channel/role in a server you own with nobody else, is not mass moderation.
      if (bucket === 'msgdel') { const st = data.channelMessages[hit[1]]; const id = pathname.split('/').pop(); if (st?.messages?.find(x => x.id === id)?.authorId === me.id) return; }
      guard(me, bucket, sv);
      return;
    }
  };

  // The founder can lift a freeze early.
  route('POST', '/api/mod/users/:id/unfreeze', async ({ me, params }) => {
    if (!isFounder(me.id)) fail(403, 'Only the founder can lift a moderation freeze.');
    const u = data.users[params.id];
    if (!u) fail(404, 'User not found.');
    u.modFreezeUntil = 0; refusals.delete(u.id);
    for (const k of [...hits.keys()]) if (k.startsWith(u.id + '|')) hits.delete(k);
    save();
    return { ok: true };
  });

  // ---------------- start-up staff report, and taking staff off "og" ----------------
  try {
    const why = u => [z.STAFF_NAMES.has(u.username) && 'setting', (u.badgeGrants || []).includes('staff') && !(u.badgeRemovals || []).includes('staff') && 'staff badge', (u.badgeGrants || []).includes('zuno_manager') && !(u.badgeRemovals || []).includes('zuno_manager') && 'Zuno Manager badge'].filter(Boolean).join(' + ');
    const staff = Object.values(data.users).filter(u => !u.system && !u.bot && !u.deleted && z.isStaff(u));
    log(`staff accounts: ${staff.map(u => `@${u.username} (${why(u)})`).join(', ') || 'none'}`);
    if (process.env.ZUNO_STAFF_SETUP === '1') log('WARNING: ZUNO_STAFF_SETUP=1 is set, so anyone can sign up with a staff username. Remove it on Render.');
    if (!data.ogStaffOff1130) {
      const og = Object.values(data.users).find(u => u.username === 'og' && !u.deleted);
      if (og) {
        const grants = (og.badgeGrants || []).filter(b => b === 'staff' || b === 'zuno_manager');
        for (const e of [...(data.staffLog || []), ...(data.modLog || [])]) if (/@og\b/.test(String(e.text || e.note || '')) || e.target === og.id) log(`og history: ${new Date(e.at).toISOString().slice(0, 16)} @${data.users[e.by]?.username || e.by} ${String(e.text || e.action || '').slice(0, 80)}`);
        og.badgeGrants = (og.badgeGrants || []).filter(b => b !== 'staff' && b !== 'zuno_manager');
        og.badgeRemovals = [...new Set([...(og.badgeRemovals || []), 'staff', 'zuno_manager'])];
        for (const s of Object.values(data.sessions)) if (s && typeof s === 'object' && s.uid === og.id) { delete s.employeeAuthUntil; delete s.securityAuthUntil; }
        log(`@og: removed ${grants.join(', ') || 'no staff badges'}${z.STAFF_NAMES.has('og') ? ' — but "og" is also listed in ZUNO_STAFF on Render, remove it there' : ''}.`);
        z.broadcastUser?.(og);
      }
      data.ogStaffOff1130 = true;
      save();
    }
  } catch (err) { log('staff report failed:', err.message); }
};

// ---------------- 0.63.1: undo what non-staff did in Zuno Official after the first clean-up ----------------
// Some members could manage roles/channels/AutoMod there (fixed in basePerms: Official management is
// staff-only now). This puts back roles, channels, AutoMod and member roles they changed, using the
// pre-attack backup, and lists who did it. Runs once (data.officialFix1130).
module.exports.fixOfficial = function (z) {
  const { data, save } = z;
  if (data.officialFix1130) return;
  const log = (...a) => console.log('Official fix:', ...a);
  try {
    const fs = require('fs'), path = require('path');
    const off = Object.values(data.servers).find(s => s.official);
    const since = data.revert1130?.at || Date.UTC(2026, 10, 30, 7, 50);
    const file = path.join(process.env.ZUNO_DATA_DIR || path.join(__dirname, '..', 'data'), 'backups', 'zuno-2026-11-30.sqlite');
    if (!off || !fs.existsSync(file)) { log('skipped (no Official server or no backup).'); data.officialFix1130 = { skipped: true }; return save(); }
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: true });
    const r = db.prepare('SELECT body FROM docs WHERE kind = ? AND id = ?').get('servers', off.id);
    db.close();
    const b = r ? JSON.parse(r.body) : null;
    const staffish = id => !id || id === off.ownerId || z.isFounder(id) || z.isStaff(data.users[id]) || data.users[id]?.system || data.users[id]?.bot;
    const ev = (off.audit || []).filter(e => e.at >= since && !staffish(e.by));
    const who = {};
    for (const e of ev) { const k = `@${data.users[e.by]?.username || e.by} ${e.action}`; who[k] = (who[k] || 0) + 1; }
    log('non-staff changes since the clean-up:', JSON.stringify(who));
    const ids = a => new Set(ev.filter(e => a.includes(e.action) && e.target?.id).map(e => e.target.id));
    const n = {};
    const bRole = id => (b?.roles || []).find(x => x.id === id);
    // Roles they made go; roles they changed or deleted go back to how they were.
    for (const id of ids(['role_create'])) if (!bRole(id) && off.roles.some(x => x.id === id)) {
      off.roles = off.roles.filter(x => x.id !== id);
      for (const uid of Object.keys(off.memberRoles || {})) off.memberRoles[uid] = off.memberRoles[uid].filter(x => x !== id);
      for (const c of [...off.channels, ...(off.categories || [])]) c.overrides = (c.overrides || []).filter(o => o.id !== id);
      n.rolesRemoved = (n.rolesRemoved || 0) + 1;
    }
    for (const id of ids(['role_update', 'role_delete'])) { const old = bRole(id); if (!old) continue; const i = off.roles.findIndex(x => x.id === id); if (i >= 0) off.roles[i] = old; else off.roles.push(old); n.rolesRestored = (n.rolesRestored || 0) + 1; }
    // Member roles they handed out go back.
    for (const uid of ids(['member_roles'])) if (off.members.includes(uid)) { off.memberRoles ||= {}; off.memberRoles[uid] = ((b?.memberRoles || {})[uid] || []).filter(x => off.roles.some(y => y.id === x)); n.memberRoles = (n.memberRoles || 0) + 1; }
    // Channels: made ones go, changed ones go back.
    for (const id of ids(['channel_create'])) if (!(b?.channels || []).some(c => c.id === id)) { off.channels = off.channels.filter(c => c.id !== id); n.channelsRemoved = (n.channelsRemoved || 0) + 1; }
    for (const id of ids(['channel_update', 'channel_perms'])) { const old = (b?.channels || []).find(c => c.id === id); const i = off.channels.findIndex(c => c.id === id); if (old && i >= 0) { off.channels[i] = old; n.channelsRestored = (n.channelsRestored || 0) + 1; } }
    for (const id of ids(['category_perms', 'category_update'])) { const old = (b?.categories || []).find(c => c.id === id); const i = (off.categories || []).findIndex(c => c.id === id); if (old && i >= 0) { off.categories[i] = old; n.categoriesRestored = (n.categoriesRestored || 0) + 1; } }
    // AutoMod and server settings.
    if (ev.some(e => e.action === 'automod_update') && b) { off.automod = b.automod; n.automod = 1; }
    if (ev.some(e => e.action === 'server_update') && b) for (const [k, v] of Object.entries(b)) if (!['id', 'members', 'memberRoles', 'channels', 'categories', 'roles', 'bans', 'removedUsers', 'leftUsers', 'audit'].includes(k) && JSON.stringify(off[k]) !== JSON.stringify(v)) { off[k] = v; n.settings = (n.settings || 0) + 1; }
    // What still hands out management powers (they no longer work for non-staff, but worth knowing).
    const MG = ['administrator', 'manage_roles', 'manage_server', 'manage_channels'];
    for (const role of off.roles) if ((role.perms || []).some(p => MG.includes(p))) log(`role "${role.name}"${role.everyone ? ' (@everyone)' : ''} has ${role.perms.filter(p => MG.includes(p)).join(', ')} — held by ${Object.values(off.memberRoles || {}).filter(l => l.includes(role.id)).length}`);
    for (const role of off.roles) if (role.icon || role.iconUrl) log(`role "${role.name}" shows icon ${role.icon || '(picture)'} — held by ${role.everyone ? 'everyone' : Object.values(off.memberRoles || {}).filter(l => l.includes(role.id)).length}`);
    data.officialFix1130 = { at: Date.now(), n };
    save();
    z.refreshServer(off);
    log(JSON.stringify(n));
  } catch (err) { log('failed:', err.message); }
};
