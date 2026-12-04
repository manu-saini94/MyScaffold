/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'true' turns on the Worlds journey (/journey and the home link). Anything else: off. */
  readonly VITE_FEATURE_WORLDS?: string
}

/** The songs in frontend/mp3/, served at /assets/music/<slug> (plugins/bundledSongs.ts). */
declare module 'virtual:bundled-songs' {
  const songs: readonly { path: string; label: string }[]
  export default songs
}
