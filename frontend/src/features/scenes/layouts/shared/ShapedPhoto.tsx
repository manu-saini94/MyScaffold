import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import type { MediaRef } from '../../../../types/api'
import { aspectOf } from './fit'
import styles from './ShapedPhoto.module.scss'

interface Props {
  media: MediaRef
  alt: string
  sizes: string
  priority?: boolean
  /** CSS width of the box; its height follows from the photo's own shape. */
  width?: string
}

/** A box with the photo's own shape: nothing is cut off and no bars show around it. */
export function ShapedPhoto({ media, alt, sizes, priority, width = '100%' }: Props) {
  return (
    <span className={styles.shape} style={{ aspectRatio: String(aspectOf(media)), width }}>
      <ProgressiveImage media={media} alt={alt} sizes={sizes} priority={priority} className={styles.fill} />
    </span>
  )
}
