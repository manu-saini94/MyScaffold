// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PrivatePage } from './PrivatePage'

afterEach(cleanup)

describe('PrivatePage', () => {
  it('says the space is private, without naming anyone, and links to /login asking for the account chooser', () => {
    render(
      <MemoryRouter>
        <PrivatePage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('This space is private')
    expect(screen.getByRole('link', { name: /another account/i }).getAttribute('href')).toBe('/login?switch')
    expect(document.body.textContent).not.toMatch(/@/)
  })
})
