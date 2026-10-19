/**
 * Canvas cannot use var(). These read theme tokens from <html> at draw time; callers re-read when the mode or midnight
 * changes. `currentColor` (the canvas element's own colour) only applies if a token is missing.
 */
export function readTokenColors<K extends string>(
  names: readonly K[],
): Record<K, string> {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    names.map((n) => [
      n,
      cs.getPropertyValue(`--${n}`).trim() || "currentColor",
    ]),
  ) as Record<K, string>;
}
