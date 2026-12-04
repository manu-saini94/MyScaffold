const DAY = /^(\d{4})-(\d{2})-(\d{2})/

const two = (n: number) => String(n).padStart(2, '0')

/**
 * The calendar day of `value` as YYYY-MM-DD. A plain date ("2024-02-03") is taken as written. An instant
 * ("2024-02-02T19:00:00Z", a photo's takenAt) gives its day on the viewer's own clock, so a photo taken at 00:30 in
 * India is on that day, not the UTC day before. Null when there is no value or it cannot be read.
 */
export function localDay(value: string | null | undefined): string | null {
  if (!value) return null
  if (!value.includes('T')) {
    const m = DAY.exec(value)
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}
