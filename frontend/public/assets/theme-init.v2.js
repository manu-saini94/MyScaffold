// Pre-paint theme layers (classic script, runs before the app bundle). An external file because the CSP is
// script-src 'self' with no inline scripts. Served from /assets with a one-year immutable cache:
// bump the file name (v3, v4...) whenever this changes, and update index.html.
// Mirrors src/themes/layers.ts (same keys and rules); the app then writes the colour tokens.
try {
  var s = localStorage, root = document.documentElement;
  var p = s.getItem('our-story-palette'), m = s.getItem('our-story-mode'), d = s.getItem('our-story-palette-default');
  var legacy = s.getItem('our-story-theme'); // Phase 0-8: 'rose' = rose light, 'cinema' = rose dark
  var ok = function (v) { return v === 'royal' || v === 'love' || v === 'rose'; };
  // 'rose' was saved automatically as the old default, so it is ignored; 'cinema' was a real choice of dark mode.
  if (m !== 'light' && m !== 'dark' && legacy === 'cinema') m = 'dark';
  if (m !== 'light' && m !== 'dark') m = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.palette = s.getItem('our-story-midnight') === 'true' ? 'midnight' : ok(p) ? p : ok(d) ? d : 'royal';
  root.dataset.mode = m;
} catch (e) {}
