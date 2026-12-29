/**
 * What somebody typed into the box on another page, on its way to home's
 * working screens. Kept in this window only: never in the address, where a
 * server would log it.
 */
let words: string | null = null;
const SAID_EVENT = "buffalo:said";

export function leaveWords(said: string) {
  words = said;
  window.dispatchEvent(new Event(SAID_EVENT));
}

/** The words, once: a second read finds none. */
export function takeWords(): string | null {
  const said = words;
  words = null;
  return said;
}

export function onWords(hear: () => void): () => void {
  window.addEventListener(SAID_EVENT, hear);
  return () => window.removeEventListener(SAID_EVENT, hear);
}
