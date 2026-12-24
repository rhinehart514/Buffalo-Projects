/**
 * A count and its noun as one string: "1 opening", "1,204 openings". Every
 * page says counts this way, so a count never reads "1 openings" and figures
 * always group the same. The plural form comes from the locale's rules, not
 * from a `=== 1` test, so a fraction such as 1.5 takes the plural.
 */
const rules = new Intl.PluralRules("en-US");
const figures = new Intl.NumberFormat("en-US");

/** The noun alone, for a count printed elsewhere: "opening" or "openings". */
export function noun(count: number, one: string, many = `${one}s`): string {
  return rules.select(count) === "one" ? one : many;
}

/** "1 opening", "3 openings", "1,204 openings". */
export function counted(count: number, one: string, many = `${one}s`): string {
  return `${figures.format(count)} ${noun(count, one, many)}`;
}

/** "Buffalo", "Buffalo and Amherst", "Buffalo, Amherst and Depew". */
export function listOf(names: readonly string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
