/**
 * Songs bundled with the app. The owner keeps the files in frontend/mp3/ under their original names; this plugin
 * serves them same-origin at /assets/music/<slug> (dev), copies them to dist/assets/music/<slug> (build, and from
 * there into the jar) and lists them in `virtual:bundled-songs` for services/music.ts. A slug is the file name
 * lower-cased with every run of other characters turned into one hyphen, so it always passes the server's song rule
 * (ContentDtos.SONG_PATH). Adding a song needs a Vite restart.
 */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'

export const VIRTUAL_ID = '\0virtual:bundled-songs'
const PUBLIC_ID = 'virtual:bundled-songs'
const PREFIX = '/assets/music/'

const TYPES: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', opus: 'audio/ogg' }

export interface BundledSong {
  /** Absolute path of the source file in frontend/mp3/. */
  file: string
  /** `<slug>.<ext>` */
  slug: string
  /** `/assets/music/<slug>.<ext>`, what a chapter or theme stores. */
  path: string
  label: string
}

function split(name: string): { base: string; ext: string } | null {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return null
  const ext = name.slice(dot + 1).toLowerCase()
  return ext in TYPES ? { base: name.slice(0, dot), ext } : null
}

/** `<slug>.<ext>` for a song file, null for any other file. Throws when nothing of the name survives. */
export function songSlug(name: string): string | null {
  const parts = split(name)
  if (!parts) return null
  const slug = parts.base
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!slug) throw new Error(`Song "${name}" has no letters or digits to name it by`)
  return `${slug}.${parts.ext}`
}

/** The name the admin shows: the file name without its extension, underscores read as spaces. */
export function songLabel(name: string): string {
  const dot = name.lastIndexOf('.')
  return (dot > 0 ? name.slice(0, dot) : name).replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
}

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

/**
 * The songs in `dir`, sorted by label. A byte-identical copy is dropped (the shorter name is kept); two different
 * files with the same slug fail the build, since one would silently replace the other.
 */
export function collectSongs(dir: string): BundledSong[] {
  if (!existsSync(dir)) return []
  const names = readdirSync(dir)
    .filter((name) => statSync(join(dir, name)).isFile() && songSlug(name) !== null)
    .sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0))
  const bySlug = new Map<string, { name: string; song: BundledSong }>()
  const hashes = new Set<string>()
  for (const name of names) {
    const file = join(dir, name)
    const hash = sha256(file)
    if (hashes.has(hash)) continue
    const slug = songSlug(name)!
    const taken = bySlug.get(slug)
    if (taken) throw new Error(`Song slug collision: "${slug}" comes from both "${taken.name}" and "${name}"`)
    hashes.add(hash)
    bySlug.set(slug, { name, song: { file, slug, path: PREFIX + slug, label: songLabel(name) } })
  }
  return [...bySlug.values()].map((v) => v.song).sort((a, b) => a.label.localeCompare(b.label, 'en', { sensitivity: 'base' }))
}

/** The byte range a Range header asks for: null to send the whole file, 'unsatisfiable' for a 416. */
function rangeOf(header: string | undefined, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  const m = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null
  if (!m || (m[1] === '' && m[2] === '')) return null
  if (m[1] === '') {
    const length = Number(m[2])
    return length === 0 || size === 0 ? 'unsatisfiable' : { start: Math.max(0, size - length), end: size - 1 }
  }
  const start = Number(m[1])
  const end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  if (start >= size) return 'unsatisfiable'
  return end < start ? null : { start, end }
}

type Next = () => void

function sizeOf(file: string): number | null {
  try {
    return statSync(file).size
  } catch {
    return null
  }
}

/** Dev server handler for /assets/music/<slug>: 200, 206 (one byte range), 416 and 404; GET and HEAD only. */
export function musicMiddleware(songs: () => readonly BundledSong[]) {
  return (req: IncomingMessage, res: ServerResponse, next: Next): void => {
    const path = (req.url ?? '').split(/[?#]/)[0]!
    if (!path.startsWith(PREFIX) || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
    const song = songs().find((s) => s.path === path)
    // the list is read once at start-up: a file deleted since then is gone, not a server error
    const size = song ? sizeOf(song.file) : null
    if (!song || size === null) {
      res.statusCode = 404
      res.end()
      return
    }
    const range = rangeOf(req.headers.range, size)
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Cache-Control', 'no-cache')
    if (range === 'unsatisfiable') {
      res.statusCode = 416
      res.setHeader('Content-Range', `bytes */${size}`)
      res.end()
      return
    }
    const { start, end } = range ?? { start: 0, end: size - 1 }
    res.statusCode = range ? 206 : 200
    res.setHeader('Content-Type', TYPES[song.slug.slice(song.slug.lastIndexOf('.') + 1)]!)
    res.setHeader('Content-Length', String(Math.max(0, end - start + 1)))
    if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
    if (req.method === 'HEAD' || size === 0) {
      res.end()
      return
    }
    createReadStream(song.file, { start, end })
      .on('error', () => res.destroy())
      .pipe(res)
  }
}

/** The Vite plugin: `dir` is the folder holding the owner's songs (frontend/mp3). */
export function bundledSongs(dir: string): Plugin {
  let cached: BundledSong[] | null = null
  const songs = () => (cached ??= collectSongs(dir))
  return {
    name: 'bundled-songs',
    resolveId(id) {
      return id === PUBLIC_ID ? VIRTUAL_ID : undefined
    },
    load(id) {
      if (id !== VIRTUAL_ID) return undefined
      return `export default ${JSON.stringify(songs().map(({ path, label }) => ({ path, label })))}`
    },
    configureServer(server) {
      server.middlewares.use(musicMiddleware(songs))
    },
    generateBundle() {
      for (const song of songs()) {
        this.emitFile({ type: 'asset', fileName: `assets/music/${song.slug}`, source: readFileSync(song.file) })
      }
    },
  }
}
