/**
 * Whether what was typed is an address to read rather than an idea in words:
 * one token with a dot or an owner/name. The server decides for real.
 */
export function looksLikeAddress(said: string): boolean {
  const text = said.trim();
  return (
    text.length > 0 &&
    !/\s/u.test(text) &&
    (/^[\w.-]+\/[\w.-]+$/u.test(text) || /\.[a-z]{2,}/iu.test(text))
  );
}
