/**
 * Why something failed, in words a person can use: a browser that couldn't
 * reach us says "Failed to fetch" (or "Load failed"), which says nothing.
 */
export function whyFailed(text: string): string {
  return /failed to fetch|load failed|networkerror/iu.test(text)
    ? "Couldn’t reach Buffalo Projects. Check your connection and try again."
    : text;
}
