'use strict';
// One-time clean-up after the 30 Nov 2026 attack. Two accounts (a staff account and the raider it let
// back in) banned people, deleted channels, roles and Community creations, added bots and scheduled
// fake maintenance notices. This puts back what *they* did, using the daily backup taken before it
// started. Actions by other staff (the founder's and dj's defensive bans) are left alone.
// Runs once (data.revert1130 is the done-flag). Logs usernames and counts only.
const fs = require('fs');
const path = require('path');
module.exports = function (z) {
  try { run(z); } catch (err) { console.error('Clean-up failed (nothing else affected):', err.message); }
};
function run(z) {
  const { data, save } = z;
  if (data.revert1130) return;
  const log = (...a) => console.log('Clean-up:', ...a);
  const C = Number(process.env.ZUNO_R1130_SINCE) || Date.UTC(2026, 10, 30, 6, 0, 0);
  const badNames = String(process.env.ZUNO_R1130_BAD || 'deleted_user_93853326,deleted_user_98275245').split(',');
  const BAD = new Set(Object.values(data.users).filter(u => badNames.includes(u.username)).map(u => u.id));
  if (BAD.size !== badNames.length) return log('skipped: the attacking accounts were not all found.');
  const dir = path.join(process.env.ZUNO_DATA_DIR || path.join(__dirname, '..', 'data'), 'backups');
  const file = path.join(dir, process.env.ZUNO_R1130_BACKUP || 'zuno-2026-11-30.sqlite');
  if (!fs.existsSync(file) || fs.statSync(file).mtimeMs > C) return log('skipped: no backup from before the attack.');

  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file, { readOnly: true });
  const docs = kind => Object.fromEntries([...db.prepare('SELECT id, body FROM docs WHERE kind = ?').iterate(kind)].map(r => [r.id, JSON.parse(r.body)]));
  const bUsers = docs('users'), bServers = docs('servers'), bCreations = docs('creations');
  const bFriends = (() => { const r = db.prepare('SELECT body FROM docs WHERE kind = ? AND id = ?').get('_value', 'friendships'); return r ? JSON.parse(r.body) : []; })();
  const bMessages = conv => [...db.prepare('SELECT body FROM messages WHERE conv = ? ORDER BY created, rowid').iterate(conv)].map(r => JSON.parse(r.body));
  const bConvDoc = (kind, id) => { const r = db.prepare('SELECT body FROM docs WHERE kind = ? AND id = ?').get(kind, id); return r ? JSON.parse(r.body) : null; };
  const did = (e, ...actions) => e.at >= C && BAD.has(e.by) && actions.includes(e.action);
  const stats = {};
  const count = (k, n = 1) => { stats[k] = (stats[k] || 0) + n; };
  const touchedServers = new Set();

  // 1. Shut the two accounts out for good: no sessions, no staff badges, their bots taken down.
  for (const id of BAD) {
    const u = data.users[id];
    z.endSessions(id);
    u.badgeGrants = (u.badgeGrants || []).filter(b => b !== 'staff' && b !== 'zuno_manager');
    for (const b of Object.values(data.users)) if (b.bot && b.app?.ownerId === id && !b.app.deleted) { b.app = { ...b.app, deleted: true }; z.endSessions(b.id); count('bots disabled'); }
  }
  const badBots = new Set(Object.values(data.users).filter(b => b.bot && BAD.has(b.app?.ownerId)).map(b => b.id));

  // 2. Servers: bans, kicks, added bots, deleted channels and roles, role changes, settings.
  const SKIP_KEYS = new Set(['id', 'members', 'memberRoles', 'channels', 'categories', 'roles', 'bans', 'removedUsers', 'audit', 'events', 'emojis', 'stickers', 'sounds', 'webhooks']);
  const rejoin = new Map(); // server id -> user ids to put back
  for (const sv of Object.values(data.servers)) {
    const b = bServers[sv.id];
    const log30 = (sv.audit || []).filter(e => e.at >= C && BAD.has(e.by));
    if (!log30.length && !(sv.bans || []).some(x => BAD.has(x.by) && x.at >= C)) continue;
    touchedServers.add(sv.id);
    // Bans they made, and people they kicked, come back.
    const unban = (sv.bans || []).filter(x => BAD.has(x.by) && x.at >= C).map(x => x.userId);
    for (const e of log30) if (e.action === 'member_kick' && e.target?.id) unban.push(e.target.id);
    sv.bans = (sv.bans || []).filter(x => !(BAD.has(x.by) && x.at >= C));
    if (sv.removedUsers) sv.removedUsers = sv.removedUsers.filter(id => !unban.includes(id));
    for (const id of unban) if (b?.members.includes(id)) (rejoin.get(sv.id) || rejoin.set(sv.id, new Set()).get(sv.id)).add(id);
    count('server bans undone', unban.length);
    // Bots they added go.
    for (const e of log30) if (e.action === 'bot_add' && e.target?.id) badBots.add(e.target.id);
    for (const id of [...sv.members]) if (badBots.has(id) || BAD.has(id)) { sv.members = sv.members.filter(x => x !== id); if (sv.memberRoles) delete sv.memberRoles[id]; count('bots/attackers removed from servers'); }
    if (sv.official) { sv.removedUsers = [...new Set([...(sv.removedUsers || []), ...BAD])]; for (const id of BAD) if (!sv.bans.some(x => x.userId === id)) sv.bans.push({ userId: id, by: z.officialServer?.()?.ownerId || null, at: Date.now(), reason: 'Attack on 30 Nov' }); }
    if (!b) continue;
    // Deleted roles come back, with the members who had them and their channel permissions.
    const goneRoles = new Set(log30.filter(e => e.action === 'role_delete' && e.target?.id).map(e => e.target.id));
    const roleBack = (b.roles || []).filter(r => goneRoles.has(r.id) && !(sv.roles || []).some(x => x.id === r.id));
    if (roleBack.length) {
      const order = (b.roles || []).map(r => r.id);
      sv.roles = [...(sv.roles || []), ...roleBack].sort((x, y) => (order.indexOf(x.id) + 1 || 1e6) - (order.indexOf(y.id) + 1 || 1e6));
      sv.memberRoles ||= {};
      for (const [uid, list] of Object.entries(b.memberRoles || {})) {
        const back = list.filter(id => goneRoles.has(id));
        if (back.length && sv.members.includes(uid)) sv.memberRoles[uid] = [...new Set([...(sv.memberRoles[uid] || []), ...back])];
      }
      const putOverrides = (now, before) => { if (!now || !before) return; const add = (before.overrides || []).filter(o => goneRoles.has(o.id) && !(now.overrides || []).some(x => x.id === o.id)); if (add.length) now.overrides = [...(now.overrides || []), ...add]; };
      for (const ch of sv.channels) putOverrides(ch, b.channels.find(x => x.id === ch.id));
      for (const cat of sv.categories || []) putOverrides(cat, (b.categories || []).find(x => x.id === cat.id));
      count('roles restored', roleBack.length);
    }
    // Deleted channels come back with their messages (as of the backup).
    const goneCh = new Set(log30.filter(e => e.action === 'channel_delete' && e.target?.id).map(e => e.target.id));
    const chBack = b.channels.filter(c => goneCh.has(c.id) && !sv.channels.some(x => x.id === c.id));
    if (chBack.length) {
      for (const cat of b.categories || []) if (chBack.some(c => c.categoryId === cat.id) && !(sv.categories || []).some(x => x.id === cat.id)) (sv.categories ||= []).push(cat);
      const order = b.channels.map(c => c.id);
      sv.channels = [...sv.channels, ...chBack].sort((x, y) => (order.indexOf(x.id) + 1 || 1e6) - (order.indexOf(y.id) + 1 || 1e6));
      for (const ch of chBack) {
        const rest = bConvDoc('channelMessages', ch.id) || {};
        data.channelMessages[ch.id] = { ...rest, messages: bMessages('channelMessages|' + ch.id) };
        count('messages restored', data.channelMessages[ch.id].messages.length);
      }
      count('channels restored', chBack.length);
    }
    // Role changes they made to members go back to how they were.
    for (const e of log30) if (e.action === 'member_roles' && e.target?.id && sv.members.includes(e.target.id)) {
      const before = (b.memberRoles || {})[e.target.id] || [];
      sv.memberRoles ||= {};
      sv.memberRoles[e.target.id] = before.filter(id => (sv.roles || []).some(r => r.id === id));
      count('member roles reset');
    }
    // Server settings they changed (name, picture, AutoMod, …) go back.
    if (log30.some(e => e.action === 'server_update') && sv.official) {
      for (const [k, v] of Object.entries(b)) if (!SKIP_KEYS.has(k) && JSON.stringify(sv[k]) !== JSON.stringify(v)) { sv[k] = v; count('server settings restored'); }
    }
  }

  // 3. Accounts they banned come back (accounts other staff banned stay banned).
  const restored = new Set();
  for (const e of (data.modLog || []).filter(e => did(e, 'ban'))) {
    const u = data.users[e.target];
    if (!u || !u.deleted || !u.banned?.snapshot || u.banned.restored || BAD.has(u.id)) continue;
    try { z.restoreBannedAccount(u); restored.add(u.id); } catch (err) { log('could not restore an account:', err.message); }
  }
  for (const id of restored) {
    for (const [sid, b] of Object.entries(bServers)) if (b.members.includes(id) && data.servers[sid]) (rejoin.get(sid) || rejoin.set(sid, new Set()).get(sid)).add(id);
    for (const pair of bFriends) if (pair.includes(id) && !data.friendships.some(f => f.includes(pair[0]) && f.includes(pair[1]))) {
      const other = pair[0] === id ? pair[1] : pair[0];
      if (data.users[other] && !data.users[other].deleted) data.friendships.push(pair);
    }
  }
  count('accounts unbanned', restored.size);
  for (const [sid, ids] of rejoin) {
    const sv = data.servers[sid], b = bServers[sid];
    for (const id of ids) {
      const u = data.users[id];
      if (!u || u.deleted || sv.members.includes(id) || (sv.bans || []).some(x => x.userId === id)) continue;
      sv.members.push(id);
      if (sv.removedUsers) sv.removedUsers = sv.removedUsers.filter(x => x !== id);
      const roles = ((b.memberRoles || {})[id] || []).filter(r => (sv.roles || []).some(x => x.id === r));
      if (roles.length) (sv.memberRoles ||= {})[id] = roles;
      touchedServers.add(sid);
      count('members put back');
    }
  }

  // 4. Fake maintenance notice goes away.
  if (data.maintenance && BAD.has(data.maintenance.by)) {
    data.maintenance = null;
    for (const id of Object.keys(data.users)) z.send(id, 'maintenance', { maintenance: null });
    count('maintenance notice cancelled');
  }

  // 5. Community creations they took down come back, and so do the people wearing them.
  const backOn = new Set();
  for (const c of Object.values(data.creations || {})) {
    if (c.status === 'rejected' && BAD.has(c.reviewedBy) && c.reviewedAt >= C && bCreations[c.id]?.status === 'approved') {
      Object.assign(c, { status: 'approved', reason: null, reviewedBy: bCreations[c.id].reviewedBy, reviewedAt: bCreations[c.id].reviewedAt });
      backOn.add(c.id);
    }
  }
  const lostFiles = Object.values(data.creations || {}).filter(c => c.status === 'removed' && bCreations[c.id]?.status === 'approved');
  const finish = () => {
    for (const u of Object.values(data.users)) {
      const was = bUsers[u.id];
      if (!was || u.deleted) continue;
      let changed = false;
      for (const k of ['cdeco', 'ceffect', 'nbanner']) if (backOn.has(was[k]) && !u[k]) { u[k] = was[k]; changed = true; }
      if (changed) { z.broadcastUser(u); count('decorations put back on'); }
    }
    z.artistStatsDirty?.();
    count('creations restored', backOn.size);
    db.close();
    data.revert1130 = { at: Date.now(), stats };
    save();
    for (const sid of touchedServers) if (data.servers[sid]) z.refreshServer(data.servers[sid]);
    log(JSON.stringify(stats));
  };
  // Creations deleted outright had their picture deleted too; bring back any whose file survived.
  let storage = null;
  try { storage = require('./storage'); } catch {}
  if (!lostFiles.length || !storage?.enabled()) return finish();
  Promise.all(lostFiles.map(c => storage.get(path.basename(c.url), 'bytes=0-0').then(r => { if (r) { r.resume(); c.status = 'approved'; backOn.add(c.id); } else count('creation pictures gone for good'); }, () => count('creation pictures gone for good'))))
    .finally(finish);
}
