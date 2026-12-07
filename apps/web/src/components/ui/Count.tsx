/**
 * Count - a number shown at its true value. It never counts up: a count
 * changes as often as a selection does, and a number in motion is a number
 * nobody can read.
 */

export function Count({ to }: { to: number }) {
  return <>{to.toLocaleString("en-US")}</>;
}
