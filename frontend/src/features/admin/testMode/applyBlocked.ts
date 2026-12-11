/** Why a theme or layout draft cannot be applied (saved), in the words the test drawer shows; null when it can. */
export function applyBlockedReason(kind: 'theme' | 'layout', name: string, valid: boolean, unreadable = false): string | null {
  if (!name.trim()) return `Apply is off: the ${kind} needs a name. Go back to the editor to give it one.`
  if (!valid) return 'Apply is off: something is not valid yet. Go back to the editor, where the field says what.'
  if (unreadable) return 'Apply is off: no text colour reads on this palette. Go back to the editor to change it.'
  return null
}
