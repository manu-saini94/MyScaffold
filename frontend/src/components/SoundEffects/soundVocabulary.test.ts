import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SOUND_IDS, SOUND_LABELS } from './soundEngine'

// the same file SoundVocabularyParityTest pins to the server's allowed list
const FILE = new URL('../../../../backend/src/test/resources/sound-vocabulary.json', import.meta.url)

describe('sound preset parity with the server', () => {
  it('lists the same presets, each with a label', () => {
    expect((JSON.parse(readFileSync(FILE, 'utf8')) as { sounds: string[] }).sounds).toEqual([...SOUND_IDS])
    expect(Object.keys(SOUND_LABELS)).toEqual([...SOUND_IDS])
  })
})
