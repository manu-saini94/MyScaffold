import type { AuthQuestion, AuthStatus } from '../types/api'
import { sessionLost, unlocked } from '../features/session/sessionSlice'
import { api } from './api'

// Absolute: the shared base query is rooted at /api, but Spring Security's logout lives at /logout.
const LOGOUT_URL = `${typeof location === 'undefined' ? '' : location.origin}/logout`

// Errors surface as FetchBaseQueryError; `error.data` is a Problem (types/api.ts).
export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAuthStatus: build.query<AuthStatus, void>({
      query: () => '/auth/status',
      providesTags: ['Session'],
    }),
    getQuestion: build.query<AuthQuestion, void>({
      query: () => '/auth/question',
    }),
    unlock: build.mutation<void, { answer: string }>({
      query: (body) => ({ url: '/auth/unlock', method: 'POST', body }),
      invalidatesTags: (_r, error) => (error ? [] : ['Experience', 'Session']),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled
          dispatch(unlocked())
        } catch {
          /* the caller reads the Problem from the mutation result */
        }
      },
    }),
    /** Ends this browser's Google session (204 or a redirect both count). Then locks and drops every cached response. */
    signOut: build.mutation<void, void>({
      query: () => ({
        url: LOGOUT_URL,
        method: 'POST',
        responseHandler: (response) => response.text(),
        validateStatus: (response) => response.status < 400,
      }),
      transformResponse: () => undefined,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled
          dispatch(sessionLost())
          dispatch(api.util.resetApiState())
        } catch {
          /* the button stays; the caller can retry */
        }
      },
    }),
  }),
})

export const { useGetAuthStatusQuery, useGetQuestionQuery, useUnlockMutation, useSignOutMutation } = authApi
