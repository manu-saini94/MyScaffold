// Dev-only entry for dev/preview.html (not part of the app build): ?id=<wallpaper>&mode=light|dark
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/great-vibes/latin-400.css'
import '@fontsource/alex-brush/latin-400.css'
import '../../../../styles/global.scss'
import { applyTokens } from '../../../../themes/applyTokens'
import { isMode, SITE_THEME } from '../../../../themes/registry'
import { isWallpaperId } from '../catalog'
import { WallpaperPreview } from './WallpaperPreview'

const query = new URLSearchParams(location.search)
const asked = query.get('id')
const id = isWallpaperId(asked) ? asked : 'rose-garden'
const askedMode = query.get('mode')
const mode = isMode(askedMode) ? askedMode : 'light'

applyTokens(document.documentElement, SITE_THEME.tokens[mode], SITE_THEME.fonts)
document.documentElement.dataset.mode = mode

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WallpaperPreview id={id} mode={mode} />
  </StrictMode>,
)
