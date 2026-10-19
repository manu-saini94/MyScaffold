/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'true' turns on the Worlds journey (/journey, the home link; /worlds-playground in dev). Anything else: off. */
  readonly VITE_FEATURE_WORLDS?: string
}
