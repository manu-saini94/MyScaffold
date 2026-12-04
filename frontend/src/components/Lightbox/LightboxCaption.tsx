import type { LightboxSlide } from './slides'
import styles from './Lightbox.module.scss'

/**
 * A photo's caption in the viewer: its title over its note and details, one centred block at the foot of the photo.
 * yarl's own captions put the title at the top left and the details at the bottom; this keeps them together.
 */
export function LightboxCaption({ slide }: { slide: Pick<LightboxSlide, 'title' | 'description'> }) {
  if (!slide.title && !slide.description) return null
  return (
    <div className={styles.caption}>
      {slide.title && (
        <p role="heading" aria-level={2} className={styles.captionTitle}>
          {slide.title}
        </p>
      )}
      {slide.description && <p className={styles.captionText}>{slide.description}</p>}
    </div>
  )
}
