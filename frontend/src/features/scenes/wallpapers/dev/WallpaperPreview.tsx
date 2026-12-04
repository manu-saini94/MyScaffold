import { useMemo } from 'react'
import type { Mode } from '../../../../themes/registry'
import worldStyles from '../../../world/World.module.scss'
import type { WallpaperId } from '../catalog'
import { LiveWallpaper } from '../LiveWallpaper'
import styles from './preview.module.scss'

const PHOTO_COUNT = 9
const PALETTE = ['#c97b63', '#6b8fb3', '#9fb37a', '#d4a24c', '#8a6fb0', '#5aa6a0']
// landscape, portrait and square, like a real chapter
const SHAPES: readonly [number, number][] = [
  [1200, 900],
  [900, 1200],
  [1000, 1000],
]

/** A photo-like bitmap drawn in the browser (gradient, shapes, grain): no file, no request. Null without a canvas. */
function samplePhoto(n: number): string | null {
  const [w, h] = SHAPES[n % SHAPES.length]!
  const canvas = document.createElement('canvas')
  canvas.width = w / 4
  canvas.height = h / 4
  const g = canvas.getContext('2d')
  if (!g) return null
  const sky = g.createLinearGradient(0, 0, canvas.width, canvas.height)
  sky.addColorStop(0, PALETTE[n % 6]!)
  sky.addColorStop(1, PALETTE[(n + 2) % 6]!)
  g.fillStyle = sky
  g.fillRect(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.55
    g.fillStyle = PALETTE[(i + n) % 6]!
    g.beginPath()
    g.arc(((i * 97 + n * 31) % 300) * (canvas.width / 300), ((i * 53 + n * 17) % 300) * (canvas.height / 300), 8 + (i % 5) * 7, 0, Math.PI * 2)
    g.fill()
  }
  return canvas.toDataURL('image/jpeg', 0.8)
}

interface WallpaperPreviewProps {
  id: WallpaperId
  mode: Mode
}

/**
 * Dev only: a mocked chapter (title, words, a gallery of generated photos with captions) over a live wallpaper, as a
 * chapter will sit over it in Phase 2b. Drawn by dev/preview.html for the Playwright screenshots; no app route.
 */
export function WallpaperPreview({ id, mode }: WallpaperPreviewProps) {
  const photos = useMemo(() => Array.from({ length: PHOTO_COUNT }, (_, i) => samplePhoto(i)), [])
  return (
    <div className={styles.page}>
      <LiveWallpaper id={id} mode={mode} />
      <main className={styles.content} data-part="content">
        <header className={worldStyles.head}>
          <h1 className={worldStyles.title}>A sample chapter</h1>
          <p className={worldStyles.sub}>A sample tagline for the chapter, as long as a real one.</p>
        </header>
        <p className={styles.lead}>
          The words of a chapter read like this over the wallpaper, <span className={styles.muted}>with a quieter line beside them</span>.
        </p>
        <div className={styles.gallery}>
          {photos.map((src, i) => {
            const [w, h] = SHAPES[i % SHAPES.length]!
            return (
              <figure key={i} className={styles.photo}>
                {src ? <img src={src} width={w} height={h} alt="" /> : <div className={styles.blank} style={{ aspectRatio: `${w} / ${h}` }} />}
                <figcaption>Sample caption {i + 1}</figcaption>
              </figure>
            )
          })}
        </div>
      </main>
    </div>
  )
}
