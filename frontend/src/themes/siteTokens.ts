import type { TokenSet } from './tokens'

/**
 * Tokens derived from each set's own tokens, so every set and mode gets them consistently. Asked for by the Phase B
 * colour audit. A custom property resolves its var()s where it is declared, so a scope that redefines the tokens these
 * read must redeclare these too (features/scenes/theme/cssFromTheme.ts does).
 */
export const DERIVED_TOKENS = {
  // muted text on paper (notes, dates on polaroids/postcards/letters)
  'paper-ink-muted': 'color-mix(in srgb, var(--paper-ink) 72%, var(--paper))',
  // a warm shaded paper (envelope pocket, folded edges)
  'paper-shade': 'color-mix(in srgb, var(--paper) 86%, var(--accent) 14%)',
  // washi tape: stays light and translucent in both modes
  tape: 'color-mix(in srgb, color-mix(in srgb, var(--accent-2) 40%, white) 82%, transparent)',
  // bright gold that reads on night surfaces (stars, story titles) even in light mode
  'night-gold': 'color-mix(in srgb, var(--night-ink) 55%, var(--gold) 45%)',
  // near-opaque backdrop for photo viewing (lightbox)
  'scrim-strong': 'color-mix(in srgb, var(--night) 94%, transparent)',
} as const

// The ONE site colour scheme (the royal look): ivory, navy, teal and rose red by day; midnight navy by night. Plus the
// hidden midnight egg. Colours that carry text are hex so the contrast test can read them; everything else may be any
// CSS value.

const SITE_LIGHT: TokenSet = {
  scheme: 'light',
  tokens: {
    ...DERIVED_TOKENS,
    bg: '#fbf8f1',
    'bg-2': '#f3eee3',
    'bg-wash':
      'radial-gradient(70% 50% at 100% -10%, rgba(15, 124, 122, 0.09), transparent 70%), radial-gradient(60% 45% at 0% 110%, rgba(176, 24, 61, 0.07), transparent 70%)',
    surface: '#ffffff',
    'surface-glass': 'rgba(255, 253, 248, 0.78)',
    text: '#12224a',
    'text-muted': '#3f5170',
    'text-on-accent': '#ffffff',
    accent: '#b0183d',
    'accent-2': '#0f7c7a',
    'accent-3': '#1e3a8a',
    gold: '#b08a2e',
    'gold-1': '#7a5a12',
    'gold-2': '#b08a2e',
    'gold-3': '#e9d18a',
    'gold-4': '#94731f',
    'gold-glow': 'rgba(176, 138, 46, 0.35)',
    'gold-gradient':
      'linear-gradient(100deg, #7a5a12 0%, #94731f 34%, #b08a2e 50%, #94731f 66%, #7a5a12 100%)',
    'display-gradient':
      'linear-gradient(100deg, #12224a 0%, #1f4f7a 32%, #0f7c7a 50%, #1f4f7a 68%, #12224a 100%)',
    'romance-1': '#b0183d',
    'romance-2': '#0f7c7a',
    line: 'rgba(18, 34, 74, 0.14)',
    'line-strong': 'rgba(18, 34, 74, 0.32)',
    shadow: '0 1px 2px rgba(18, 34, 74, 0.08), 0 10px 30px -8px rgba(18, 34, 74, 0.18)',
    'shadow-lift': '0 2px 4px rgba(18, 34, 74, 0.1), 0 24px 48px -12px rgba(176, 24, 61, 0.26)',
    glow: 'rgba(15, 124, 122, 0.24)',
    focus: '#0f7c7a',
    overlay: 'rgba(18, 34, 74, 0.06)',
    scrim: 'rgba(10, 18, 40, 0.62)',
    paper: '#fffaf0',
    'paper-ink': '#1d2b4f',
    'paper-line': 'rgba(29, 43, 79, 0.16)',
    night: '#0b1430',
    'night-2': '#13214a',
    'night-ink': '#f1ead8',
    danger: '#b3261e',
    success: '#1b7a3d',
    'leaf-line': 'rgba(30, 90, 70, 0.6)',
    'decor-opacity': '1',
  },
}

const SITE_DARK: TokenSet = {
  scheme: 'dark',
  tokens: {
    ...DERIVED_TOKENS,
    bg: '#0a1228',
    'bg-2': '#070d1e',
    'bg-wash':
      'radial-gradient(70% 50% at 50% -10%, rgba(47, 209, 197, 0.16), transparent 70%), radial-gradient(60% 45% at 50% 115%, rgba(239, 74, 100, 0.12), transparent 70%)',
    surface: '#121d3b',
    'surface-glass': 'rgba(14, 24, 50, 0.68)',
    text: '#eef2f8',
    'text-muted': '#a9b6cf',
    'text-on-accent': '#0a1228',
    accent: '#ef4a64',
    'accent-2': '#2fd1c5',
    'accent-3': '#7aa2ff',
    gold: '#e3c26b',
    'gold-1': '#c9962c',
    'gold-2': '#e3c26b',
    'gold-3': '#fff1c4',
    'gold-4': '#d4ad4e',
    'gold-glow': 'rgba(227, 194, 107, 0.45)',
    'gold-gradient':
      'linear-gradient(100deg, #c9962c 0%, #e3c26b 34%, #fff1c4 50%, #e3c26b 66%, #d4ad4e 100%)',
    'display-gradient':
      'linear-gradient(100deg, #cfe2ff 0%, #7fe3da 34%, #ffffff 50%, #7fe3da 66%, #cfe2ff 100%)',
    'romance-1': '#ef4a64',
    'romance-2': '#2fd1c5',
    line: 'rgba(220, 232, 255, 0.14)',
    'line-strong': 'rgba(220, 232, 255, 0.3)',
    shadow: '0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 18px 40px -12px rgba(0, 0, 0, 0.8)',
    'shadow-lift':
      '0 0 0 1px rgba(47, 209, 197, 0.4), 0 0 34px -4px rgba(47, 209, 197, 0.38), 0 24px 50px -10px rgba(0, 0, 0, 0.85)',
    glow: 'rgba(47, 209, 197, 0.38)',
    focus: '#2fd1c5',
    overlay: 'rgba(255, 255, 255, 0.06)',
    scrim: 'rgba(2, 5, 14, 0.72)',
    paper: '#1c2644',
    'paper-ink': '#ece5d3',
    'paper-line': 'rgba(236, 229, 211, 0.18)',
    night: '#050a1a',
    'night-2': '#0d1836',
    'night-ink': '#f1ead8',
    danger: '#ff6b6b',
    success: '#4cd38a',
    'leaf-line': 'rgba(120, 200, 170, 0.45)',
    'decor-opacity': '0.8',
  },
}

// Konami egg: deep indigo night with starlight-gold text. It is always night, so both modes share one set.
const MIDNIGHT_NIGHT: TokenSet = {
  scheme: 'dark',
  tokens: {
    ...DERIVED_TOKENS,
    bg: '#0c0e2a',
    'bg-2': '#080a1f',
    'bg-wash': [
      'radial-gradient(1.5px 1.5px at 12% 18%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(1px 1px at 27% 64%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(1.5px 1.5px at 41% 32%, #f6e3a6 50%, transparent 51%)',
      'radial-gradient(1px 1px at 58% 12%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(2px 2px at 69% 48%, #f6e3a6 50%, transparent 51%)',
      'radial-gradient(1px 1px at 83% 26%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(1.5px 1.5px at 91% 72%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(1px 1px at 7% 86%, #f6e3a6 50%, transparent 51%)',
      'radial-gradient(1px 1px at 49% 90%, #fff8dc 50%, transparent 51%)',
      'radial-gradient(40% 30% at 85% 8%, rgba(246, 227, 166, 0.14), transparent 70%)',
      'radial-gradient(90% 70% at 50% 110%, rgba(90, 70, 190, 0.35), transparent 70%)',
    ].join(', '),
    surface: '#161a44',
    'surface-glass': 'rgba(22, 26, 68, 0.62)',
    text: '#f2dc9b',
    'text-muted': '#cdb877',
    'text-on-accent': '#0c0e2a',
    accent: '#ff7a9c',
    'accent-2': '#ffb4c6',
    'accent-3': '#a9a4ff',
    gold: '#f6e3a6',
    'gold-1': '#d9b45a',
    'gold-2': '#f6e3a6',
    'gold-3': '#fffbe8',
    'gold-4': '#e6c56f',
    'gold-glow': 'rgba(255, 236, 170, 0.55)',
    'gold-gradient':
      'linear-gradient(100deg, #d9b45a 0%, #f6e3a6 34%, #fffbe8 50%, #f6e3a6 66%, #e6c56f 100%)',
    'display-gradient':
      'linear-gradient(100deg, #d9b45a 0%, #f6e3a6 34%, #fffbe8 50%, #f6e3a6 66%, #e6c56f 100%)',
    'romance-1': '#ff7a9c',
    'romance-2': '#f6e3a6',
    line: 'rgba(242, 220, 155, 0.18)',
    'line-strong': 'rgba(242, 220, 155, 0.34)',
    shadow: '0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 18px 40px -12px rgba(0, 0, 0, 0.8)',
    'shadow-lift':
      '0 0 0 1px rgba(255, 122, 156, 0.4), 0 0 34px -4px rgba(255, 122, 156, 0.32), 0 24px 50px -10px rgba(0, 0, 0, 0.85)',
    glow: 'rgba(255, 122, 156, 0.32)',
    focus: '#ffb4c6',
    overlay: 'rgba(255, 255, 255, 0.05)',
    scrim: 'rgba(4, 5, 18, 0.74)',
    paper: '#1d2150',
    'paper-ink': '#f6e8bf',
    'paper-line': 'rgba(242, 220, 155, 0.18)',
    night: '#080a1f',
    'night-2': '#161a44',
    'night-ink': '#f2dc9b',
    danger: '#ff8080',
    success: '#7fe0a8',
    'leaf-line': 'rgba(160, 200, 170, 0.45)',
    'decor-opacity': '0.55',
  },
}

export const SITE_TOKENS = { light: SITE_LIGHT, dark: SITE_DARK } as const

export const MIDNIGHT_TOKENS = { light: MIDNIGHT_NIGHT, dark: MIDNIGHT_NIGHT } as const
