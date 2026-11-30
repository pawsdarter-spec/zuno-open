'use strict';
// Zuno 0.65: profile frames you design yourself (from a template, in the Frame Maker), next to the
// built-in frames and the ones people send in to Community (see zuno30.js, kind "frame").
// Only one frame is worn at a time: picking one takes the others off.

module.exports = function (z) {
  const { hooks, fail } = z;
  // Template names the app knows how to draw. Anything else is refused.
  const TEMPLATES = new Set(['glow', 'double', 'brackets', 'petals', 'stars', 'hearts', 'thorns', 'pixel', 'lace']);
  const FX = new Set(['none', 'pulse', 'shimmer']);
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const oneEmoji = v => {
    const t = String(v || '').trim();
    if (!t) return '';
    return [...segmenter.segment(t)].length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(t) && t.length <= 16 ? t : null;
  };
  function cleanSpec(s) {
    if (s === null) return null;
    if (!s || typeof s !== 'object' || Array.isArray(s)) fail(400, 'That frame design is incomplete.');
    if (!TEMPLATES.has(s.t)) fail(400, 'Pick a frame template.');
    if (!hex(s.c1) || !hex(s.c2)) fail(400, 'Frame colors must be hex colors.');
    const w = Number(s.w);
    if (![1, 2, 3].includes(w)) fail(400, 'Pick a thin, medium or thick frame.');
    const fx = s.fx == null ? 'none' : String(s.fx);
    if (!FX.has(fx)) fail(400, 'Unknown frame animation.');
    const e = oneEmoji(s.e);
    if (e === null) fail(400, 'Use one emoji for the frame corners.');
    return { t: s.t, c1: s.c1.toLowerCase(), c2: s.c2.toLowerCase(), w, glow: !!s.glow, fx, ...(e ? { e } : {}) };
  }

  hooks.patchMe.push((me, body) => {
    if ('frameSpec' in body) {
      me.frameSpec = cleanSpec(body.frameSpec);
      if (me.frameSpec) { me.profileFrame = null; delete me.cframe; }
    }
    // A built-in frame takes the others off (zuno54.js sets profileFrame before this runs).
    if ('profileFrame' in body && me.profileFrame) { me.frameSpec = null; delete me.cframe; }
  });
  hooks.publicUser.push(u => ({ frameSpec: u.frameSpec && TEMPLATES.has(u.frameSpec.t) ? u.frameSpec : null }));
};
module.exports.TEMPLATES = ['glow', 'double', 'brackets', 'petals', 'stars', 'hearts', 'thorns', 'pixel', 'lace'];
