import YarlLightbox from 'yet-another-react-lightbox'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import 'yet-another-react-lightbox/styles.css'
import { useSceneLook } from '../../features/scenes/theme/sceneLook'
import type { LightboxProps } from './Lightbox'
import { LightboxCaption } from './LightboxCaption'
import type { LightboxSlide } from './slides'
import styles from './Lightbox.module.scss'

// Only ever loaded through the lazy wrapper: yarl, its plugins and CSS stay out of the initial chunk. yarl portals to
// <body>; inside a themed chapter its root carries the chapter's look, so the captions and controls follow the theme.
// The caption is our own slide footer (LightboxCaption): title and details centred together under the photo.
export default function LightboxImpl({ slides, index, onClose, onView }: Omit<LightboxProps, 'open'>) {
  const look = useSceneLook()
  return (
    <YarlLightbox
      open
      {...(look ? { portal: { container: look } } : {})}
      className={styles.lightbox}
      slides={slides}
      index={index}
      close={onClose}
      on={{ view: ({ index: i }) => onView?.(i) }}
      plugins={[Zoom]}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      render={{ slideFooter: ({ slide }) => <LightboxCaption slide={slide as LightboxSlide} /> }}
      controller={{ closeOnBackdropClick: true, closeOnPullDown: true }}
      carousel={{ finite: slides.length < 3, preload: 2 }}
    />
  )
}
