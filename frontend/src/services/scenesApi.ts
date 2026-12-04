import type {
  AdminLayout,
  AdminTheme,
  ConfigBundle,
  DuplicateRequest,
  ImportReport,
  SceneUpdate,
} from '../features/admin/types'
import type { LayoutDefinition } from '../features/scenes/layouts/schema'
import type { ThemeDefinition } from '../features/scenes/theme/schema'
import { api } from './api'

const tagged = api.enhanceEndpoints({ addTagTypes: ['Theme', 'Layout', 'AdminWorlds', 'AdminVideos'] })

/** A saved look can be on screen for the viewer, so edits also drop the cached experience and worlds. */
const VIEWER_TAGS = ['Experience', 'World'] as const

/** Themes, layouts and the config file (docs/our-world-plan.md, Part E). ADMIN only on the server. */
export const scenesApi = tagged.injectEndpoints({
  endpoints: (build) => ({
    // Themes
    listThemes: build.query<AdminTheme[], void>({
      query: () => '/admin/themes',
      providesTags: ['Theme'],
    }),
    getTheme: build.query<AdminTheme, string>({
      query: (id) => `/admin/themes/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'Theme', id }],
    }),
    duplicateTheme: build.mutation<AdminTheme, { id: string; body?: DuplicateRequest }>({
      query: ({ id, body }) => ({
        url: `/admin/themes/${encodeURIComponent(id)}/duplicate`,
        method: 'POST',
        body: body ?? {},
      }),
      invalidatesTags: ['Theme'],
    }),
    updateTheme: build.mutation<AdminTheme, { id: string; body: SceneUpdate<ThemeDefinition> }>({
      query: ({ id, body }) => ({ url: `/admin/themes/${encodeURIComponent(id)}`, method: 'PUT', body }),
      // a theme's live background may start or stop showing an uploaded video (its usedBy)
      invalidatesTags: ['Theme', 'AdminVideos', ...VIEWER_TAGS],
    }),
    resetTheme: build.mutation<AdminTheme, string>({
      query: (id) => ({ url: `/admin/themes/${encodeURIComponent(id)}/reset`, method: 'POST' }),
      invalidatesTags: ['Theme', 'AdminVideos', ...VIEWER_TAGS],
    }),
    deleteTheme: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/themes/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Theme', 'AdminVideos'],
    }),

    // Layouts
    listLayouts: build.query<AdminLayout[], void>({
      query: () => '/admin/layouts',
      providesTags: ['Layout'],
    }),
    getLayout: build.query<AdminLayout, string>({
      query: (id) => `/admin/layouts/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'Layout', id }],
    }),
    duplicateLayout: build.mutation<AdminLayout, { id: string; body?: DuplicateRequest }>({
      query: ({ id, body }) => ({
        url: `/admin/layouts/${encodeURIComponent(id)}/duplicate`,
        method: 'POST',
        body: body ?? {},
      }),
      invalidatesTags: ['Layout'],
    }),
    updateLayout: build.mutation<AdminLayout, { id: string; body: SceneUpdate<LayoutDefinition> }>({
      query: ({ id, body }) => ({ url: `/admin/layouts/${encodeURIComponent(id)}`, method: 'PUT', body }),
      invalidatesTags: ['Layout', ...VIEWER_TAGS],
    }),
    resetLayout: build.mutation<AdminLayout, string>({
      query: (id) => ({ url: `/admin/layouts/${encodeURIComponent(id)}/reset`, method: 'POST' }),
      invalidatesTags: ['Layout', ...VIEWER_TAGS],
    }),
    deleteLayout: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/layouts/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Layout'],
    }),

    // Config file
    exportConfig: build.query<ConfigBundle, void>({
      query: () => '/admin/config/export',
      providesTags: ['Theme', 'Layout', 'AdminWorlds'],
      keepUnusedDataFor: 0,
    }),
    importConfig: build.mutation<ImportReport, { bundle: ConfigBundle; dryRun: boolean }>({
      query: ({ bundle, dryRun }) => ({ url: `/admin/config/import?dryRun=${dryRun}`, method: 'POST', body: bundle }),
      // a dry run writes nothing
      invalidatesTags: (_r, error, { dryRun }) =>
        dryRun || error ? [] : ['Theme', 'Layout', 'AdminWorlds', 'AdminVideos', ...VIEWER_TAGS],
    }),
  }),
})

export const {
  useListThemesQuery,
  useGetThemeQuery,
  useDuplicateThemeMutation,
  useUpdateThemeMutation,
  useResetThemeMutation,
  useDeleteThemeMutation,
  useListLayoutsQuery,
  useGetLayoutQuery,
  useDuplicateLayoutMutation,
  useUpdateLayoutMutation,
  useResetLayoutMutation,
  useDeleteLayoutMutation,
  useLazyExportConfigQuery,
  useImportConfigMutation,
} = scenesApi
