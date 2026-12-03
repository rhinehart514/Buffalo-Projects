/**
 * Letters that stand in for a picture. Plain functions, not a client module,
 * so server code (record views, Open Graph images) can call them too. Both
 * read whole characters, so an emoji or an accented capital is never split
 * into half a character.
 */

/** A word worth a letter starts with a letter or a number, not an emoji or a symbol. */
const WORD_START = /^[\p{L}\p{N}]/u;

function firstCharacter(word: string): string {
  return Array.from(word)[0] ?? "";
}

/**
 * Up to two letters for a person: the first character of the first two words
 * that start with a letter or number. A parenthetical, an emoji or a bare
 * symbol never stands in for a word. "Mary Jane Watson" is MJ, "Madonna" is M.
 */
export function initials(name: string): string {
  return name
    .replace(/\([^)]*\)?/gu, " ")
    .split(/\s+/)
    .filter((word) => WORD_START.test(word))
    .slice(0, 2)
    .map((word) => firstCharacter(word).toUpperCase())
    .join("");
}

/**
 * Two letters for an organization's mark: "Kaleida Health" is KH, "Wegmans"
 * is WE, "WGRZ-TV / TEGNA" is WT. A name with no word that starts with a
 * letter ("1-800 Flowers") takes its first two letters or figures.
 */
export function monogram(name: string): string {
  const words = name
    .split(/[\s/&-]+/u)
    .filter((word) => /^\p{L}/u.test(word));
  if (words.length > 1) {
    return `${firstCharacter(words[0]!)}${firstCharacter(words[1]!)}`.toUpperCase();
  }
  const source = words[0] ?? name.replace(/[^\p{L}\p{N}]/gu, "");
  return Array.from(source).slice(0, 2).join("").toUpperCase();
}
