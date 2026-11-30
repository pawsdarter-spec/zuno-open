'use strict';
// Zuno 0.64 (server): everyone who hasn't confirmed an email gets 14 days and a Zuno DM about it.
// Accounts made on the same device (two accounts per person) are linked by their sign-up device, and
// the account that person uses most is told when their other account still needs confirming.
// Runs once (data.verifyNotice64). Sends a few DMs at a time so the server stays responsive.
module.exports = function (z) {
  const { data, save, systemMessage } = z;
  if (data.verifyNotice64) return;
  const DAY = 864e5;
  const live = u => u && !u.deleted && !u.bot && !u.system && !u.webhook && !u.banned;
  setTimeout(() => {
    try {
      if (!z.hooks.mailReady?.()) { console.log('Verify notice: email sending is not set up, so nothing was sent.'); return; }
      const now = Date.now();
      const lastSeen = {};
      for (const s of Object.values(data.sessions)) if (s && typeof s === 'object' && s.uid) lastSeen[s.uid] = Math.max(lastSeen[s.uid] || 0, s.lastSeen || 0);
      const users = Object.values(data.users).filter(u => live(u) && !z.isStaff(u));
      const unverified = users.filter(u => !u.emailVerified);
      for (const u of unverified) if (!u.verifyBy) u.verifyBy = now + 14 * DAY;
      const date = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      // Accounts that share a sign-up device belong to the same person.
      const byDevice = new Map();
      for (const u of users) for (const d of u.regDevices || []) (byDevice.get(d) || byDevice.set(d, new Set()).get(d)).add(u.id);
      const altNotes = new Map(); // main account id -> [alt usernames]
      for (const ids of byDevice.values()) {
        if (ids.size < 2) continue;
        const group = [...ids].map(id => data.users[id]).filter(live);
        const main = group.sort((a, b) => (lastSeen[b.id] || 0) - (lastSeen[a.id] || 0))[0];
        for (const u of group) if (u.id !== main.id && !u.emailVerified) (altNotes.get(main.id) || altNotes.set(main.id, new Set()).get(main.id)).add(u.username);
      }
      const queue = [];
      for (const u of unverified) {
        const by = Math.max(u.verifyBy, (data.mailReadySince || now) + 14 * DAY);
        queue.push([u.id, `📧 **Please confirm your email.** Accounts without a confirmed email will be removed on **${date(by)}**, and the username becomes free for someone else.\n\n${u.email ? `Open **Settings › My Account** and press **Send again** on the yellow bar at the top to get the confirmation link at ${u.email.replace(/^(.).*(@.*)$/, '$1•••$2')}. Check your spam folder too.` : 'This account has no email yet: add one in **Settings › My Account**, then confirm it with the link we send.'}`]);
      }
      for (const [id, names] of altNotes) {
        queue.push([id, `👥 **Your other Zuno account${names.size === 1 ? '' : 's'} (${[...names].map(n => '@' + n).join(', ')}) ${names.size === 1 ? "hasn't" : "haven't"} confirmed an email yet.** Log in to ${names.size === 1 ? 'it' : 'them'} and confirm within 14 days, or ${names.size === 1 ? 'it' : 'they'} may be removed.`]);
      }
      data.verifyNotice64 = { at: now, unverified: unverified.length, altNotes: altNotes.size };
      save();
      console.log(`Verify notice: ${unverified.length} unconfirmed accounts get 14 days; ${altNotes.size} main accounts told about their other account.`);
      const step = () => {
        for (const [id, text] of queue.splice(0, 15)) { try { systemMessage(id, text); } catch {} }
        if (queue.length) setTimeout(step, 1000); else save();
      };
      step();
    } catch (err) { console.error('Verify notice failed:', err.message); }
  }, 45e3);
};

// The 0.64 update notes, published once (like the Admin Dashboard's update publisher does).
module.exports.publish = function (z) {
  const { data, save, send } = z;
  if (data.siteUpdate64) return;
  setTimeout(() => {
    const update = {
      id: z.newId(), version: '0.64.0', title: 'Spotify mini player, translations and lots of fixes',
      summary: 'Control your music right above your profile, translate messages, give your server its own look, and a long list of fixes.',
      fixes: [
        'A Spotify mini player above your profile: see what\'s playing, pause and skip (reconnect Spotify once in Settings › Connections to use the buttons)',
        'Your profile card\'s buttons now sit inside the card',
        'Cleaner buttons in the message box on PC',
        'Translate any message from its right-click menu',
        'Servers can set their own colors, gradient and background',
        'Copy a link to anyone\'s profile from their profile card',
        'GIF links show just the GIF, and you can star them',
        'You can leave Zuno Official and join again from Discover',
        'The server list scrolls as one, so the buttons under it always fit',
        'The Unread Mentions panel no longer jumps around',
        '"Jump to present" sits centered above the message box',
        '"Show" on a blocked message works again',
        'You can log in with @username',
        'Zuno reloads by itself after an update',
        'Smoother and faster overall',
      ],
      publishedAt: Date.now(), publishedBy: data.founderId || null,
    };
    data.siteUpdate = update;
    data.siteUpdate64 = true;
    save();
    for (const id of Object.keys(data.users)) if (!data.users[id]?.system) send(id, 'site-update', update);
    console.log('Published the 0.64.0 update notes.');
  }, 90e3);
};
