import { createContext, useContext } from 'react'

/** What a chapter learns from the stage layer it is drawn in. */
export interface SceneLayer {
  /** The id its title heading carries: unique per layer, so two chapters on the stage never share one. */
  headingId: string
  /** True while it is the old chapter of a running transition: anything that moves by itself pauses. */
  paused: boolean
}

/** Outside a stage (tests, older entry points): the one title id the world frame always used, never paused. */
export const NO_STAGE: SceneLayer = { headingId: 'world-title', paused: false }

export const SceneLayerContext = createContext<SceneLayer>(NO_STAGE)

export const useSceneLayer = (): SceneLayer => useContext(SceneLayerContext)

/** The heading id of stage layer `id`; a page with more than one stage (the admin's side-by-side preview) prefixes each. */
export const sceneHeadingId = (id: number, prefix = 'world-title'): string => `${prefix}-${id}`
