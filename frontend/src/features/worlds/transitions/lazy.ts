import { crossfade } from './crossfade'
import type { Transition, TransitionEntry } from './types'

/** How long a stage waits for an effect's chunk before it plays the crossfade instead (the photo preload's cap). */
export const CHUNK_WAIT_MS = 2500

type Meta = Pick<TransitionEntry, 'id' | 'label' | 'duration' | 'easing'>

/** `work`'s value, or null once `ms` pass or `signal` aborts, whichever comes first. */
function within<T>(work: Promise<T>, ms: number, signal?: AbortSignal): Promise<T | null> {
  return new Promise((resolve) => {
    const finish = (value: T | null) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      resolve(value)
    }
    const onAbort = () => finish(null)
    const timer = setTimeout(onAbort, ms)
    if (signal?.aborted) return finish(null)
    signal?.addEventListener('abort', onAbort, { once: true })
    work.then(finish, onAbort)
  })
}

/**
 * An effect that lives in its own chunk. Its id, label and clock are here, in the main bundle, so the resolver and
 * the admin pickers never load it; `importer` (a dynamic import) fetches the effect itself on the first `preload` or
 * `run`. Reduced motion is the crossfade and loads nothing.
 *
 * The stages call `preload` before they mount the next scene, so the whole wait (at most CHUNK_WAIT_MS) happens there.
 * Once it ends, loaded, failed or out of time, the next `run` plays the effect or, without it, the crossfade at once:
 * no second wait and no second fetch while the next scene already sits on top. A failed chunk (offline, a deploy
 * replaced it) is asked for again by the next transition's `preload`. A `run` without a `preload` waits itself.
 */
export function lazyTransition(meta: Meta, importer: () => Promise<Transition>): TransitionEntry {
  let loaded: Transition | null = null
  let loading: Promise<Transition | null> | null = null
  /** The latest preload has ended: the next run plays what there is, without waiting. */
  let settled = false
  let attempts = 0

  const load = (): Promise<Transition | null> => {
    loading ??= importer().then(
      (effect) => (loaded = effect),
      () => {
        loading = null // a failed chunk is asked for again by a later preload
        return null
      },
    )
    return loading
  }

  const waitFor = (signal?: AbortSignal) => within(load(), CHUNK_WAIT_MS, signal)

  return {
    ...meta,
    preload: async () => {
      const attempt = ++attempts
      settled = false
      await waitFor()
      // an older preload ending late (its stage was cut short) must not speak for the newest one
      if (attempt === attempts) settled = true
    },
    run: async (ctx) => {
      if (ctx.reducedMotion) return crossfade.run(ctx)
      const ready = settled
      settled = false
      const effect = loaded ?? (ready ? null : await waitFor(ctx.signal))
      if (ctx.signal?.aborted) return
      return (effect ?? crossfade.run)(ctx)
    },
  }
}
