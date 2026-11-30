'use strict';
// Zuno 0.65: profile frames (built-in, self-designed in the Frame Maker, or from Community), a new
// Spotify mini player, your status changes from the dot on your picture, and your own profile opens
// as a studio: what you can change on the left, your card in the middle, activity on the right.

// ======================= profile frames =======================
// A frame is a picture drawn around the whole card with CSS border-image (nine-slice): the corners
// stay as drawn and the edges stretch or repeat, so one frame fits every card size. Designs from the
// Frame Maker are SVGs made here from a template; Community frames are pictures (see the kit).
const FT65 = {
  glow: { name: 'Glow', c1: '#5ee7df', c2: '#b490ca' },
  double: { name: 'Double Line', c1: '#f6d365', c2: '#fda085' },
  brackets: { name: 'Brackets', c1: '#e8e8ee', c2: '#8b8bf5' },
  petals: { name: 'Petals', c1: '#f9a8d4', c2: '#fde68a' },
  stars: { name: 'Starlight', c1: '#fff3a6', c2: '#a5b4fc' },
  hearts: { name: 'Hearts', c1: '#ff6b9d', c2: '#ffc3d8' },
  thorns: { name: 'Thorns', c1: '#c9c9d2', c2: '#7c3aed' },
  pixel: { name: 'Pixel', c1: '#22d3ee', c2: '#a3e635' },
  lace: { name: 'Lace', c1: '#ffffff', c2: '#f9a8d4' },
};
const FRAME_PRESETS65 = { aurora: 'Aurora', gold: 'Gold', neon: 'Neon', rose: 'Rose', ice: 'Ice' };
// Geometry: a template is drawn on a 420×420 square; the card's edge is 96 px in and the corner
// pieces are 180 px. A Community frame follows the kit: 800×1100, card 160 px in, corners 280 px,
// so there's lots of room around the card to draw on (it shows at half size).
const FG65 = { W: 420, H: 420, E: 96, R: 32 };
const KIT65 = { W: 800, H: 1100, E: 160, R: 32 };
const xmlEsc65 = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function frameSvg65(spec, g = FG65) {
  const { W, H, E, R } = g;
  const t = FT65[spec?.t] ? spec.t : 'glow';
  const c1 = /^#[0-9a-f]{6}$/i.test(spec?.c1 || '') ? spec.c1 : FT65[t].c1;
  const c2 = /^#[0-9a-f]{6}$/i.test(spec?.c2 || '') ? spec.c2 : FT65[t].c2;
  const w = [1, 2, 3].includes(Number(spec?.w)) ? Number(spec.w) : 2;
  const sw = [3, 5, 8][w - 1];
  const rr = (inset, rad, attrs) => `<rect x="${inset}" y="${inset}" width="${W - 2 * inset}" height="${H - 2 * inset}" rx="${Math.max(0, rad)}" ${attrs}/>`;
  // The four corners: draw once for the top left (card corner at E,E), mirrored for the rest.
  const MIRROR = { tl: '', tr: `translate(${W} 0) scale(-1 1)`, bl: `translate(0 ${H}) scale(1 -1)`, br: `translate(${W} ${H}) scale(-1 -1)` };
  const corners = (inner, which = ['tl', 'tr', 'bl', 'br']) => which.map(k => `<g transform="${MIRROR[k]}"><g transform="translate(${E} ${E}) scale(1.4) translate(${-E} ${-E})">${inner}</g></g>`).join('');
  // Something every `period` px along the straight parts of each edge (positions line up with the
  // repeating middle piece, so the pattern carries on unbroken however long the card is).
  const along = (period, offset, draw) => {
    let out = '';
    for (let x = E + R; x <= W - E - R; x++) if ((x - offset) % period === 0) { out += draw(x, E, 'top') + draw(x, H - E, 'bottom'); }
    for (let y = E + R; y <= H - E - R; y++) if ((y - offset) % period === 0) { out += draw(E, y, 'left') + draw(W - E, y, 'right'); }
    return out;
  };
  const out1 = side => ({ top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] })[side];
  const sparkle = (cx, cy, r, fill) => `<path d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z" fill="${fill}"/>`;
  const heart = (cx, cy, s, fill) => `<path transform="translate(${cx} ${cy}) scale(${s})" d="M0 .32C-.62-.12-.38-.7 0-.36C.38-.7.62-.12 0 .32Z" fill="${fill}"/>`;
  const flower = (cx, cy, r, petal, mid) => {
    let p = '';
    for (let i = 0; i < 5; i++) p += `<ellipse cx="${cx}" cy="${cy - r * 0.5}" rx="${r * 0.38}" ry="${r * 0.56}" fill="${petal}" transform="rotate(${i * 72 + 18} ${cx} ${cy})"/>`;
    return `${p}<circle cx="${cx}" cy="${cy}" r="${r * 0.28}" fill="${mid}"/>`;
  };
  let body = '';
  if (t === 'glow') body = rr(E, R, `fill="none" stroke="url(#g)" stroke-width="${sw}"`);
  else if (t === 'double') {
    const gap = sw + 4;
    body = rr(E - gap / 2, R + gap / 2, `fill="none" stroke="url(#g)" stroke-width="${sw}"`) + rr(E + gap / 2 + 1, R - gap / 2, `fill="none" stroke="${c2}" stroke-width="${Math.max(1.5, sw / 2)}" opacity=".85"`)
      + corners(`<path d="M${E - 6} ${E - 6}l7 7-7 7-7-7z" fill="${c1}" transform="translate(${-gap / 2} ${-gap / 2})"/>`);
  } else if (t === 'brackets') {
    body = rr(E, R, `fill="none" stroke="${c2}" stroke-width="${Math.max(1.5, sw * 0.4)}" opacity=".45"`)
      + corners(`<path d="M${E - 7} ${E + 50}V${E + 10}Q${E - 7} ${E - 7} ${E + 10} ${E - 7}H${E + 50}" fill="none" stroke="url(#g)" stroke-width="${sw * 1.3}" stroke-linecap="round"/><circle cx="${E - 7}" cy="${E + 62}" r="${sw * 0.7}" fill="${c2}"/><circle cx="${E + 62}" cy="${E - 7}" r="${sw * 0.7}" fill="${c2}"/>`);
  } else if (t === 'petals') {
    const leaf = (cx, cy, rot) => `<ellipse cx="${cx}" cy="${cy}" rx="7" ry="15" fill="${c2}" opacity=".55" transform="rotate(${rot} ${cx} ${cy})"/>`;
    const cluster = leaf(E + 26, E + 16, -50) + leaf(E + 14, E + 28, -40) + flower(E + 1, E + 1, 30, c1, c2) + flower(E + 36, E - 12, 19, c1, c2) + flower(E - 12, E + 36, 15, c1, c2)
      + `<circle cx="${E + 58}" cy="${E - 6}" r="3" fill="${c1}"/><circle cx="${E - 6}" cy="${E + 58}" r="3" fill="${c1}"/>`;
    body = rr(E, R, `fill="none" stroke="url(#g)" stroke-width="${Math.max(2, sw * 0.7)}"`) + corners(cluster, ['tl', 'br']) + corners(flower(E, E, 13, c1, c2), ['tr', 'bl']);
  } else if (t === 'stars') {
    body = rr(E, R, `fill="none" stroke="url(#g)" stroke-width="${Math.max(1.5, sw * 0.55)}"`)
      + along(20, 0, (x, y, side) => { const [dx, dy] = out1(side); return `<circle cx="${x + dx * 9}" cy="${y + dy * 9}" r="${1.2 + w * 0.5}" fill="${c2}" opacity=".8"/>`; })
      + corners(sparkle(E, E, 22 + w * 3, 'url(#g)') + sparkle(E + 34, E - 15, 9, c2) + sparkle(E - 15, E + 32, 7, c1));
  } else if (t === 'hearts') {
    body = rr(E, R, `fill="none" stroke="${c1}" stroke-width="${Math.max(2, sw * 0.8)}"`)
      + corners(heart(E, E + 2, 52, c1) + heart(E + 34, E - 16, 24, c2) + heart(E - 15, E + 34, 18, c2), ['tl', 'br']) + corners(heart(E, E + 2, 26, c2), ['tr', 'bl']);
  } else if (t === 'thorns') {
    const h = 5 + w * 3;
    body = rr(E, R, `fill="none" stroke="${c1}" stroke-width="${Math.max(2, sw * 0.8)}"`)
      + along(20, 10, (x, y, side) => { const [dx, dy] = out1(side); return dx ? `<path d="M${x} ${y - 4}L${x + dx * h} ${y}L${x} ${y + 4}Z" fill="${c1}"/>` : `<path d="M${x - 4} ${y}L${x} ${y + dy * h}L${x + 4} ${y}Z" fill="${c1}"/>`; })
      + corners(`<path d="M${E - 18} ${E + 30}C${E - 22} ${E - 4} ${E - 4} ${E - 22} ${E + 30} ${E - 18}" fill="none" stroke="${c1}" stroke-width="${sw * 0.8}" stroke-linecap="round"/><path d="M${E - 6} ${E - 6}l8 8-8 8-8-8z" fill="${c2}"/>`);
  } else if (t === 'pixel') {
    const P = 6;
    let cells = '';
    for (let x = E - P; x <= W - E; x += P) {
      const k = (x / P) % 2 === 0;
      cells += `<rect x="${x}" y="${k ? E - P : E}" width="${P}" height="${P}" fill="${k ? c1 : c2}"/><rect x="${x}" y="${k ? H - E : H - E - P}" width="${P}" height="${P}" fill="${k ? c1 : c2}"/>`;
    }
    for (let y = E - P; y <= H - E; y += P) {
      const k = (y / P) % 2 === 0;
      cells += `<rect x="${k ? E - P : E}" y="${y}" width="${P}" height="${P}" fill="${k ? c1 : c2}"/><rect x="${k ? W - E : W - E - P}" y="${y}" width="${P}" height="${P}" fill="${k ? c1 : c2}"/>`;
    }
    const gem = `<rect x="${E - 3 * P}" y="${E - 3 * P}" width="${4 * P}" height="${4 * P}" fill="${c1}"/><rect x="${E - 2 * P}" y="${E - 2 * P}" width="${2 * P}" height="${2 * P}" fill="${c2}"/>`;
    body = `<g shape-rendering="crispEdges">${cells}${corners(gem)}</g>`;
  } else if (t === 'lace') {
    const r = 7.5;
    body = along(15, 0, (x, y) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c1}"/>`)
      + rr(E, R, `fill="none" stroke="${c1}" stroke-width="${r * 1.6}"`)
      + along(15, 0, (x, y) => `<circle cx="${x}" cy="${y}" r="${1.6 + w * 0.3}" fill="${c2}"/>`)
      + corners(`<circle cx="${E}" cy="${E}" r="17" fill="${c1}"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${E + Math.cos(i * Math.PI / 4) * 17}" cy="${E + Math.sin(i * Math.PI / 4) * 17}" r="6" fill="${c1}"/>`).join('')}<circle cx="${E}" cy="${E}" r="7" fill="${c2}"/>`);
  }
  const glow = spec?.glow ? `<g filter="url(#b)" opacity=".85">${body}</g>` : '';
  const emoji = spec?.e ? `<text x="${E - 2}" y="${E + 2}" font-size="44" text-anchor="middle" dominant-baseline="central">${xmlEsc65(spec.e)}</text><text x="${W - E + 2}" y="${H - E - 2}" font-size="44" text-anchor="middle" dominant-baseline="central">${xmlEsc65(spec.e)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><filter id="b" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${3 + w * 1.5}"/></filter></defs>${glow}${body}${emoji}</svg>`;
}
const frameUrlCache65 = new Map();
function frameUrl65(spec) {
  const k = JSON.stringify(spec);
  if (!frameUrlCache65.has(k)) {
    if (frameUrlCache65.size > 80) frameUrlCache65.clear();
    frameUrlCache65.set(k, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(frameSvg65(spec)).replace(/'/g, '%27'));
  }
  return frameUrlCache65.get(k);
}
// The frame someone wears, as the layer that goes on their card ('' for none or a built-in CSS one).
function frameLayer65(u) {
  if (!u) return '';
  let v;
  if (u.communityFrame?.url) v = { src: u.communityFrame.url, k: 280, w: 140, o: 80, rep: 'stretch', fx: 'none' };
  else if (u.frameSpec && FT65[u.frameSpec.t]) v = { src: frameUrl65(u.frameSpec), k: 180, w: 90, o: 48, rep: ['stars', 'thorns', 'pixel', 'lace'].includes(u.frameSpec.t) ? 'round' : 'stretch', fx: u.frameSpec.fx || 'none' };
  if (!v) return '';
  const style = `--f-src:url("${v.src.replace(/"/g, '%22')}");--f-k:${v.k};--f-w:${v.w}px;--f-o:${v.o}px;--f-rep:${v.rep}`;
  return `<div class="pf65-frame${v.fx !== 'none' ? ' fx-' + v.fx : ''}" style="${esc(style)}" aria-hidden="true"></div>`;
}
const _profileCard65 = profileCard;
profileCard = function (u, opts) {
  const html = _profileCard65(u, opts);
  const layer = frameLayer65(u);
  if (!layer) return html;
  return html.replace(/<div class="pcard([^"]*)"/, (m, cls) => `<div class="pcard${cls} pf65"`).replace(/<\/div>\s*$/, layer + '</div>');
};
// A card that scrolls inside itself can't show a frame sticking out (and the frame would scroll
// away), so there the frame is laid over the card from its parent instead.
const frameWatch65 = new WeakMap();
function anchorFrames65(root) {
  for (const card of $$('.pcard.pf65', root)) {
    const f = $(':scope > .pf65-frame', card);
    if (!f) continue;
    const oy = getComputedStyle(card).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') continue;
    const host = card.parentElement;
    if (!host) continue;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    f.dataset.st = f.getAttribute('style') || '';
    f.classList.add('pf65-over');
    host.appendChild(f);
    const place = () => {
      if (!card.isConnected || !f.isConnected) { frameWatch65.get(card)?.disconnect(); return; }
      Object.assign(f.style, { left: card.offsetLeft + 'px', top: card.offsetTop + 'px', width: card.offsetWidth + 'px', height: card.offsetHeight + 'px' });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(card); ro.observe(host);
    frameWatch65.set(card, ro);
  }
}
const _mountCard65 = mountCard;
mountCard = function (container, html, ...a) {
  // Frames laid over from a parent belong to the card that was there before.
  for (const f of $$(':scope > .pf65-frame.pf65-over', container)) f.remove();
  const r = _mountCard65(container, html, ...a);
  requestAnimationFrame(() => { try { anchorFrames65(container); } catch {} });
  return r;
};
// A small card wearing a frame, for pickers and the studio.
function frameThumb65(u, { w = 92 } = {}) {
  const preset = !u.communityFrame && !u.frameSpec && FRAME_PRESETS65[u.profileFrame] ? ` pf54-frame pf54-${u.profileFrame}` : '';
  const bg = u.profileBanner?.url ? `background:url('${esc(u.profileBanner.url)}') center/cover` : `background:${esc(u.bannerColor || '#0aa896')}`;
  return `<span class="ff65" style="--tw:${w}px;--tn:${(w / 340).toFixed(4)}"><span class="ff65-card${preset}"><span class="ff65-banner" style="${bg}"></span><span class="ff65-av">${avatar({ ...u, decoration: null, communityDeco: null }, Math.round(w * 0.3))}</span><i></i><i></i><i></i>${frameLayer65(u)}</span></span>`;
}
// Everything about a frame choice, for the pickers: z:<preset>, t:<template>, m:mine, c:<community id>.
const frameNow65 = (me = state.me) => (me.communityFrame ? 'c:' + me.communityFrame.id : me.frameSpec ? 'm:mine' : me.profileFrame ? 'z:' + me.profileFrame : '');
const frameName65 = (me = state.me) => me.communityFrame?.name || (me.frameSpec ? `Your design (${FT65[me.frameSpec.t]?.name || 'custom'})` : FRAME_PRESETS65[me.profileFrame]) || 'None';
const defaultSpec65 = t => ({ t, c1: FT65[t].c1, c2: FT65[t].c2, w: 2, glow: t === 'glow' || t === 'stars', fx: 'none' });
async function setFrame65(choice) {
  // choice: { spec } | { preset } | { community: id } | null (take it off)
  try {
    if (choice?.community) { if (!(await wear('frame', choice.community))) return false; }
    else {
      if (state.me.communityFrame) { if (!(await wear('frame', null))) return false; }
      const body = choice?.spec ? { frameSpec: choice.spec } : choice?.preset ? { profileFrame: choice.preset } : { profileFrame: 'none', frameSpec: null };
      const { me } = await api('PATCH', '/api/me', body);
      state.me = { ...state.me, ...me }; state.users[me.id] = { ...state.users[me.id], ...me };
      renderUserPanel?.();
    }
    return true;
  } catch (e) { toast(e.message, true); return false; }
}

// ---------- the Frame Maker ----------
const SWATCHES65 = [['#5ee7df', '#b490ca'], ['#f6d365', '#fda085'], ['#ff6b9d', '#ffc3d8'], ['#a5b4fc', '#fff3a6'], ['#22d3ee', '#a3e635'], ['#f43f5e', '#fb923c'], ['#ffffff', '#94a3b8'], ['#1f2937', '#d4af37'], ['#7c3aed', '#c9c9d2'], ['#10b981', '#064e3b']];
function openFrameMaker65(start) {
  let spec = { ...defaultSpec65('glow'), ...(start || state.me.frameSpec || {}) };
  $('.fm65-ov')?.remove();
  const ov = document.createElement('div');
  ov.className = 'overlay fm65-ov';
  ov.style.zIndex = 140;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape' && !$('.ask33')) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  $('#layer').appendChild(ov);
  ov.innerHTML = `<div class="dialog modal fm65" role="dialog" aria-label="Frame Maker">
    <div class="fm65-head"><div><h3>Frame Maker</h3><span class="muted small">Start from a template, make it yours, wear it. Changes show on your card as you go.</span></div><button class="fp-x" data-a="x" aria-label="Close">✕</button></div>
    <div class="fm65-main">
      <div class="fm65-left">
        <div class="fm65-lbl">Template</div><div class="fm65-tpl"></div>
        <div class="fm65-lbl">Colors</div>
        <div class="fm65-colors"><label class="fm65-pick" title="First color"><input type="color" data-c="c1"><span></span></label><label class="fm65-pick" title="Second color"><input type="color" data-c="c2"><span></span></label><button type="button" class="fm65-swap" title="Swap colors" aria-label="Swap colors">⇄</button>
          <div class="fm65-sw">${SWATCHES65.map(([a, b], i) => `<button type="button" data-sw="${i}" style="--a:${a};--b:${b}" aria-label="Color pair ${i + 1}"></button>`).join('')}</div></div>
        <div class="fm65-row"><div><div class="fm65-lbl">Thickness</div><div class="fm65-seg" data-seg="w">${[[1, 'Thin'], [2, 'Medium'], [3, 'Thick']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}</div></div>
          <div><div class="fm65-lbl">Moves</div><div class="fm65-seg" data-seg="fx">${[['none', 'Still'], ['pulse', 'Pulse'], ['shimmer', 'Shimmer']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}</div></div></div>
        <label class="fm65-glow"><input type="checkbox" class="switch" data-glow><span><b>Glow</b><small class="muted">A soft light around the frame</small></span></label>
        <div class="fm65-lbl">Corner emoji <span class="muted small">(optional)</span></div>
        <div class="fm65-emo"><input maxlength="16" placeholder="None" aria-label="Corner emoji">${['🌸', '⭐', '🦋', '👑', '🔥', '🍓', '🌙', '💀'].map(e => `<button type="button" data-emo="${e}">${e}</button>`).join('')}<button type="button" data-emo="" class="fm65-noemo">✕</button></div>
      </div>
      <div class="fm65-right"><div class="fm65-stage"><div class="fm65-card"></div></div>
        <div class="fm65-kit muted small">Want to draw one by hand? <a href="/templates/zuno-profile-frame-kit-800x1100.png" download>Download the frame kit</a> or <button type="button" class="btn-link" data-a="png">download this design as a PNG</button> to paint over, then send it in from Community.</div></div>
    </div>
    <div class="fm65-foot"><button class="btn btn-link" data-a="share">Share in Community…</button><span class="fm65-grow"></span><button class="btn btn-link" data-a="cancel">Cancel</button><button class="btn btn-primary" data-a="wear">Wear it</button></div></div>`;
  const tpl = $('.fm65-tpl', ov), card = $('.fm65-card', ov);
  tpl.innerHTML = Object.entries(FT65).map(([k, v]) => `<button type="button" class="fm65-t" data-t="${k}">${frameThumb65({ ...state.me, profileFrame: null, communityFrame: null, frameSpec: { ...defaultSpec65(k), w: 2 } }, { w: 64 })}<b>${esc(v.name)}</b></button>`).join('');
  const draw = () => {
    $$('[data-t]', tpl).forEach(b => b.classList.toggle('on', b.dataset.t === spec.t));
    for (const i of $$('[data-c]', ov)) { i.value = spec[i.dataset.c]; i.nextElementSibling.style.background = spec[i.dataset.c]; }
    for (const seg of $$('[data-seg]', ov)) $$('[data-v]', seg).forEach(b => b.classList.toggle('on', String(spec[seg.dataset.seg]) === b.dataset.v));
    $('[data-glow]', ov).checked = !!spec.glow;
    $('.fm65-emo input', ov).value = spec.e || '';
    mountCard(card, profileCard({ ...state.users[state.me.id], ...state.me, profileFrame: null, communityFrame: null, frameSpec: spec }, { size: 80 }), { source: 'panel' });
  };
  tpl.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const keep = spec.t !== b.dataset.t && spec.c1 === FT65[spec.t].c1 && spec.c2 === FT65[spec.t].c2; spec = { ...spec, t: b.dataset.t, ...(keep ? { c1: FT65[b.dataset.t].c1, c2: FT65[b.dataset.t].c2 } : {}) }; draw(); });
  $$('[data-c]', ov).forEach(i => i.addEventListener('input', () => { spec = { ...spec, [i.dataset.c]: i.value }; draw(); }));
  $('.fm65-swap', ov).addEventListener('click', () => { spec = { ...spec, c1: spec.c2, c2: spec.c1 }; draw(); });
  $$('[data-sw]', ov).forEach(b => b.addEventListener('click', () => { const [a, c] = SWATCHES65[b.dataset.sw]; spec = { ...spec, c1: a, c2: c }; draw(); }));
  $$('[data-seg]', ov).forEach(seg => seg.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; spec = { ...spec, [seg.dataset.seg]: seg.dataset.seg === 'w' ? Number(b.dataset.v) : b.dataset.v }; draw(); }));
  $('[data-glow]', ov).addEventListener('change', e => { spec = { ...spec, glow: e.target.checked }; draw(); });
  const setEmoji = v => {
    const seg = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(String(v || '').trim())].map(s => s.segment);
    const one = seg.length ? seg[seg.length - 1] : '';
    const next = { ...spec };
    if (one && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(one)) next.e = one; else delete next.e;
    spec = next; draw();
  };
  $('.fm65-emo input', ov).addEventListener('change', e => setEmoji(e.target.value));
  $$('[data-emo]', ov).forEach(b => b.addEventListener('click', () => setEmoji(b.dataset.emo)));
  $('[data-a=x]', ov).addEventListener('click', close);
  $('[data-a=cancel]', ov).addEventListener('click', close);
  $('[data-a=wear]', ov).addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Saving…';
    if (await setFrame65({ spec })) { close(); toast('Your frame is on ✨'); try { refreshFlairRows?.(); } catch {} }
    else { b.disabled = false; b.textContent = 'Wear it'; }
  });
  $('[data-a=png]', ov).addEventListener('click', async () => { const blob = await framePng65(spec); if (!blob) return toast("That couldn't be saved. Try again.", true); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `zuno-frame-${spec.t}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  $('[data-a=share]', ov).addEventListener('click', () => shareFrame65(spec));
  draw();
}
// The design as an 800×1100 PNG in the kit's layout (ready to paint over or send in).
async function framePng65(spec) {
  const svg = frameSvg65(spec, KIT65);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  try { await img.decode(); } catch { return null; }
  const c = document.createElement('canvas'); c.width = KIT65.W; c.height = KIT65.H;
  c.getContext('2d').drawImage(img, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function shareFrame65(spec) {
  const ov = document.createElement('div');
  ov.className = 'ask33';
  ov.innerHTML = `<form class="ask33-card fm65-share" role="dialog" aria-modal="true"><h3>Share in Community</h3><p class="muted small">Staff check it first. Once it's approved, anyone can find it in Community and wear it.</p>
    <input class="fm65-name" maxlength="32" placeholder="Give it a name, like “Moonlit Petals”" required>
    <label class="cm-check"><input type="checkbox" class="fm65-own"> I designed this myself in the Frame Maker or drew it by hand.</label>
    <div class="ask33-acts"><button type="button" class="btn btn-grey" data-no>Cancel</button><button class="btn btn-primary" data-ok disabled>Send it in</button></div></form>`;
  $('#layer').appendChild(ov);
  const name = $('.fm65-name', ov), own = $('.fm65-own', ov), ok = $('[data-ok]', ov);
  const sync = () => { ok.disabled = !(own.checked && name.value.trim().length >= 2); };
  name.addEventListener('input', sync); own.addEventListener('change', sync);
  $('[data-no]', ov).addEventListener('click', () => ov.remove());
  setTimeout(() => name.focus(), 30);
  $('form', ov).addEventListener('submit', async e => {
    e.preventDefault();
    ok.disabled = true; ok.textContent = 'Sending…';
    try {
      const blob = await framePng65(spec);
      if (!blob) throw new Error("That couldn't be made into a picture. Try again.");
      const res = await fetch(`/api/creations?kind=frame&own=1&name=${encodeURIComponent(name.value.trim())}`, { method: 'POST', headers: { Authorization: `Bearer ${state.token}`, 'Content-Type': 'image/png' }, body: blob });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "That couldn't be sent. Try again.");
      ov.remove();
      toast('Sent in! Staff will take a look 🎨');
    } catch (err) { toast(err.message, true); ok.disabled = false; ok.textContent = 'Send it in'; }
  });
}

// ======================= Spotify mini player, redone =======================
// The song's cover, blurred, fills the player; the title scrolls if it doesn't fit; a progress bar
// with times; and the buttons in a row underneath (they need Spotify Premium and a connection).
const SP_PATH65 = typeof BRAND_PATHS === 'object' && BRAND_PATHS.spotify ? BRAND_PATHS.spotify : '';
renderMini64 = function () {
  const panel = $('#user-panel');
  if (!panel || (typeof isPhone === 'function' && isPhone())) return;
  let box = $('#mini64');
  const live = myMusic64();
  const song = live || (mini64.paused && Date.now() - mini64.paused.at < 10 * 60e3 ? mini64.paused : null);
  if (!song) { box?.remove(); clearInterval(mini64.timer); mini64.timer = 0; panel.classList.remove('has-mini65'); return; }
  if (live) mini64.paused = null;
  const paused = !live;
  if (!box) { box = document.createElement('div'); box.id = 'mini64'; panel.before(box); }
  box.className = 'mini65' + (paused ? ' paused' : '');
  panel.classList.add('has-mini65');
  const controls = spotifyLinked64() && song.name === 'Spotify';
  const timed = !!(song.end && song.start);
  const key = `${song.details}|${song.state}|${song.art}|${paused}|${controls}|${timed}`;
  if (box.dataset.key !== key) {
    const fresh = box.dataset.song !== `${song.details}|${song.state}`;
    box.dataset.key = key; box.dataset.song = `${song.details}|${song.state}`;
    const open = song.url || (typeof listenUrl43 === 'function' ? listenUrl43(song) : '');
    const ic = (d, label, act, cls = '') => `<button type="button" class="m65-b ${cls}" data-m64="${act}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg></button>`;
    box.innerHTML = `${song.art ? `<div class="m65-bg" style="background-image:url('${esc(song.art)}')"></div>` : '<div class="m65-bg m65-bg-none"></div>'}
      <div class="m65-in${fresh ? ' m65-new' : ''}">
        <div class="m65-top">
          <a class="m65-art" ${open ? `href="${esc(open)}" target="_blank" rel="noopener noreferrer"` : ''} title="Open in Spotify">${song.art ? `<img src="${esc(song.art)}" alt="">` : '<span>♪</span>'}</a>
          <div class="m65-text"><div class="m65-title"><span title="${esc(song.details || '')}">${esc(song.details || 'Listening')}</span></div><div class="m65-artist" title="${esc(song.state || '')}">${esc(song.state || song.name || '')}</div></div>
          ${SP_PATH65 ? `<a class="m65-logo" ${open ? `href="${esc(open)}" target="_blank" rel="noopener noreferrer"` : ''} title="Open in Spotify" aria-label="Open in Spotify"><svg viewBox="0 0 24 24"><path fill="currentColor" d="${SP_PATH65}"/></svg></a>` : ''}
        </div>
        ${timed ? `<div class="m65-prog"><div class="m65-bar"><i></i></div><div class="m65-times"><span class="m65-t0">0:00</span><span class="m65-t1"></span></div></div>` : ''}
        ${controls ? `<div class="m65-ctl">${ic('M6 6h2v12H6zM9.5 12 18 6v12z', 'Previous', 'previous')}${paused ? ic('M8 5.5v13l11-6.5z', 'Play', 'play', 'm65-pp') : ic('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', 'Pause', 'pause', 'm65-pp')}${ic('M16 6h2v12h-2zM6 18l8.5-6L6 6z', 'Next', 'next')}</div>` : ''}
      </div>`;
    // A title too long for the box scrolls slowly back and forth.
    requestAnimationFrame(() => {
      const t = $('.m65-title', box), s = $('.m65-title span', box);
      if (!t || !s) return;
      const over = s.scrollWidth - t.clientWidth;
      t.classList.toggle('m65-long', over > 2);
      if (over > 2) { t.style.setProperty('--m65-over', `-${over + 8}px`); t.style.setProperty('--m65-dur', `${Math.max(6, over / 14)}s`); }
    });
  }
  const tick = () => {
    const s = $('#mini64'); if (!s || !timed) return;
    const now = paused ? (song.pausedAtMs ?? Date.now()) : Date.now();
    const len = song.end - song.start, at = Math.min(len, Math.max(0, now - song.start));
    const bar = $('.m65-bar i', s); if (bar) bar.style.width = `${(at / len * 100).toFixed(2)}%`;
    const t0 = $('.m65-t0', s), t1 = $('.m65-t1', s);
    if (t0) t0.textContent = fmt64(at); if (t1) t1.textContent = fmt64(len);
  };
  tick();
  clearInterval(mini64.timer);
  mini64.timer = paused ? 0 : setInterval(tick, 1000);
};
if (state.me) setTimeout(() => { try { $('#mini64')?.remove(); renderMini64(); } catch {} }, 600);

// ======================= your status: click the dot on your picture =======================
const STATUS65 = [['online', 'Online', ''], ['idle', 'Idle', ''], ['dnd', 'Do Not Disturb', 'You will still get messages'], ['invisible', 'Invisible', 'You will appear offline']];
function statusItems65(after) {
  const dot = s => `<span class="swatch s-${s}"></span>`;
  const cur = state.me.statusPref || state.me.status || 'online';
  return [
    ...STATUS65.map(([s, label, desc]) => ({ label: label + (cur === s ? '  ✓' : ''), icon: dot(s), desc, run: async () => { await setStatus(s); after?.(); } })),
    'sep',
    { label: state.me.customStatus || state.me.customStatusEmoji ? 'Edit Custom Status' : 'Set Custom Status', icon: `<span class="mi-ico">${uiIcon('smile')}</span>`, run: openCustomStatus },
  ];
}
// Makes the status dot on an avatar a button. `over` opens the menu over whatever is open.
function wireStatusDot65(avatarEl, { over = false, after } = {}) {
  const dot = avatarEl && $(':scope > .status-dot', avatarEl);
  if (!dot || dot.dataset.st65) return;
  dot.dataset.st65 = '1';
  dot.classList.add('st65');
  dot.setAttribute('role', 'button'); dot.tabIndex = 0;
  dot.title = 'Change your status'; dot.setAttribute('aria-label', 'Change your status');
  const open = e => {
    e.preventDefault(); e.stopPropagation();
    (over ? openMenuOver : openMenu)(dot, statusItems65(after));
    const m = $(over ? '#layer .menu.menu-over' : '#layer .menu');
    if (m) { const r = dot.getBoundingClientRect(); m.style.left = Math.min(innerWidth - m.offsetWidth - 8, r.right + 8) + 'px'; m.style.top = Math.max(8, Math.min(innerHeight - m.offsetHeight - 8, r.top - 12)) + 'px'; }
  };
  dot.addEventListener('click', open);
  dot.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') open(e); });
}
// The corner card: the status and custom-status rows go (the dot and the bubble do those now), and
// what's left is one menu.
const _renderMePop65 = renderMePop57;
renderMePop57 = function (pop, ...a) {
  const r = _renderMePop65(pop, ...a);
  for (const k of ['status', 'custom']) {
    const b = $(`[data-mp="${k}"]`, pop);
    if (!b) continue;
    const prev = b.previousElementSibling, next = b.nextElementSibling;
    if (prev?.classList.contains('mp57-sep')) prev.remove(); else if (next?.classList.contains('mp57-sep')) next.remove();
    b.remove();
  }
  const menus = $$('.mp57-menu', pop);
  if (menus.length > 1) { for (const m of menus.slice(1)) { const sep = document.createElement('div'); sep.className = 'mp57-sep'; menus[0].append(sep, ...m.children); m.remove(); } }
  wireStatusDot65($('.mp57-card .pc-head > .avatar', pop), { after: () => { const p = $('.mp57'); if (p) renderMePop57(p); } });
  return r;
};

// ======================= your own profile: the studio =======================
// On a computer your full profile opens wide: what you can change on the left (each opens its
// picker right there), your card in the middle on its own backdrop, and activity, widgets and
// comments on the right. The status buttons are gone: click the dot on your picture instead.
const look65 = u => JSON.stringify(u ? [u.displayName, u.avatar, u.bannerColor, u.profileBanner, u.profileBackground, u.profileTheme, u.decoration, u.communityDeco, u.profileEffect, u.communityEffect, u.nameBanner, u.nameStyle, u.nameColor, u.profileFrame, u.frameSpec, u.communityFrame, u.customStatus, u.customStatusEmoji, u.pronouns, u.bio] : null);
const meNow65 = () => ({ ...(state.users[state.me.id] || {}), ...state.me });
function railHtml65() {
  const me = meNow65();
  const tile = (key, inner, label, cls = '') => `<button type="button" class="me65-tile ${cls}" data-me65="${key}" title="${esc(label)}">${inner}<span class="me65-edit">${uiIcon('pencil')}</span></button>`;
  const theme = me.profileTheme ? `background:linear-gradient(160deg, ${esc(me.profileTheme.primary)}, ${esc(me.profileTheme.accent)})` : 'background:var(--input)';
  const bannerBg = me.profileBanner?.url ? `background:url('${esc(me.profileBanner.url)}') center/cover` : `background:${esc(me.bannerColor || '#0aa896')}`;
  const fx = me.communityEffect ? `<img src="${esc(me.communityEffect.url)}" alt="">` : me.profileEffect && typeof profileEffectHtml === 'function' ? profileEffectHtml(me.profileEffect) : '<span class="me65-none">✦<small>No effect</small></span>';
  const nameAttrs = typeof nameStyleAttrs === 'function' && me.nameStyle ? nameStyleAttrs(me) : me.nameColor ? ` style="color:${esc(me.nameColor)}"` : '';
  return `<div class="me65-rail-head"><b>My Profile</b><button type="button" class="me65-settings" data-me65="settings" title="All profile settings">${uiIcon('gear')}</button></div>
    <div class="me65-rail-scroll">
      <section><h6>Name Banner</h6>${tile('banner', `<span class="me65-nb">${typeof nbHtml === 'function' ? nbHtml(me) : esc(me.displayName)}</span>`, 'Change your name banner', 'wide')}</section>
      <section><h6>Avatar & Decoration</h6><div class="me65-two">${tile('avatar', `<span class="me65-av">${avatar({ ...me, decoration: null, communityDeco: null }, 64)}</span>`, 'Change your picture')}${tile('decoration', `<span class="me65-av">${avatar(me, 64)}</span>`, 'Change your avatar decoration')}</div></section>
      <section><h6>Name Style</h6>${tile('name', `<span class="me65-name"${nameAttrs}>${esc(me.displayName)}</span>`, 'Change how your name looks', 'wide')}</section>
      <section><h6>Theme & Banner</h6><div class="me65-two">${tile('theme', `<span class="me65-theme" style="${theme}">${me.profileTheme ? '' : '<small>No theme</small>'}</span>`, 'Change your profile colors')}${tile('bannerimg', `<span class="me65-ban" style="${bannerBg}"></span>`, 'Change your banner')}</div></section>
      <section><h6>Profile Effect & Frame</h6><div class="me65-two">${tile('effect', `<span class="me65-fx">${fx}</span>`, 'Change your profile effect')}${tile('frame', frameThumb65(me, { w: 50 }), 'Change your profile frame', 'me65-frame-tile')}</div></section>
      <button type="button" class="me65-maker" data-me65="maker"><span>${uiIcon('sparkles')}</span><span><b>Frame Maker</b><small>Design your own frame</small></span></button>
    </div>`;
}
function goSettings65(anchor) {
  closeLayer();
  openSettings('profile');
  if (!anchor) return;
  let n = 0;
  const find = () => { const el = $(anchor); if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('me65-flash'); setTimeout(() => el.classList.remove('me65-flash'), 1600); } else if (++n < 20) setTimeout(find, 100); };
  setTimeout(find, 150);
}
function wireRail65(rail) {
  rail.addEventListener('click', e => {
    const b = e.target.closest('[data-me65]');
    if (!b) return;
    const k = b.dataset.me65;
    if (typeof flairUpdate !== 'undefined') flairUpdate = null; // Settings isn't open; nothing there to redraw
    if (k === 'banner' || k === 'decoration' || k === 'effect' || k === 'frame') return openFlairPicker(k);
    if (k === 'maker') return openFrameMaker65();
    if (k === 'avatar') return quickChangeAvatar();
    if (k === 'name') return goSettings65('#ns-editor');
    if (k === 'theme' || k === 'bannerimg') return goSettings65('#pf-looks');
    if (k === 'settings') return goSettings65();
  });
}
let studio65 = null; // { modal, look }
function makeStudio65(modal) {
  if (!modal?.isConnected || modal.classList.contains('me65') || modal.classList.contains('pc-compact')) return;
  const card = $(':scope > .pcard', modal);
  if (!card) return;
  modal.classList.add('me65');
  modal.closest('.overlay')?.classList.add('me65-ov');
  const me = meNow65();
  // The middle: a backdrop made from your banner (or colors), with the card on top.
  const stage = document.createElement('div');
  stage.className = 'me65-stage';
  const bgImg = me.profileBackground?.type !== 'video' && me.profileBackground?.url || me.profileBanner?.url;
  stage.innerHTML = `<div class="me65-backdrop"${bgImg ? ` style="background-image:url('${esc(bgImg)}')"` : ` style="--b1:${esc(me.profileTheme?.primary || me.bannerColor || '#0aa896')};--b2:${esc(me.profileTheme?.accent || '#1b1e2b')}"`}></div><div class="me65-scroll"></div>`;
  card.before(stage);
  $('.me65-scroll', stage).appendChild(card);
  // The card doesn't scroll by itself here, so a frame laid over it from outside goes back on it.
  frameWatch65.get(card)?.disconnect();
  for (const f of $$(':scope > .pf65-frame.pf65-over', modal)) { f.classList.remove('pf65-over'); f.removeAttribute('style'); f.setAttribute('style', f.dataset.st || ''); card.appendChild(f); }
  const rail = document.createElement('aside');
  rail.className = 'me65-rail';
  rail.innerHTML = railHtml65();
  modal.prepend(rail);
  wireRail65(rail);
  requestAnimationFrame(() => { try { anchorFrames65(stage); } catch {} });
  studio65 = { modal, look: look65(meNow65()) };
}
// Your card anywhere it opens: the dot sets your status, the bubble your custom status.
function ownCard65(modal) {
  const card = modal && ($(':scope > .pcard', modal) || $('.me65-scroll > .pcard', modal));
  if (!card) return;
  const head = $('.pc-head', card), av = head && $(':scope > .avatar', head);
  wireStatusDot65(av, { over: true, after: () => { const d = $('.pc-head > .avatar > .status-dot', card); if (d) d.className = d.className.replace(/\bs-\S+/, 's-' + (state.me.status || 'online')); } });
  if (head && !$('.me65-bubble', head)) {
    const me = meNow65();
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'me65-bubble' + (me.customStatus || me.customStatusEmoji ? '' : ' empty');
    b.innerHTML = me.customStatus || me.customStatusEmoji ? `${me.customStatusEmoji ? `<span>${esc(me.customStatusEmoji)}</span>` : ''}<span class="me65-btext">${esc(me.customStatus || '')}</span>` : '<span class="me65-btext">+ Set a status</span>';
    b.addEventListener('click', () => openCustomStatus());
    head.appendChild(b);
  }
}
const _openProfile65 = openProfile;
openProfile = async function (id, ...rest) {
  const r = await _openProfile65(id, ...rest);
  if (id !== state.me?.id) return r;
  const modal = $('#layer .overlay:last-child .modal') || $('#layer .modal');
  if (!modal || !$(':scope > .pcard', modal)) return r;
  ownCard65(modal);
  if (!(typeof isPhone === 'function' && isPhone())) {
    // The studio is for the full profile; the small pop-up stays small until "View full profile".
    const check = () => { if (modal.dataset.c38 && !modal.classList.contains('pc-compact')) { mo.disconnect(); makeStudio65(modal); } };
    const mo = new MutationObserver(check);
    mo.observe(modal, { attributes: true, attributeFilter: ['class'] });
    setTimeout(check, 0); setTimeout(check, 200);
    setTimeout(() => mo.disconnect(), 60e3);
  }
  return r;
};
// When something on your profile changes (a picker, the Frame Maker, another device), the studio
// opens again in place on the same tab.
let studioT65 = null;
function refreshStudio65() {
  const s = studio65;
  if (!s?.modal?.isConnected) { studio65 = null; return; }
  const now = look65(meNow65());
  if (now === s.look) return;
  if ($('.fp-overlay, .fm65-ov, .ask33', $('#layer'))) { clearTimeout(studioT65); studioT65 = setTimeout(refreshStudio65, 400); return; }
  s.look = now;
  const tab = $('.pf43-tabs .on', s.modal)?.dataset.tab43;
  Promise.resolve(openFullProfile43(state.me.id)).then(() => setTimeout(() => {
    const m2 = $('#layer .modal.me65') || $('#layer .modal');
    if (!m2) return;
    m2.style.animation = 'none'; m2.closest('.overlay')?.style.setProperty('animation', 'none');
    if (tab) $(`[data-tab43="${tab}"]`, m2)?.click();
  }, 60));
}
const _renderUserPanel65 = renderUserPanel;
renderUserPanel = function (...a) {
  const r = _renderUserPanel65(...a);
  if (studio65) { clearTimeout(studioT65); studioT65 = setTimeout(refreshStudio65, 250); }
  return r;
};
const _onUser65 = onUser;
onUser = function (u, ...a) {
  const r = _onUser65(u, ...a);
  if (studio65 && u?.id === state.me?.id) { clearTimeout(studioT65); studioT65 = setTimeout(refreshStudio65, 250); }
  return r;
};

// ======================= activity pictures stay inside their box =======================
// A picture that failed to load is swapped for an icon (0.47); the icon now takes the picture's
// exact size and place, so it can't spill out of the activity.
document.addEventListener('error', e => {
  const el = e.target;
  if (!(el instanceof HTMLImageElement) || !el.matches('.am44-art img, .pf43-game img')) return;
  requestAnimationFrame(() => { for (const ph of $$('.am44-art > .art-ph47, .pf43-game > .art-ph47')) ph.classList.add('ph65'); });
}, true);
