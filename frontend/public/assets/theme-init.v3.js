// Pre-paint theme layers (classic script, runs before the app bundle). An external file because the CSP is
// script-src 'self' with no inline scripts. Served from /assets with a one-year immutable cache:
// bump the file name (v4, v5...) whenever this changes, and update index.html. Never reuse an old name.
// Mirrors src/themes/layers.ts (same keys and rules); the app then writes the colour tokens.
// One site theme: only the mode (light/dark) and the hidden midnight flag. A saved palette is ignored.
try {
  var s = localStorage, root = document.documentElement;
  var m = s.getItem('our-story-mode');
  var legacy = s.getItem('our-story-theme'); // Phase 0-8: 'rose' (auto-saved, ignored) or 'cinema' (chose dark)
  if (m !== 'light' && m !== 'dark' && legacy === 'cinema') m = 'dark';
  if (m !== 'light' && m !== 'dark') m = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.mode = m;
  if (s.getItem('our-story-midnight') === 'true') root.dataset.midnight = 'true';
} catch (e) {}
