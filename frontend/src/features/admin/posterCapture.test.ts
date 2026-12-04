// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { capturePoster, sampleTones } from './posterCapture'

const ID = '01JD3X5W8E2R7T9Y4V6H0Q1P2A'

/** An RGBA frame whose top, middle and bottom thirds are the given colours. */
function frame(width: number, height: number, [top, middle, bottom]: [number[], number[], number[]]) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const c = y < height / 3 ? top : y < (2 * height) / 3 ? middle : bottom
    for (let x = 0; x < width; x++) data.set([...c, 255], (y * width + x) * 4)
  }
  return data
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('sampleTones', () => {
  it('averages the top, middle and bottom thirds into #rrggbb', () => {
    const tones = sampleTones(frame(64, 36, [[255, 0, 0], [0, 128, 255], [17, 34, 51]]), 64, 36)
    expect(tones).toEqual(['#ff0000', '#0080ff', '#112233'])
  })

  it('works on a frame only a few pixels tall, and refuses something that is not a frame', () => {
    expect(sampleTones(frame(4, 1, [[9, 9, 9], [9, 9, 9], [9, 9, 9]]), 4, 1)).toEqual(['#090909', '#090909', '#090909'])
    expect(() => sampleTones(new Uint8ClampedArray(8), 4, 4)).toThrow()
  })
})

/** The video element capturePoster makes: loads (or fails) when its src is set, reporting a 64x36 frame. */
function stubVideo(outcome: 'loads' | 'fails') {
  const create = document.createElement.bind(document)
  const made: HTMLVideoElement[] = []
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
    const el = create(tag)
    if (tag === 'video') {
      made.push(el as HTMLVideoElement)
      Object.defineProperty(el, 'videoWidth', { value: 64 })
      Object.defineProperty(el, 'videoHeight', { value: 36 })
      vi.spyOn(el as HTMLVideoElement, 'load').mockImplementation(() => undefined)
      let src = ''
      Object.defineProperty(el, 'src', {
        get: () => src,
        set: (value: string) => {
          src = value
          queueMicrotask(() => el.dispatchEvent(new Event(outcome === 'loads' ? 'loadeddata' : 'error')))
        },
      })
    }
    return el
  }) as typeof document.createElement)
  return made
}

/** A 2D context drawing the given frame, and toBlob giving JPEGs of the given sizes, one per call. */
function stubCanvas(sizes: number[]) {
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
    getImageData: () => ({ data: frame(64, 36, [[240, 220, 200], [30, 30, 30], [0, 0, 0]]) }),
  } as never)
  const qualities: number[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb, type, quality) {
    qualities.push(quality as number)
    cb(new Blob([new Uint8Array(sizes.shift() ?? 10)], { type: type ?? 'image/png' }))
  })
  return { drawImage, qualities }
}

describe('capturePoster', () => {
  it('draws the first frame of our own video URL (no blob:), as a JPEG, with its tones', async () => {
    const videos = stubVideo('loads')
    const { drawImage } = stubCanvas([50_000])
    const { poster, tones } = await capturePoster(ID)
    expect(drawImage).toHaveBeenCalledWith(videos[0], 0, 0, 64, 36)
    expect(poster.type).toBe('image/jpeg')
    expect(tones).toEqual(['#f0dcc8', '#1e1e1e', '#000000'])
    expect(videos[0]!.muted).toBe(true)
  })

  it('reads the video from /api/media/{id}/video', async () => {
    const videos = stubVideo('loads')
    stubCanvas([50_000])
    const seen: string[] = []
    const promise = capturePoster(ID)
    seen.push(videos[0]!.src)
    await promise
    expect(seen).toEqual([`/api/media/${ID}/video`])
  })

  it('lowers the quality until the poster fits under the upload limit', async () => {
    stubVideo('loads')
    const { qualities } = stubCanvas([2_000_000, 1_000_000, 300_000])
    const { poster } = await capturePoster(ID)
    expect(poster.size).toBe(300_000)
    expect(qualities).toEqual([0.85, 0.7, 0.5])
  })

  it('fails in words when the browser cannot read the video', async () => {
    stubVideo('fails')
    stubCanvas([50_000])
    await expect(capturePoster(ID)).rejects.toThrow('could not read the video')
  })
})
