// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { SettingsPage } from './SettingsPage'
import { json, renderAdmin, route, stubFetch } from './testSupport'

const played = vi.hoisted(() => vi.fn())
vi.mock('../../components/SoundEffects/soundEngine', async (original) => ({
  ...(await original<typeof import('../../components/SoundEffects/soundEngine')>()),
  unlockAudio: () => undefined,
  playSound: played,
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SETTINGS = {
  appTitle: 'Anvi and Manu',
  tagline: 'Sample tagline',
  specialDate: '2026-02-14',
  herName: 'A',
  myName: 'M',
  easterEggNicknames: [],
  heroMediaIds: [],
  unlockQuestion: 'Sample question?',
  unlockAnswersConfigured: 2,
  requireQuestionAfterLogin: true,
  hoverSound: 'fairy-sparkle',
  clickSound: 'music-box',
  soundVolume: 40,
}

describe('SettingsPage', () => {
  it('saves with no unlock question set: sends no unlockQuestion unless one is typed', async () => {
    const noQuestion = { ...SETTINGS, unlockQuestion: null, unlockAnswersConfigured: 0 }
    const calls = stubFetch(
      route('GET', '/api/admin/settings', () => json(noQuestion)),
      route('PUT', '/api/admin/settings', () => json(noQuestion)),
    )
    renderAdmin(<SettingsPage />)
    const question = (await screen.findByLabelText('Unlock question')) as HTMLInputElement
    expect(question.value).toBe('')
    fireEvent.change(screen.getByLabelText('App title'), { target: { value: 'New title' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await screen.findByText('Settings saved.')
    const body = calls.find((c) => c.method === 'PUT')!.body as Record<string, unknown>
    expect(body).toMatchObject({ appTitle: 'New title' })
    expect(body).not.toHaveProperty('unlockQuestion')

    fireEvent.change(question, { target: { value: '  Sample question? ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2))
    expect((calls.filter((c) => c.method === 'PUT')[1]!.body as Record<string, unknown>).unlockQuestion).toBe('Sample question?')
  })

  it('never pre-fills answers and says only how many are configured', async () => {
    stubFetch(route('GET', '/api/admin/settings', () => json(SETTINGS)))
    renderAdmin(<SettingsPage />)
    const answers = (await screen.findByLabelText('New unlock answers (one per line)')) as HTMLTextAreaElement
    expect(answers.value).toBe('')
    expect(screen.getByText(/2 answers are set/)).toBeTruthy()
    expect((screen.getByLabelText('Unlock question') as HTMLInputElement).value).toBe('Sample question?')
  })

  it('omits unlockAnswers unless new ones are typed, then sends them once and clears the box', async () => {
    const calls = stubFetch(
      route('GET', '/api/admin/settings', () => json(SETTINGS)),
      route('PUT', '/api/admin/settings', () => json(SETTINGS)),
    )
    renderAdmin(<SettingsPage />)
    const answers = (await screen.findByLabelText('New unlock answers (one per line)')) as HTMLTextAreaElement

    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await screen.findByText('Settings saved.')
    const first = calls.find((c) => c.method === 'PUT')!.body as Record<string, unknown>
    expect(first).not.toHaveProperty('unlockAnswers')
    expect(first).toMatchObject({ appTitle: 'Anvi and Manu', specialDate: '2026-02-14' })

    fireEvent.change(answers, { target: { value: 'Sample\n\n  \nSample two ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2))
    expect((calls.filter((c) => c.method === 'PUT')[1]!.body as { unlockAnswers: string[] }).unlockAnswers).toEqual([
      'Sample',
      'Sample two',
    ])
    await waitFor(() => expect(answers.value).toBe(''))
  })

  it('the question-after-sign-in switch shows the stored value and saves the new one', async () => {
    const calls = stubFetch(
      route('GET', '/api/admin/settings', () => json(SETTINGS)),
      route('PUT', '/api/admin/settings', () => json({ ...SETTINGS, requireQuestionAfterLogin: false })),
    )
    renderAdmin(<SettingsPage />)
    const toggle = (await screen.findByLabelText(/Ask the unlock question after Google sign-in/)) as HTMLInputElement
    expect(toggle.checked).toBe(true)
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await screen.findByText('Settings saved.')
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ requireQuestionAfterLogin: false })
  })

  it('shows the server field error on the setting that failed', async () => {
    stubFetch(
      route('GET', '/api/admin/settings', () => json(SETTINGS)),
      route('PUT', '/api/admin/settings', () =>
        json(
          {
            type: 'urn:ourstory:problem:validation-failed',
            title: 'Bad',
            status: 400,
            errors: [{ field: 'unlockAnswers', message: 'each answer needs at least 4 characters' }],
          },
          400,
        ),
      ),
    )
    renderAdmin(<SettingsPage />)
    fireEvent.change(await screen.findByLabelText('New unlock answers (one per line)'), { target: { value: 'ab' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await screen.findByText('each answer needs at least 4 characters')
    expect(screen.getByLabelText('New unlock answers (one per line)').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('interface sounds', () => {
  it('previews the chosen sound at the chosen volume and saves all three', async () => {
    const calls = stubFetch(
      route('GET', '/api/admin/settings', () => json(SETTINGS)),
      route('PUT', '/api/admin/settings', () => json(SETTINGS)),
    )
    renderAdmin(<SettingsPage />)
    fireEvent.change(await screen.findByLabelText('Hover sound'), { target: { value: 'wind-chime' } })
    fireEvent.change(screen.getByLabelText('Click sound'), { target: { value: 'off' } })
    fireEvent.change(screen.getByLabelText('Sound volume'), { target: { value: '65' } })

    fireEvent.click(screen.getByRole('button', { name: 'Preview hover sound' }))
    expect(played).toHaveBeenLastCalledWith('wind-chime', 65)
    expect((screen.getByRole('button', { name: 'Preview click sound' }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await screen.findByText('Settings saved.')
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ hoverSound: 'wind-chime', clickSound: 'off', soundVolume: 65 })
  })

  it('says why a preview is quiet when this device is muted', async () => {
    localStorage.setItem('our-story-music-muted', '1')
    stubFetch(route('GET', '/api/admin/settings', () => json(SETTINGS)))
    renderAdmin(<SettingsPage />)
    expect(await screen.findByText(/muted on this device/)).toBeTruthy()
  })
})
