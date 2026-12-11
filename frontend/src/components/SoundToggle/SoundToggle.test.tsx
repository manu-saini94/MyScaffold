// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readMuted, writeMuted } from '../../services/music'
import { SoundToggle } from './SoundToggle'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('SoundToggle', () => {
  it('flips the music mute and follows it when something else flips it', () => {
    render(<SoundToggle />)
    const button = screen.getByRole('button', { name: 'Mute sound' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(readMuted()).toBe(true)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    act(() => writeMuted(false))
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })
})
