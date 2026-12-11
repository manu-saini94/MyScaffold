// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { WorldsPage } from './WorldsPage'
import { json, renderAdmin, route, stubFetch } from './testSupport'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const TITLE = 'A very long chapter name that cannot fit in the sidebar'

describe('the chapter list', () => {
  it('names each row in full for assistive technology, with arrow buttons that say what they move', async () => {
    stubFetch(
      route('GET', '/api/admin/worlds', () =>
        json([
          { id: 'w1', title: TITLE, published: false, momentCount: 12 },
          { id: 'w2', title: 'Second', published: true, momentCount: 3 },
        ]),
      ),
    )
    renderAdmin(<WorldsPage />, '/admin/worlds')
    const link = await screen.findByRole('link', { name: `${TITLE} (draft) 12 photos` })
    // the full name is on hover too, once the row has cut it short
    expect(link.getAttribute('title')).toBe(TITLE)
    expect(screen.getByRole('link', { name: 'Second 3 photos' })).toBeTruthy()
    expect(screen.getByRole('button', { name: `Move ${TITLE} up` }).textContent).toBe('↑')
    expect(screen.getByRole('button', { name: 'Move Second down' }).textContent).toBe('↓')
  })
})
