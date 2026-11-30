'use strict';
// Zuno 0.64: a Spotify mini player above your profile, the profile corner card with its buttons
// inside the card, right-click on your profile does nothing, and "Zuno is updating" reloads by itself.

// ======================= right-click on your own profile corner =======================
document.addEventListener('contextmenu', e => {
  if (!e.target.closest?.('#user-panel')) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);

// ======================= Spotify mini player =======================
let mini64 = { paused: null, timer: 0, busy: false };
function myMusic64() {
  const u = { ...(state.users?.[state.me?.id] || {}), ...(state.me || {}) };
  const list = Array.isArray(u.activities) ? u.activities : [];
  return list.find(a => a?.type === 'listening') || (u.activity?.type === 'listening' ? u.activity : null);
}
const spotifyLinked64 = () => (state.me?.connections || []).some(c => c.type === 'spotify');
const fmt64 = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function renderMini64() {
  const panel = $('#user-panel');
  if (!panel || (typeof isPhone === 'function' && isPhone())) return;
  let box = $('#mini64');
  const live = myMusic64();
  // Right after you press pause, the song stays (paused) so you can press play again.
  const song = live || (mini64.paused && Date.now() - mini64.paused.at < 10 * 60e3 ? mini64.paused : null);
  if (!song) { box?.remove(); clearInterval(mini64.timer); mini64.timer = 0; return; }
  if (live) mini64.paused = null;
  const paused = !live;
  if (!box) { box = document.createElement('div'); box.id = 'mini64'; box.className = 'mini64'; panel.before(box); }
  const controls = spotifyLinked64() && song.name === 'Spotify';
  const key = `${song.details}|${song.state}|${paused}|${controls}`;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.innerHTML = `<div class="mini64-row">
        ${song.art ? `<img class="mini64-art" src="${esc(song.art)}" alt="">` : `<span class="mini64-art mini64-noart">♪</span>`}
        <div class="mini64-text"><b title="${esc(song.details || '')}">${esc(song.details || 'Listening')}</b><span title="${esc(song.state || '')}">${esc(song.state || song.name || '')}</span></div>
        ${controls ? `<div class="mini64-ctl">
          <button type="button" data-m64="previous" title="Previous" aria-label="Previous song"><svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM9.5 12 18 6v12z" fill="currentColor"/></svg></button>
          <button type="button" data-m64="${paused ? 'play' : 'pause'}" class="mini64-pp" title="${paused ? 'Play' : 'Pause'}" aria-label="${paused ? 'Play' : 'Pause'}">${paused
            ? '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'
            : '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>'}</button>
          <button type="button" data-m64="next" title="Next" aria-label="Next song"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" fill="currentColor"/></svg></button>
        </div>` : (song.url ? `<a class="mini64-open" href="${esc(song.url)}" target="_blank" rel="noopener noreferrer" title="Open in Spotify">↗</a>` : '')}
      </div>
      ${song.end && song.start ? `<div class="mini64-time"><span class="mini64-t0"></span><div class="mini64-bar"><i></i></div><span class="mini64-t1"></span></div>` : ''}`;
  }
  const tick = () => {
    const s = $('#mini64'); if (!s) return;
    const now = paused ? (song.pausedAtMs ?? Date.now()) : Date.now();
    if (!song.end || !song.start) return;
    const len = song.end - song.start, at = Math.min(len, Math.max(0, now - song.start));
    const bar = $('.mini64-bar i', s); if (bar) bar.style.width = `${(at / len * 100).toFixed(1)}%`;
    const t0 = $('.mini64-t0', s), t1 = $('.mini64-t1', s);
    if (t0) t0.textContent = fmt64(at); if (t1) t1.textContent = fmt64(len);
  };
  tick();
  clearInterval(mini64.timer);
  mini64.timer = paused ? 0 : setInterval(tick, 1000);
}
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-m64]');
  if (!b || mini64.busy) return;
  const action = b.dataset.m64, song = myMusic64();
  mini64.busy = true; b.disabled = true;
  try {
    await api('POST', `/api/me/spotify/${action}`);
    if (action === 'pause' && song) mini64.paused = { ...song, at: Date.now(), pausedAtMs: Date.now() };
    if (action === 'play' && mini64.paused) { const p = mini64.paused; const off = p.pausedAtMs - p.start; mini64.paused = null; const u = state.users?.[state.me.id]; if (u && !myMusic64()) u.activity = { ...p, start: Date.now() - off, end: Date.now() - off + (p.end - p.start) }; }
    renderMini64();
  } catch (err) { toast(err.message, true); }
  finally { mini64.busy = false; b.disabled = false; }
});
const _renderUserPanel64 = renderUserPanel;
renderUserPanel = function (...a) { const r = _renderUserPanel64(...a); try { renderMini64(); } catch {} return r; };
// Your song changes arrive as profile updates; check the player whenever yours comes in.
const _connect64 = connect;
connect = function (...a) {
  const r = _connect64(...a);
  for (const ev of ['user', 'me', 'presence']) state.es?.addEventListener(ev, () => setTimeout(() => { try { renderMini64(); } catch {} }, 50));
  return r;
};
if (state.me) setTimeout(() => { try { renderMini64(); } catch {} }, 500);

// ======================= profile corner card: buttons inside the card =======================
const _renderMePop64 = renderMePop57;
renderMePop57 = function (pop, ...a) {
  const r = _renderMePop64(pop, ...a);
  const body = $('.mp57-card .pc-body', pop);
  if (body) { const menus = $$(':scope > .mp57-menu', pop); if (menus.length) { const wrap = document.createElement('div'); wrap.className = 'mp64-menus'; wrap.append(...menus); body.append(wrap); pop.classList.add('mp64'); } }
  return r;
};

// ======================= "Zuno is updating" finishes by itself =======================
// When Zuno is back, the page reloads on its own (the new version loads, nothing is lost). If it
// takes unusually long, it reloads anyway to try again.
const _showUpdating64 = showUpdating;
showUpdating = function (...a) {
  const r = _showUpdating64(...a);
  const since = Date.now();
  let wasDown = false;
  const t = setInterval(async () => {
    if (!$('#updating-screen')) { clearInterval(t); return; }
    const up = await serverUp();
    if (!up) { wasDown = true; return; }
    if (wasDown || Date.now() - since > 20e3) { clearInterval(t); location.reload(); }
  }, 2500);
  setTimeout(() => { if ($('#updating-screen')) location.reload(); }, 150e3);
  return r;
};
