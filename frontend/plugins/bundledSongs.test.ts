import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { bundledSongs, collectSongs, musicMiddleware, songLabel, songSlug, VIRTUAL_ID } from './bundledSongs'

const dirs: string[] = []
function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'songs-'))
  dirs.push(dir)
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body)
  return dir
}
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
})

describe('songSlug', () => {
  it('lower-cases, turns runs of other characters into one hyphen and trims them', () => {
    expect(songSlug('Ed Patrick - Eyes On YOu.mp3')).toBe('ed-patrick-eyes-on-you.mp3')
    expect(songSlug('kadhalar_dhinam_bgm (1).mp3')).toBe('kadhalar-dhinam-bgm-1.mp3')
    expect(songSlug('  Lord Huron - The Night We Met!.MP3')).toBe('lord-huron-the-night-we-met.mp3')
    expect(songSlug('Café Ünïcode.m4a')).toBe('cafe-unicode.m4a')
    expect(songSlug('a.opus')).toBe('a.opus')
    expect(songSlug('b.ogg')).toBe('b.ogg')
  })

  it('skips files that are not songs', () => {
    expect(songSlug('notes.txt')).toBeNull()
    expect(songSlug('song.wav')).toBeNull()
    expect(songSlug('.DS_Store')).toBeNull()
    expect(songSlug('mp3')).toBeNull()
  })

  it('refuses a song name with nothing left to slug', () => {
    expect(() => songSlug('!!!.mp3')).toThrow(/no letters or digits/)
  })
})

describe('songLabel', () => {
  it('is the file name without its extension, underscores read as spaces', () => {
    expect(songLabel('Ed Patrick - Eyes On YOu.mp3')).toBe('Ed Patrick - Eyes On YOu')
    expect(songLabel('kadhalar_dhinam_bgm.mp3')).toBe('kadhalar dhinam bgm')
  })
})

describe('collectSongs', () => {
  it('drops a byte-identical copy (keeping the shorter name), ignores other files and sorts by label', () => {
    const dir = folder({ 'Song One (1).mp3': 'same', 'Song One.mp3': 'same', 'another.mp3': 'other', 'notes.txt': 'x' })
    const songs = collectSongs(dir)
    expect(songs.map((s) => [s.path, s.label])).toEqual([
      ['/assets/music/another.mp3', 'another'],
      ['/assets/music/song-one.mp3', 'Song One'],
    ])
    expect(songs[1]!.file).toBe(join(dir, 'Song One.mp3'))
  })

  it('fails on two different files with the same slug', () => {
    const dir = folder({ 'Song-Two.mp3': 'one', 'song two.mp3': 'two' })
    expect(() => collectSongs(dir)).toThrow('Song slug collision: "song-two.mp3" comes from both "Song-Two.mp3" and "song two.mp3"')
  })

  it('is empty when the folder does not exist', () => {
    expect(collectSongs(join(tmpdir(), 'no-such-songs-folder-xyz'))).toEqual([])
  })

  it('turns every distinct song in frontend/mp3 into exactly one bundled song (an empty or missing folder: none)', () => {
    const dir = resolve(__dirname, '../mp3')
    const files = existsSync(dir) ? readdirSync(dir).filter((name) => songSlug(name) !== null) : []
    const bytes = (name: string) => readFileSync(join(dir, name)).toString('base64')
    const songs = collectSongs(dir)
    expect(songs).toHaveLength(new Set(files.map(bytes)).size)
    for (const name of files) {
      const song = songs.find((s) => s.file === join(dir, name))
      if (song) expect(song.path, name).toBe(`/assets/music/${songSlug(name)}`)
      // not listed: a byte-identical copy of a song that is
      else expect(songs.some((s) => readFileSync(s.file).toString('base64') === bytes(name)), name).toBe(true)
    }
  })
})

describe('musicMiddleware', () => {
  let server: Server
  let base: string
  const next = vi.fn()
  const body = '0123456789'

  beforeAll(async () => {
    const dir = folder({ 'Song One.mp3': body, 'Other.m4a': 'm4a' })
    const handle = musicMiddleware(() => collectSongs(dir))
    server = createServer((req, res) =>
      handle(req, res, () => {
        next(req.url)
        res.statusCode = 418
        res.end()
      }),
    )
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => new Promise<void>((done) => server.close(() => done())))

  it('serves a whole song with its type, length and Accept-Ranges', async () => {
    const res = await fetch(`${base}/assets/music/song-one.mp3`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('audio/mpeg')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-length')).toBe('10')
    expect(await res.text()).toBe(body)
    expect((await fetch(`${base}/assets/music/other.m4a`)).headers.get('content-type')).toBe('audio/mp4')
  })

  it('answers a byte range with 206 and Content-Range', async () => {
    const res = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=2-5' } })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 2-5/10')
    expect(res.headers.get('content-length')).toBe('4')
    expect(await res.text()).toBe('2345')

    const open = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=7-' } })
    expect(open.status).toBe(206)
    expect(await open.text()).toBe('789')

    const suffix = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=-3' } })
    expect(suffix.headers.get('content-range')).toBe('bytes 7-9/10')
    expect(await suffix.text()).toBe('789')

    const past = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=4-99' } })
    expect(past.headers.get('content-range')).toBe('bytes 4-9/10')
  })

  it('answers a range past the end with 416', async () => {
    const res = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=10-' } })
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe('bytes */10')
  })

  it('serves the whole song for a range it does not understand', async () => {
    const res = await fetch(`${base}/assets/music/song-one.mp3`, { headers: { Range: 'bytes=0-1,4-5' } })
    expect(res.status).toBe(200)
    expect(await res.text()).toBe(body)
  })

  it('answers HEAD with the headers only and ignores a query string', async () => {
    const res = await fetch(`${base}/assets/music/song-one.mp3?v=2`, { method: 'HEAD' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-length')).toBe('10')
    expect(await res.text()).toBe('')
  })

  it('answers 404 for a song that is not bundled, and leaves other paths alone', async () => {
    expect((await fetch(`${base}/assets/music/missing.mp3`)).status).toBe(404)
    expect((await fetch(`${base}/assets/music/../mp3/Song%20One.mp3`)).status).not.toBe(200)
    next.mockClear()
    expect((await fetch(`${base}/assets/fx/spark.png`)).status).toBe(418)
    expect(next).toHaveBeenCalledWith('/assets/fx/spark.png')
  })
})

describe('musicMiddleware when a listed file has gone', () => {
  it('answers 404, not a server error', async () => {
    const dir = folder({ 'Gone.mp3': 'x' })
    const songs = collectSongs(dir) // listed at start-up, as the plugin does
    rmSync(join(dir, 'Gone.mp3'))
    const handle = musicMiddleware(() => songs)
    const server = createServer((req, res) => handle(req, res, () => res.end()))
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    try {
      const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/assets/music/gone.mp3`)
      expect(res.status).toBe(404)
    } finally {
      await new Promise<void>((done) => server.close(() => done()))
    }
  })
})

describe('bundledSongs plugin', () => {
  const dir = folder({ 'Song One.mp3': 'abc', 'Song One (1).mp3': 'abc' })

  it('exposes the songs as a virtual module', () => {
    const plugin = bundledSongs(dir)
    const resolveId = plugin.resolveId as (id: string) => string | undefined
    const load = plugin.load as (id: string) => string | undefined
    expect(resolveId('virtual:bundled-songs')).toBe(VIRTUAL_ID)
    expect(resolveId('./other')).toBeUndefined()
    expect(load(VIRTUAL_ID)).toBe('export default [{"path":"/assets/music/song-one.mp3","label":"Song One"}]')
    expect(load('other')).toBeUndefined()
  })

  it('emits each song once into assets/music/ on build', () => {
    const plugin = bundledSongs(dir)
    const emitFile = vi.fn()
    ;(plugin.generateBundle as (this: unknown) => void).call({ emitFile })
    expect(emitFile).toHaveBeenCalledTimes(1)
    expect(emitFile.mock.calls[0]![0]).toMatchObject({ type: 'asset', fileName: 'assets/music/song-one.mp3' })
    expect(String(emitFile.mock.calls[0]![0].source)).toBe('abc')
  })
})
