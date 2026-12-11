/**
 * Interface sounds synthesised with Web Audio (no audio files). The AudioContext is made only by `unlockAudio`, which
 * callers run inside a user gesture, so nothing sounds (and nothing is allocated) before one.
 */
import { readMuted } from '../../services/music'

/** The presets, in menu order. Mirrors SettingsValidator.SOUNDS (backend/src/test/resources/sound-vocabulary.json). */
export const SOUND_IDS = ['fairy-sparkle', 'wind-chime', 'music-box', 'heartbeat', 'soft-kiss', 'off'] as const
export type SoundId = (typeof SOUND_IDS)[number]

export const SOUND_LABELS: Record<SoundId, string> = {
  'fairy-sparkle': 'Fairy sparkle',
  'wind-chime': 'Wind chime',
  'music-box': 'Music box',
  heartbeat: 'Heartbeat',
  'soft-kiss': 'Soft kiss',
  off: 'Off',
}

interface Note {
  /** Hz; `to` glides there over the note. */
  from: number
  to?: number
  /** Seconds after the sound starts, and how long the note rings. */
  at: number
  length: number
  level: number
  wave: OscillatorType
}

const bell = (from: number, at: number, length: number, level: number, wave: OscillatorType = 'sine'): Note => ({
  from,
  at,
  length,
  level,
  wave,
})

const NOTES: Record<Exclude<SoundId, 'off'>, readonly Note[]> = {
  'fairy-sparkle': [bell(1568, 0, 0.18, 0.35), bell(2093, 0.04, 0.18, 0.3), bell(2637, 0.08, 0.2, 0.25), bell(3136, 0.12, 0.24, 0.2)],
  'wind-chime': [bell(1046.5, 0, 0.7, 0.4), bell(1318.5, 0.09, 0.7, 0.3), bell(1760, 0.17, 0.8, 0.2)],
  'music-box': [bell(1318.5, 0, 0.35, 0.5, 'triangle'), bell(1760, 0.11, 0.45, 0.4, 'triangle')],
  heartbeat: [
    { from: 120, to: 55, at: 0, length: 0.14, level: 1, wave: 'sine' },
    { from: 105, to: 50, at: 0.2, length: 0.16, level: 0.75, wave: 'sine' },
  ],
  'soft-kiss': [
    { from: 500, to: 1500, at: 0, length: 0.07, level: 0.45, wave: 'sine' },
    { from: 1300, to: 650, at: 0.08, length: 0.06, level: 0.3, wave: 'sine' },
  ],
}

// full volume stays well under the music
const CEILING = 0.4
const ATTACK_S = 0.008
const SILENT = 0.0001

let context: AudioContext | null = null

/** Call from a user gesture: makes the context the first time and wakes a suspended one. */
export function unlockAudio(): void {
  if (typeof AudioContext === 'undefined') return
  context ??= new AudioContext()
  if (context.state === 'suspended') {
    // refused (not a gesture after all): stays silent until the next one
    context.resume().catch(() => undefined)
  }
}

const isPreset = (id: string): id is keyof typeof NOTES => Object.hasOwn(NOTES, id)

/** Plays a preset at `volume` (0 to 100). Silent before `unlockAudio`, for "off" or an unknown id, and when muted. */
export function playSound(id: string, volume: number): void {
  if (!context || !isPreset(id) || volume <= 0 || readMuted()) return
  const master = context.createGain()
  master.gain.value = (Math.min(volume, 100) / 100) * CEILING
  master.connect(context.destination)
  let ringing = NOTES[id].length
  for (const note of NOTES[id]) {
    const start = context.currentTime + note.at
    const end = start + note.length
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = note.wave
    oscillator.frequency.setValueAtTime(note.from, start)
    if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, end)
    envelope.gain.setValueAtTime(SILENT, start)
    envelope.gain.linearRampToValueAtTime(note.level, start + ATTACK_S)
    envelope.gain.exponentialRampToValueAtTime(SILENT, end)
    oscillator.connect(envelope)
    envelope.connect(master)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
      if (--ringing === 0) master.disconnect()
    }
    oscillator.start(start)
    oscillator.stop(end)
  }
}
