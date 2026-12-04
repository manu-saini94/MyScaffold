/** A sign-off line is short: a valediction, a name or a date, never a sentence. */
const SHORT = 48
const MAX_LINES = 4
/** "Forever yours," or "With all my love,": a valediction is a few words. */
const MAX_OPENING_WORDS = 4
/** Markdown that makes a block something other than plain lines: a list, heading, quote or link. */
const MARKUP = /^\s*([#>*+-]|\d+[.)])\s|\[/
/** A line that ends a sentence or a thought: a stanza or a hard-wrapped paragraph, not a name or a date. */
const ENDS_THOUGHT = /[.?!…।॥]$/

const linesOf = (block: string) => block.split('\n').map((line) => line.trim())

const isShort = (block: string) => {
  const lines = linesOf(block)
  return lines.length <= MAX_LINES && lines.every((line) => line.length > 0 && line.length <= SHORT && !MARKUP.test(line))
}

/** "Forever yours," or "— Manu": the line a letter's closing starts with. */
const opensSignOff = (first: string) =>
  (/,$/.test(first) && first.split(/\s+/).length <= MAX_OPENING_WORDS) || /^[—–~]/.test(first)

/** A closing's lines: they open like one, and none after the first ends a sentence. */
const isClosing = (lines: string[]) => opensSignOff(lines[0] ?? '') && lines.slice(1).every((line) => !ENDS_THOUGHT.test(line))

/**
 * Splits a letter's closing (valediction, name, date) off its markdown body, so it can be set apart and centred like
 * the title. The closing is the last block when it is a few short plain lines that open with "Yours," or "— Name", or
 * a short one-line "Yours," block followed by a short name/date block. A letter that is only a closing keeps it as its
 * body; a closing stanza or a hard-wrapped sentence (a later line ending in . ? ! or …) stays in the text.
 */
export function splitSignOff(body: string): { body: string; signOff: string | null } {
  const blocks = body.replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n+/)
  const last = blocks.at(-1) ?? ''
  const before = blocks.at(-2) ?? ''
  let take = 0
  if (isShort(last) && isClosing(linesOf(last))) take = 1
  else if (isShort(last) && isShort(before) && linesOf(before).length === 1 && isClosing([...linesOf(before), ...linesOf(last)])) take = 2
  if (take === 0 || take >= blocks.length) return { body, signOff: null }
  return { body: blocks.slice(0, -take).join('\n\n'), signOff: blocks.slice(-take).join('\n') }
}
