import { useGetExperienceQuery } from '../../services/experienceApi'
import { useSoundEffects } from './useSoundEffects'

/** Mount once on each public gallery screen tree (never the admin). Renders nothing itself. */
export function SoundEffects() {
  useSoundEffects(useGetExperienceQuery().data?.sounds)
  return null
}
