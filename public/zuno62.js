// Zuno 0.62: shared server customization and shareable profile links.
(() => {
  const root = document.documentElement;
  const oldApply = window.applyServerTheme;
  if (typeof oldApply === 'function') {
    window.applyServerTheme = function (...args) {
      oldApply.apply(this, args);
      const sv = typeof currentServer === 'function' ? currentServer() : null;
      const c = sv?.themeColors, g = sv?.themeGradient;
      if (c) {
        root.style.setProperty('--main', c.primary);
        root.style.setProperty('--sidebar', c.secondary);
        root.style.setProperty('--sv-glow', c.accent);
      } else ['--main', '--sidebar', '--sv-glow'].forEach(k => root.style.removeProperty(k));
      if (g) { root.style.setProperty('--sv-custom-gradient', `linear-gradient(${g.direction || '135deg'}, ${g.from}, ${g.to})`); root.classList.add('sv-has-custom-theme'); }
      else { root.style.removeProperty('--sv-custom-gradient'); root.classList.remove('sv-has-custom-theme'); }
      if (sv?.themeBackground) {
        root.style.setProperty('--sv-custom-bg', `url("${String(sv.themeBackground).replace(/["\\]/g, '')}")`);
        root.classList.add('sv-has-custom-bg');
      } else { root.style.removeProperty('--sv-custom-bg'); root.classList.remove('sv-has-custom-bg'); }
    };
  }
  // Expose a copyable canonical profile URL from every profile card/popout.
  const installShare = () => {
    const modal = document.querySelector('#layer .overlay .modal');
    if (!modal || modal.querySelector('[data-zuno-share-profile]')) return;
    const heading = modal.querySelector('.pcard');
    if (!heading) return;
    const username = heading.querySelector('.pc-uname')?.textContent?.trim()?.replace(/^@/, '') || '';
    if (!/^[a-z0-9_.]{2,32}$/i.test(username)) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-grey'; b.dataset.zunoShareProfile = '1'; b.textContent = 'Copy Profile Link';
    b.addEventListener('click', async () => {
      const link = `${location.origin}/profiles/${encodeURIComponent(username.toLowerCase())}`;
      try { await navigator.clipboard.writeText(link); if (typeof toast === 'function') toast('Profile link copied'); }
      catch { if (typeof toast === 'function') toast(link); }
    });
    (heading.querySelector('.pc-actions') || modal).append(b);
  };
  const mo = new MutationObserver(() => installShare());
  mo.observe(document.getElementById('layer') || document.body, { childList: true, subtree: true });
  // Shared profile URLs resolve after the app has authenticated and loaded its account state.
  const m = location.pathname.match(/^\/profiles\/([a-z0-9_.]{2,32})\/?$/i);
  if (m) {
    let tries = 0;
    const timer = setInterval(async () => {
      tries++;
      if (typeof api === 'function' && typeof openProfile === 'function' && window.state?.me) {
        clearInterval(timer);
        try {
          const d = await api('GET', `/api/profiles/${encodeURIComponent(m[1])}`);
          if (!d.user?.id) throw new Error('Profile not found.');
          history.replaceState({}, '', `/profiles/${encodeURIComponent(m[1])}`);
          openProfile(d.user.id);
        } catch (e) { if (typeof toast === 'function') toast(e.message, true); }
      } else if (tries > 80) clearInterval(timer);
    }, 250);
  }
  // Message context menu: one-click translation to the language chosen by the user.
  document.addEventListener('contextmenu', e => {
    const msg = e.target.closest('.messages .msg[data-id]');
    if (!msg) return;
    setTimeout(() => {
      const menu = document.querySelector('#layer .menu');
      if (!menu || menu.querySelector('[data-zuno-translate]')) return;
      const b = document.createElement('button'); b.type = 'button'; b.dataset.zunoTranslate = '1';
      b.innerHTML = '<span class="mi-ico">文</span><span>Translate message</span>';
      b.addEventListener('click', async () => {
        const body = msg.querySelector('.msg-content, .msg-text, .message-content') || msg;
        const text = (body.innerText || '').trim().slice(0, 2000);
        if (!text) return;
        const target = (window.state?.me?.prefs?.language || localStorage.getItem('zuno-translate-language') || navigator.language || 'en').split('-')[0];
        try {
          const result = await api('POST', '/api/translate', { text, to: target });
          let out = msg.querySelector('.zuno62-translation');
          if (!out) { out = document.createElement('div'); out.className = 'zuno62-translation'; msg.append(out); }
          out.textContent = result.text;
        } catch (err) { if (typeof toast === 'function') toast(err.message || 'Translation unavailable', true); }
      });
      menu.append(b);
    }, 20);
  }, true);
})();
