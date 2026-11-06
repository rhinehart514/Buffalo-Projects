export function isDevelopment(): boolean {
  return process.env.NODE_ENV === "development";
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function allowDemoContent(): boolean {
  const explicit = process.env.NEXT_PUBLIC_ENABLE_DEMOS;
  return explicit === undefined
    ? isDevelopment()
    : explicit.toLowerCase() === "true";
}

export function getSiteUrl(): string {
  const fallback = "https://buffaloprojects.com";
  const raw = process.env.NEXT_PUBLIC_SITE_URL || fallback;
  return raw.replace(/\/+$/, "") || fallback;
}
