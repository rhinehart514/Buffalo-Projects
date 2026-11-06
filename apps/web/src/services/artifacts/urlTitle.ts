export function titleFromUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "");
    const seg = u.pathname.split("/").filter(Boolean).pop();
    if (seg) {
      const words = decodeURIComponent(seg)
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      if (words) {
        return `${words} (${host})`;
      }
    }
    return host;
  } catch {
    return rawUrl;
  }
}
