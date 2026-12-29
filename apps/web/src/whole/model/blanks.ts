/** The words with holes in them: what is blank, what somebody filled in, and how one step of an application is put. */
export type Step = { ask: string; have?: string; needs?: string };

export const blanks = (words: string) => [
  ...new Set([...words.matchAll(/\[([^\]\n]{2,80})\]/g)].map((m) => m[1]!)),
];
export const bits = (words: string) =>
  words
    .split(/(\[[^\]\n]{2,80}\])/)
    .filter(Boolean)
    .map((x) => (/^\[.+\]$/.test(x) ? { blank: x.slice(1, -1) } : { text: x }));
export const filled = (words: string, me: Record<string, string>) =>
  words.replace(
    /\[([^\]\n]{2,80})\]/g,
    (all, k: string) => me[k]?.trim() || all,
  );
