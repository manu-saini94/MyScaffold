/**
 * Wire shapes of the viewer API, mirrored from docs/api-contract.md (sections 2 and 3).
 * Instants are ISO-8601 UTC strings; dates are YYYY-MM-DD.
 */
import type { SceneLayout } from '../features/scenes/layouts/schema'
import type { EasingId, LockedSceneTheme, SceneTheme, SceneTransitionId } from '../features/scenes/theme/schema'
import type { FrameChoice, WallpaperId } from '../features/scenes/wallpapers/catalog'
import type { WallpaperRef } from '../features/scenes/wallpapers/videos'

export type ApiLayout = 'POLAROID_TABLE' | 'FILM_STRIP' | 'POSTCARDS' | 'MEMORY_WALL' | 'ENVELOPE' | 'CONSTELLATION'

export interface MediaRef {
  mediaId: string
  width: number | null
  height: number | null
  lqip: string | null
  dominantColor: string | null
}

/** What a chapter holds: photos or uploaded videos. */
export type ChapterKind = 'PHOTO' | 'VIDEO'

/** One ready video of a video chapter (contract 3.5). */
export type ClipFilter = 'NONE' | 'WARM' | 'COOL' | 'MONO' | 'SEPIA' | 'VIVID' | 'DREAM'
export type ClipTransition = 'CUT' | 'FADE' | 'SLIDE' | 'ZOOM' | 'WIPE'

/** How a video plays in its chapter's reel; `transition` leads into the next one. */
export interface ClipEffects {
  filter: ClipFilter
  transition: ClipTransition
  trimStartMs: number
  trimEndMs: number | null
}

export interface ClipRef {
  /** The server always sends it; optional so older fixtures stay valid. */
  effects?: ClipEffects
  id: string
  caption: string | null
  width: number
  height: number
  durationMs: number
  hasAudio: boolean
  hasPoster: boolean
}

export interface Profile {
  id: string
  name: string
  role: 'viewer' | 'decoy'
}

interface WorldSummaryBase {
  slug: string
  title: string
  subtitle: string | null
  layout: ApiLayout
  themeAccent: string | null
  /** World theme id (themes/registry WORLD_THEMES). Arrives with Phase F; absent means no world theme. */
  worldTheme?: string | null
  sortOrder: number
  /** Optional so older fixtures stay valid: absent is PHOTO. */
  kind?: ChapterKind
}

export interface OpenWorldSummary extends WorldSummaryBase {
  locked: false
  tagline: string | null
  momentCount: number
  cover: MediaRef | null
  previewMediaIds: string[]
  /** Video chapters: how many videos are ready, and the first few with a poster. */
  videoCount?: number
  previewClipIds?: string[]
  /**
   * The chapter's resolved scene theme and layout (Our World Phase 2), null when unset (then `layout` applies). The
   * server always sends both; optional here so older fixtures stay valid.
   */
  sceneTheme?: SceneTheme | null
  sceneLayout?: SceneLayout | null
}

/** Teaser only: the server sends no cover, count, preview or tagline for a locked world. */
export interface LockedWorldSummary extends WorldSummaryBase {
  locked: true
  unlockAt: string
  /** The look of the chapter's theme only (no name, song or photo), null when unset. Never the layout. */
  sceneTheme?: LockedSceneTheme | null
}

export type WorldSummary = OpenWorldSummary | LockedWorldSummary

/** Interface sounds chosen by the admin: preset ids (components/SoundEffects/soundEngine) and 0 to 100. */
export interface ExperienceSounds {
  hover: string
  click: string
  volume: number
}

export interface Experience {
  serverTime: string
  appTitle: string
  tagline: string | null
  specialDate: string | null
  easterEggNicknames: string[]
  /** Always sent by the server; absent (an older server) is silence. */
  sounds?: ExperienceSounds
  profiles: Profile[]
  hero: MediaRef[]
  worlds: WorldSummary[]
  adminPreview?: true
}

/** GET /auth/status: only what the app needs to route (never an email). `name` is the Google given name. */
export interface AuthStatus {
  signedIn: boolean
  name: string | null
  admin: boolean
  questionRequired: boolean
  questionPassed: boolean
}

export interface AuthQuestion {
  question: string
}

/** RFC 7807 body. Extra members appear per case (see contract section 1.3). */
export interface Problem {
  type: string
  title: string
  status: number
  detail?: string
  attemptsRemaining?: number
  retryAfterSeconds?: number
  errors?: { field: string; message: string }[]
}

export interface MomentMedia extends MediaRef {
  mimeType: string
  takenAt: string | null
}

export interface Moment {
  id: string
  sortOrder: number
  caption: string | null
  note: string | null
  happenedOn: string | null
  place: string | null
  favourite: boolean
  media: MomentMedia
  /** Where it happened (the map layout); both null when unset. Optional so older fixtures stay valid. */
  lat?: number | null
  lng?: number | null
}

export interface Letter {
  id: string
  title: string
  /** RAW markdown. Render with a safe renderer only (contract 3.2). */
  body: string
  revealTrigger: 'WORLD_OUTRO' | 'SEALED_ICON'
}

/** GET /api/worlds/{slug}, open shape (also used for admins previewing a locked world). */
export interface OpenWorldDetail {
  slug: string
  title: string
  subtitle: string | null
  tagline: string | null
  layout: ApiLayout
  themeAccent: string | null
  /** See WorldSummaryBase.worldTheme. */
  worldTheme?: string | null
  locked: false
  introText: string | null
  outroText: string | null
  musicUrl: string | null
  nextSlug: string | null
  serverTime: string
  moments: Moment[]
  letters: Letter[]
  adminPreview?: true
  /** See OpenWorldSummary.sceneTheme. */
  sceneTheme?: SceneTheme | null
  sceneLayout?: SceneLayout | null
  /**
   * The chapter's own entrance (Our World Phase 5, SceneStage), each null when unset; the client falls back to the
   * theme's default, then the crossfade. Optional so older fixtures stay valid.
   */
  transitionIn?: SceneTransitionId | null
  transitionMs?: number | null
  transitionEasing?: EasingId | null
  /**
   * The chapter's live wallpaper (docs/wallpapers.md), null when unset: it overrides the theme's background. A drawn
   * id, or `video:<id>` for an uploaded video.
   */
  wallpaper?: WallpaperRef | null
  /** The chapter's own 4-edge frame or 'none', null when unset: it overrides the theme's `definition.frame`. */
  frame?: FrameChoice | null
  /** The chapter's say on particles over a video, null when unset: the theme's `definition.videoParticles`. */
  videoParticles?: boolean | null
  /** The uploaded videos this chapter shows (its wallpaper, its theme's live background) and their sampled tones. */
  videos?: ChapterVideo[]
  kind?: ChapterKind
  /** A video chapter's ready videos, in display order. */
  clips?: ClipRef[]
}

/** An uploaded video wallpaper of an open chapter; its bytes are /api/media/{id}/video and /api/media/{id}/poster. */
export interface ChapterVideo {
  id: string
  width: number
  height: number
  /** Top, centre and bottom of the first frame, #rrggbb. */
  tones: string[]
}

/** GET /api/worlds/{slug} for a locked world (viewers): teaser only. */
export interface LockedWorldDetail {
  slug: string
  title: string
  subtitle: string | null
  layout: ApiLayout
  themeAccent: string | null
  worldTheme?: string | null
  locked: true
  unlockAt: string
  serverTime: string
  /** See LockedWorldSummary.sceneTheme. */
  sceneTheme?: LockedSceneTheme | null
  /** See OpenWorldDetail.transitionIn: the teaser opens with the chapter's transition too. */
  transitionIn?: SceneTransitionId | null
  transitionMs?: number | null
  transitionEasing?: EasingId | null
  /** See OpenWorldDetail.wallpaper: the app's own drawing, so the teaser shows it too (never an uploaded video). */
  wallpaper?: WallpaperId | null
  /** See OpenWorldDetail.frame: the app's own drawing too. */
  frame?: FrameChoice | null
  kind?: ChapterKind
}

export type WorldDetail = OpenWorldDetail | LockedWorldDetail
