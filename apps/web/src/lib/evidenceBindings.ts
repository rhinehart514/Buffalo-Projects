export function sanitizeEvidenceUrls(values: unknown, limit = 10): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  const seen = new Set<string>();
  const urls: string[] = [];

  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const url = value.trim().slice(0, 500);
    if (!url || seen.has(url) || !isHttpUrl(url)) {
      continue;
    }

    seen.add(url);
    urls.push(url);

    if (urls.length >= limit) {
      break;
    }
  }

  return urls;
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
