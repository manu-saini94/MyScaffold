import type {
  AdminClip,
  AdminLetter,
  AdminMe,
  AdminMoment,
  AdminSettings,
  AdminVideo,
  AdminWorld,
  ClipCapabilities,
  ImportJob,
  LetterRequest,
  MediaPage,
  MomentInput,
  PickerSession,
  PickerSessionStatus,
  SettingsUpdate,
  WorldRequest,
} from '../features/admin/types'
import type { ClipEffects } from '../types/api'
import { api } from './api'

const tagged = api.enhanceEndpoints({
  addTagTypes: [
    'AdminMe', 'AdminMedia', 'AdminWorlds', 'AdminMoments', 'AdminLetters', 'AdminSettings', 'ImportJob', 'Theme', 'Layout',
    'AdminVideos', 'AdminClips',
  ],
})

/** What the viewer sees changes when the admin edits content. */
const VIEWER_TAGS = ['Experience', 'World'] as const
/** A chapter's theme, layout and wallpaper picks change their `usedBy` (scenesApi.ts, the video list). */
const SCENE_TAGS = ['Theme', 'Layout', 'AdminVideos'] as const

export const adminApi = tagged.injectEndpoints({
  endpoints: (build) => ({
    getAdminMe: build.query<AdminMe, void>({
      query: () => '/admin/me',
      providesTags: ['AdminMe'],
    }),

    // Picker and imports
    createPickerSession: build.mutation<PickerSession, { maxItemCount?: number } | void>({
      query: (body) => ({ url: '/admin/picker/sessions', method: 'POST', body: body ?? {} }),
    }),
    getPickerSession: build.query<PickerSessionStatus, string>({
      query: (id) => `/admin/picker/sessions/${encodeURIComponent(id)}`,
    }),
    startImport: build.mutation<{ jobId: string }, string>({
      query: (sessionId) => ({ url: `/admin/picker/sessions/${encodeURIComponent(sessionId)}/import`, method: 'POST' }),
    }),
    getImportJob: build.query<ImportJob, string>({
      query: (jobId) => `/admin/imports/${encodeURIComponent(jobId)}`,
      providesTags: (_r, _e, id) => [{ type: 'ImportJob', id }],
    }),

    // Media
    listMedia: build.query<MediaPage, { page: number; size: number }>({
      query: ({ page, size }) => `/admin/media?page=${page}&size=${size}`,
      providesTags: ['AdminMedia'],
    }),
    deleteMedia: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/media/${encodeURIComponent(id)}`, method: 'DELETE' }),
      // its moments go with it, a cover is cleared, heroMediaIds loses the id
      invalidatesTags: ['AdminMedia', 'AdminWorlds', 'AdminMoments', 'AdminSettings', ...VIEWER_TAGS],
    }),

    // Video wallpapers (the upload itself is videoUpload.ts: it needs progress events)
    listVideos: build.query<AdminVideo[], void>({
      query: () => '/admin/videos',
      providesTags: ['AdminVideos'],
    }),
    setVideoPoster: build.mutation<AdminVideo, { id: string; poster: Blob; tones: readonly [string, string, string] }>({
      query: ({ id, poster, tones: [top, centre, bottom] }) => ({
        url: `/admin/videos/${encodeURIComponent(id)}/poster`,
        method: 'POST',
        params: { top, centre, bottom },
        body: poster,
        headers: { 'Content-Type': poster.type },
      }),
      invalidatesTags: ['AdminVideos'],
    }),
    renameVideo: build.mutation<AdminVideo, { id: string; name: string }>({
      query: ({ id, name }) => ({ url: `/admin/videos/${encodeURIComponent(id)}`, method: 'PATCH', body: { name } }),
      invalidatesTags: ['AdminVideos'],
    }),
    deleteVideo: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/videos/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['AdminVideos'],
    }),

    // Video memories (the upload itself is videoUpload.ts: it needs progress events)
    clipCapabilities: build.query<ClipCapabilities, void>({
      query: () => '/admin/clips/capabilities',
    }),
    listClips: build.query<AdminClip[], string>({
      query: (worldId) => `/admin/worlds/${encodeURIComponent(worldId)}/videos`,
      providesTags: (_r, _e, worldId) => [{ type: 'AdminClips', id: worldId }],
    }),
    setClipCaption: build.mutation<AdminClip, { worldId: string; id: string; caption: string }>({
      query: ({ id, caption }) => ({ url: `/admin/clips/${encodeURIComponent(id)}`, method: 'PATCH', body: { caption } }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminClips', id: worldId }, ...VIEWER_TAGS],
    }),
    setClipEffects: build.mutation<AdminClip, { worldId: string; id: string; effects: ClipEffects }>({
      query: ({ id, effects }) => ({ url: `/admin/clips/${encodeURIComponent(id)}/effects`, method: 'PUT', body: effects }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminClips', id: worldId }, ...VIEWER_TAGS],
    }),
    setClipPoster: build.mutation<AdminClip, { worldId: string; id: string; poster: Blob }>({
      query: ({ id, poster }) => ({
        url: `/admin/clips/${encodeURIComponent(id)}/poster`,
        method: 'POST',
        body: poster,
        headers: { 'Content-Type': poster.type },
      }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminClips', id: worldId }, ...VIEWER_TAGS],
    }),
    reorderClips: build.mutation<AdminClip[], { worldId: string; orderedIds: string[] }>({
      query: ({ worldId, orderedIds }) => ({
        url: `/admin/worlds/${encodeURIComponent(worldId)}/videos/order`,
        method: 'PUT',
        body: { orderedIds },
      }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminClips', id: worldId }, ...VIEWER_TAGS],
    }),
    deleteClip: build.mutation<void, { worldId: string; id: string }>({
      query: ({ id }) => ({ url: `/admin/clips/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminClips', id: worldId }, 'AdminWorlds', ...VIEWER_TAGS],
    }),

    // Worlds
    listWorlds: build.query<AdminWorld[], void>({
      query: () => '/admin/worlds',
      providesTags: ['AdminWorlds'],
    }),
    createWorld: build.mutation<AdminWorld, WorldRequest>({
      query: (body) => ({ url: '/admin/worlds', method: 'POST', body }),
      invalidatesTags: ['AdminWorlds', ...VIEWER_TAGS, ...SCENE_TAGS],
    }),
    updateWorld: build.mutation<AdminWorld, { id: string; body: WorldRequest }>({
      query: ({ id, body }) => ({ url: `/admin/worlds/${encodeURIComponent(id)}`, method: 'PUT', body }),
      invalidatesTags: ['AdminWorlds', ...VIEWER_TAGS, ...SCENE_TAGS],
    }),
    deleteWorld: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/worlds/${encodeURIComponent(id)}?confirm=true`, method: 'DELETE' }),
      // letters are kept with worldId null
      invalidatesTags: ['AdminWorlds', 'AdminMoments', 'AdminLetters', ...VIEWER_TAGS, ...SCENE_TAGS],
    }),
    reorderWorlds: build.mutation<AdminWorld[], string[]>({
      query: (orderedIds) => ({ url: '/admin/worlds/reorder', method: 'PUT', body: { orderedIds } }),
      invalidatesTags: ['AdminWorlds', ...VIEWER_TAGS],
    }),

    // Moments
    getMoments: build.query<AdminMoment[], string>({
      query: (worldId) => `/admin/worlds/${encodeURIComponent(worldId)}/moments`,
      providesTags: (_r, _e, worldId) => [{ type: 'AdminMoments', id: worldId }],
    }),
    replaceMoments: build.mutation<unknown, { worldId: string; moments: MomentInput[] }>({
      query: ({ worldId, moments }) => ({
        url: `/admin/worlds/${encodeURIComponent(worldId)}/moments`,
        method: 'PUT',
        body: { moments },
      }),
      invalidatesTags: (_r, _e, { worldId }) => [{ type: 'AdminMoments', id: worldId }, 'AdminWorlds', ...VIEWER_TAGS],
    }),

    // Letters
    listLetters: build.query<AdminLetter[], void>({
      query: () => '/admin/letters',
      providesTags: ['AdminLetters'],
    }),
    createLetter: build.mutation<AdminLetter, LetterRequest>({
      query: (body) => ({ url: '/admin/letters', method: 'POST', body }),
      invalidatesTags: ['AdminLetters', ...VIEWER_TAGS],
    }),
    updateLetter: build.mutation<AdminLetter, { id: string; body: LetterRequest }>({
      query: ({ id, body }) => ({ url: `/admin/letters/${encodeURIComponent(id)}`, method: 'PUT', body }),
      invalidatesTags: ['AdminLetters', ...VIEWER_TAGS],
    }),
    deleteLetter: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/letters/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['AdminLetters', ...VIEWER_TAGS],
    }),

    // Settings
    getSettings: build.query<AdminSettings, void>({
      query: () => '/admin/settings',
      providesTags: ['AdminSettings'],
    }),
    updateSettings: build.mutation<AdminSettings, SettingsUpdate>({
      query: (body) => ({ url: '/admin/settings', method: 'PUT', body }),
      invalidatesTags: ['AdminSettings', ...VIEWER_TAGS],
    }),
    signOutEveryone: build.mutation<void, void>({
      query: () => ({ url: '/admin/settings/sign-out-everyone', method: 'POST' }),
    }),
    resetRateLimits: build.mutation<void, void>({
      query: () => ({ url: '/admin/auth/reset-rate-limits', method: 'POST' }),
    }),
  }),
})

export const {
  useGetAdminMeQuery,
  useCreatePickerSessionMutation,
  useGetPickerSessionQuery,
  useStartImportMutation,
  useGetImportJobQuery,
  useListMediaQuery,
  useDeleteMediaMutation,
  useListWorldsQuery,
  useCreateWorldMutation,
  useUpdateWorldMutation,
  useDeleteWorldMutation,
  useReorderWorldsMutation,
  useGetMomentsQuery,
  useReplaceMomentsMutation,
  useListLettersQuery,
  useCreateLetterMutation,
  useUpdateLetterMutation,
  useDeleteLetterMutation,
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useSignOutEveryoneMutation,
  useResetRateLimitsMutation,
  useListVideosQuery,
  useSetVideoPosterMutation,
  useRenameVideoMutation,
  useDeleteVideoMutation,
  useClipCapabilitiesQuery,
  useListClipsQuery,
  useSetClipCaptionMutation,
  useSetClipEffectsMutation,
  useSetClipPosterMutation,
  useReorderClipsMutation,
  useDeleteClipMutation,
} = adminApi
