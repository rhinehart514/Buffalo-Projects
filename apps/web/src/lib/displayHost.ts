/** A site as a person would type it, "43north.org"; null when it isn't one. */
export function displayHost(url: string | null | undefined): string | null {
  if (!url || !URL.canParse(url)) {
    return null;
  }
  return new URL(url).hostname.replace(/^www\./u, "") || null;
}
