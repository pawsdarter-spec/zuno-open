'use strict';
// Zuno 0.61 polish: safer emoji placement, duplicate-send guard and message de-duplication.
(() => {
  const mobile = () => matchMedia('(max-width: 700px)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const oldOpenEmoji = openEmojiPicker;
  openEmojiPicker = function(anchor, onPick, opts) {
    oldOpenEmoji(anchor, onPick, opts);
    const pop = document.querySelector('.emoji-picker'), shield = document.querySelector('.ep-shield');
    if (!pop) return;
    if (mobile()) {
      pop.classList.add('ep-mobile61');
      pop.style.left = '8px'; pop.style.right = '8px';
      pop.style.top = 'auto'; pop.style.bottom = 'max(8px, env(safe-area-inset-bottom))';
      pop.style.width = 'auto'; pop.style.maxWidth = 'none';
      pop.style.maxHeight = 'min(68dvh, 560px)';
      pop.querySelector('.ep-search')?.setAttribute('inputmode', 'search');
    } else {
      const reposition = () => {
        if (!pop.isConnected) return;
        const r = anchor.getBoundingClientRect(), pr = pop.getBoundingClientRect();
        const left = Math.max(8, Math.min(r.right - pr.width, innerWidth - pr.width - 8));
        const top = r.top - pr.height - 8 < 44 ? Math.min(innerHeight - pr.height - 8, r.bottom + 8) : r.top - pr.height - 8;
        pop.style.left = `${left}px`; pop.style.top = `${Math.max(8, top)}px`;
      };
      reposition();
      window.addEventListener('resize', reposition, { passive: true, once: true });
    }
    shield?.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  };

  // Server tag editor: quick emoji and color presets without removing custom choices.
  const oldShowServerSection61 = showServerSection;
  showServerSection = async function(section, openCh) {
    const result = await oldShowServerSection61.call(this, section, openCh);
    if (section === 'svtag') {
      const body = document.querySelector('#ss-body'), emoji = body?.querySelector('#st-emoji'), color = body?.querySelector('#st-color');
      if (body && emoji && !body.querySelector('.st-presets61')) {
        const wrap = document.createElement('div'); wrap.className = 'st-presets61';
        wrap.innerHTML = `<div class="muted small">Quick emoji presets</div><div class="st-preset-row61">${['✨','⚡','🌙','🔥','🌸','🎮','🛡️','💎','🚀','🐉','⭐','🎨'].map(x => `<button type="button" data-tag-emoji61="${x}">${x}</button>`).join('')}</div><div class="muted small">Quick color presets</div><div class="st-preset-row61">${['#04c5ae','#5865f2','#eb459e','#f0b232','#9b59b6','#ed4245','#3ba55c','#3aaefc'].map(x => `<button type="button" data-tag-color61="${x}" style="--preset:${x}" aria-label="${x}"></button>`).join('')}</div>`;
        color?.closest('.field')?.after(wrap);
        wrap.querySelectorAll('[data-tag-emoji61]').forEach(b => b.addEventListener('click', () => { emoji.value = b.dataset.tagEmoji61; emoji.dispatchEvent(new Event('input', { bubbles: true })); emoji.dispatchEvent(new Event('change', { bubbles: true })); }));
        wrap.querySelectorAll('[data-tag-color61]').forEach(b => b.addEventListener('click', () => { color.value = b.dataset.tagColor61; color.dispatchEvent(new Event('input', { bubbles: true })); }));
      }
    }
    return result;
  };

  // A fast double tap/click on Send must not create two requests for the same payload.
  const originalSend = sendMessage;
  const recentSends = new Map();
  sendMessage = function(conv, text, opts = {}) {
    const attachmentKey = (opts.attachments || []).map(a => a.id).join(',');
    const key = `${conv}\u0000${String(text)}\u0000${opts.gif || ''}\u0000${attachmentKey}`;
    const now = Date.now(), prior = recentSends.get(key);
    if (prior && now - prior.at < 850) return prior.promise || Promise.resolve();
    const entry = { at: now, promise: null };
    recentSends.set(key, entry);
    entry.promise = Promise.resolve().then(() => originalSend.call(this, conv, text, opts));
    entry.promise.finally(() => { setTimeout(() => { if (recentSends.get(key) === entry) recentSends.delete(key); }, 900); }).catch(() => {});
    return entry.promise;
  };

  // Live events and the HTTP response can race. Keep only one copy of each server message ID.
  if (typeof renderMessages === 'function') {
    const oldRender = renderMessages;
    renderMessages = function(...args) {
      const conv = activeConv?.(), list = conv && state.convos?.[conv]?.messages;
      // (0.63.1) Only touch the list when there really is a duplicate: replacing it on every
      // render made each render more work.
      if (Array.isArray(list)) {
        const seen = new Set();
        let dup = false;
        for (const m of list) { if (!m?.id || String(m.id).startsWith('tmp-')) continue; if (seen.has(m.id)) { dup = true; break; } seen.add(m.id); }
        if (dup) { const once = new Set(); state.convos[conv].messages = list.filter(m => !m?.id || String(m.id).startsWith('tmp-') || (!once.has(m.id) && once.add(m.id))); }
      }
      return oldRender.apply(this, args);
    };
  }

})();
