import { checkableAddress } from "@/projectRecord/check/addressCheck";

/** A repository ("owner/name") or a public address, as /check reads one. */
export function isAddress(said: string): boolean {
  const text = said.trim();
  if (/^[\w.-]+\/[\w.-]+$/u.test(text)) {
    return true;
  }
  return !/\s/u.test(text) && checkableAddress(text) !== null;
}

/**
 * An idea's name is the start of its own words, cut at a word: never
 * rewritten, so the record says only what its owner said.
 */
export function ideaName(said: string): string {
  const text = said.trim().replace(/\s+/gu, " ");
  const first = text.split(/(?<=[.!?])\s/u)[0] ?? text;
  if (first.length <= 80) {
    return first.replace(/[.!?]+$/u, "");
  }
  const cut = first.slice(0, 80);
  const space = cut.lastIndexOf(" ");
  return `${space > 40 ? cut.slice(0, space) : cut}…`;
}
