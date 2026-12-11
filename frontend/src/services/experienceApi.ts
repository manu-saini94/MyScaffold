import { clipMoments } from '../features/world/clips'
import type { Experience, WorldDetail } from '../types/api'
import { api } from './api'
import { setServerClock } from './serverClock'

// Contract 1.4: both responses are no-store (they hold serverTime and time-based locks), so keep them briefly.
export const experienceApi = api.injectEndpoints({
  endpoints: (build) => ({
    getExperience: build.query<Experience, void>({
      query: () => '/experience',
      // runs at receipt, before the data reaches any component, so the clock is right on first render
      transformResponse: (res: Experience) => {
        setServerClock(res.serverTime)
        return res
      },
      providesTags: ['Experience'],
      keepUnusedDataFor: 30,
    }),
    getWorld: build.query<WorldDetail, string>({
      query: (slug) => `/worlds/${encodeURIComponent(slug)}`,
      transformResponse: (res: WorldDetail) => {
        setServerClock(res.serverTime)
        // a video chapter arrives with clips and no moments: its posters stand in, for every reader of the chapter
        return 'moments' in res && res.kind === 'VIDEO' ? { ...res, moments: clipMoments(res.clips ?? []) } : res
      },
      providesTags: (_r, _e, slug) => [{ type: 'World', id: slug }],
      keepUnusedDataFor: 5,
    }),
  }),
})

export const { useGetExperienceQuery, useGetWorldQuery } = experienceApi
