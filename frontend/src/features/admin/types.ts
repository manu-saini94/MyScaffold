import type { ChapterKind, ClipEffects } from '../../types/api'
/** Wire shapes of the admin API, mirrored from docs/api-contract.md section 4. */
import type { LayoutDefinition } from '../scenes/layouts/schema'
import type { ContrastWarning } from '../scenes/theme/contrastReport'
import type { EasingId, SceneTransitionId, ThemeDefinition } from '../scenes/theme/schema'
import type { ApiLayout } from '../../types/api'
import type { FrameChoice } from '../scenes/wallpapers/catalog'
import type { WallpaperRef } from '../scenes/wallpapers/videos'

export interface AdminMe {
  email: string
  name: string | null
  admin: true
  pickerConnected: boolean
}

export interface PollingConfig {
  pollIntervalMs: number
  timeoutMs: number
}

export interface PickerSession {
  sessionId: string
  pickerUri: string
  pollingConfig: PollingConfig | null
  expireTime: string | null
}

export interface PickerSessionStatus {
  mediaItemsSet: boolean
  pollingConfig: PollingConfig | null
  expireTime: string | null
}

export interface ImportFailure {
  filename: string | null
  outcome: string
  reason: string | null
}

export interface ImportJob {
  jobId: string
  status: 'RUNNING' | 'COMPLETED' | 'FAILED'
  total: number
  done: number
  failed: number
  skipped: number
  error: string | null
  startedAt: string | null
  finishedAt: string | null
  failures: ImportFailure[]
}

export interface AdminMedia {
  id: string
  filename: string | null
  mimeType: string
  width: number | null
  height: number | null
  takenAt: string | null
  lqip: string | null
  dominantColor: string | null
  importedAt: string
}

export interface MediaPage {
  items: AdminMedia[]
  page: number
  size: number
  total: number
}

export interface AdminWorld {
  id: string
  slug: string
  title: string
  subtitle: string | null
  tagline: string | null
  layout: ApiLayout
  coverMediaId: string | null
  themeAccent: string | null
  sortOrder: number
  unlockAt: string | null
  introText: string | null
  outroText: string | null
  musicUrl: string | null
  published: boolean
  momentCount: number
  /** Absent is PHOTO (older fixtures). */
  kind?: ChapterKind
  videoCount?: number
  createdAt: string
  updatedAt: string
  /** Chapter scene settings (Our World Phase 2); the server always sends them, null when unset. */
  themeId?: string | null
  layoutId?: string | null
  transitionIn?: SceneTransitionId | null
  transitionMs?: number | null
  transitionEasing?: EasingId | null
  /** The chapter's live wallpaper (drawn, or `video:<id>`): it overrides the theme's background (works without a theme too). */
  wallpaper?: WallpaperRef | null
  /** The chapter's 4-edge frame, in place of the theme's; 'none' takes the theme's off. */
  frame?: FrameChoice | null
  /** Particles over a video wallpaper; null is the theme's say. */
  videoParticles?: boolean | null
}

/** Body of POST and PUT /api/admin/worlds. `unlockAt: null` clears the lock on PUT; `published` omitted keeps it. */
export interface WorldRequest {
  /** Sent when creating only; a chapter never changes between photos and videos. */
  kind?: ChapterKind
  slug: string
  title: string
  subtitle: string | null
  tagline: string | null
  layout: ApiLayout
  coverMediaId: string | null
  themeAccent: string | null
  unlockAt: string | null
  introText: string | null
  outroText: string | null
  musicUrl: string | null
  published: boolean
  /** Scene settings: omitted keeps the stored value, null clears it. */
  themeId?: string | null
  layoutId?: string | null
  transitionIn?: SceneTransitionId | null
  transitionMs?: number | null
  transitionEasing?: EasingId | null
  /** The chapter's live wallpaper (drawn, or `video:<id>`): it overrides the theme's background (works without a theme too). */
  wallpaper?: WallpaperRef | null
  /** The chapter's 4-edge frame, in place of the theme's; 'none' takes the theme's off. */
  frame?: FrameChoice | null
  /** Particles over a video wallpaper; null is the theme's say. */
  videoParticles?: boolean | null
}

/** One uploaded video of a video chapter (contract 4.10). */
export interface AdminClip {
  effects?: ClipEffects
  id: string
  caption: string | null
  status: 'PROCESSING' | 'READY' | 'FAILED'
  failure: string | null
  width: number
  height: number
  durationMs: number
  hasAudio: boolean
  sizeBytes: number
  hasPoster: boolean
  sortOrder: number
  createdAt: string
}

export interface ClipCapabilities {
  /** False: the server has no ffmpeg and takes H.264 MP4 only, as it is. */
  conversion: boolean
  maxBytes: number
  maxSeconds: number
  maxPerChapter: number
}

export interface AdminMoment {
  id: string
  mediaId: string
  caption: string | null
  note: string | null
  happenedOn: string | null
  place: string | null
  sortOrder: number
  favourite: boolean
  mimeType: string
  width: number | null
  height: number | null
  lqip: string | null
  dominantColor: string | null
  takenAt: string | null
  /** Map Journey coordinates (decision D6); the server always sends them, null when unset. */
  lat?: number | null
  lng?: number | null
}

export interface MomentInput {
  mediaId: string
  caption: string | null
  note: string | null
  happenedOn: string | null
  place: string | null
  favourite: boolean
  /** Both or neither. Omitted keeps what the same photo had in this world, null clears. */
  lat?: number | null
  lng?: number | null
}

export type RevealTrigger = 'WORLD_OUTRO' | 'SEALED_ICON'

export interface AdminLetter {
  id: string
  worldId: string | null
  title: string
  body: string
  revealTrigger: RevealTrigger
  sortOrder: number
  createdAt: string
}

export interface LetterRequest {
  worldId: string | null
  title: string
  body: string
  revealTrigger: RevealTrigger
}

export interface AdminSettings {
  appTitle: string
  tagline: string
  specialDate: string
  herName: string
  myName: string
  easterEggNicknames: string[]
  heroMediaIds: string[]
  unlockQuestion: string | null
  unlockAnswersConfigured: number
  /** Ask the shared question after Google sign-in (the admin never has to). */
  requireQuestionAfterLogin: boolean
  /** Interface sounds on the public pages: preset ids and 0 to 100. */
  hoverSound: string
  clickSound: string
  soundVolume: number
}

/** Partial update. `unlockAnswers` is write-only: the server never returns it. */
export type SettingsUpdate = Partial<Omit<AdminSettings, 'unlockAnswersConfigured'>> & { unlockAnswers?: string[] }

/** A theme or layout as the admin API returns it. `usedBy`: slugs of the chapters using it (it cannot be deleted then). */
export interface AdminScene<D> {
  id: string
  name: string
  builtIn: boolean
  /** The built-in a copy was duplicated from: what "reset" restores (decision D4). */
  basedOn: string | null
  definition: D
  usedBy: string[]
  createdAt: string
  updatedAt: string
  /** Themes only: the text colours the engine nudges or replaces so they read (the server's contrast check). */
  contrastWarnings?: ContrastWarning[]
}

export type AdminTheme = AdminScene<ThemeDefinition>
export type AdminLayout = AdminScene<LayoutDefinition>

/** PUT body (custom scenes only). */
export interface SceneUpdate<D> {
  name: string
  definition: D
}

/** POST .../duplicate body; both optional ("<id>-copy" and "<name> (copy)" by default). */
export interface DuplicateRequest {
  id?: string
  name?: string
}

export interface ConfigSceneEntry<D> {
  id: string
  name: string
  basedOn: string | null
  definition: D
}

export interface ConfigChapterEntry {
  slug: string
  themeId: string | null
  layoutId: string | null
  transitionIn: SceneTransitionId | null
  transitionMs: number | null
  transitionEasing: EasingId | null
  wallpaper: WallpaperRef | null
  frame: FrameChoice | null
  videoParticles: boolean | null
}

/** One of the admin's uploaded video wallpapers (GET /api/admin/videos). */
export interface AdminVideo {
  id: string
  name: string
  width: number
  height: number
  durationMs: number
  /** It has a sound track (never played: wallpapers are always muted). */
  hasAudio: boolean
  sizeBytes: number
  /** Its poster and tones are set: it can be chosen. */
  ready: boolean
  /** Top, centre and bottom of the first frame, #rrggbb; empty until ready. */
  tones: string[]
  createdAt: string
  usedBy: { themes: string[]; chapters: string[] }
}

/** The export/import file: custom scenes and every chapter's settings. Never built-ins, never media files. */
export interface ConfigBundle {
  format: 'ourstory-config'
  version: 1
  exportedAt: string | null
  themes: ConfigSceneEntry<ThemeDefinition>[]
  layouts: ConfigSceneEntry<LayoutDefinition>[]
  chapters: ConfigChapterEntry[]
}

/** What an import did, or (dry run) would do. */
export interface ImportReport {
  dryRun: boolean
  themesCreated: string[]
  themesUpdated: string[]
  layoutsCreated: string[]
  layoutsUpdated: string[]
  chaptersUpdated: string[]
}
