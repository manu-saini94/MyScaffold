import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { WallpaperArtProps } from './art/define'
import { WALLPAPER_IDS, type WallpaperId } from './catalog'

type ArtModule = Promise<{ default: ComponentType<WallpaperArtProps> }>

/** Each wallpaper's art is its own chunk: one dynamic import per id. */
export const WALLPAPER_LOADERS: Record<WallpaperId, () => ArtModule> = {
  'rose-garden': () => import('./art/rose-garden'),
  'blush-peony': () => import('./art/blush-peony'),
  'sakura-spring': () => import('./art/sakura-spring'),
  'lavender-field': () => import('./art/lavender-field'),
  'golden-marigold': () => import('./art/golden-marigold'),
  'jasmine-night': () => import('./art/jasmine-night'),
  'autumn-maple': () => import('./art/autumn-maple'),
  'winter-rose': () => import('./art/winter-rose'),
  'starry-vines': () => import('./art/starry-vines'),
  'lantern-festival': () => import('./art/lantern-festival'),
  'ocean-bloom': () => import('./art/ocean-bloom'),
  'love-letters': () => import('./art/love-letters'),
  'sunflower-meadow': () => import('./art/sunflower-meadow'),
  'lotus-pond': () => import('./art/lotus-pond'),
  'moonlit-lilies': () => import('./art/moonlit-lilies'),
}

/** The lazy component per id; it asks its loader only when first drawn. */
export const WALLPAPER_ART: Readonly<Record<WallpaperId, LazyExoticComponent<ComponentType<WallpaperArtProps>>>> = Object.fromEntries(
  WALLPAPER_IDS.map((id) => [id, lazy(() => WALLPAPER_LOADERS[id]())]),
) as Record<WallpaperId, LazyExoticComponent<ComponentType<WallpaperArtProps>>>
