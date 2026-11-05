import type { PublicEmbedProjectionV1 } from "./contracts";

export function absoluteUrl(value: string, siteUrl: string): string {
  return new URL(value, `${siteUrl}/`).toString();
}

export function publicHttpsUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function emptySections(): PublicEmbedProjectionV1["sections"] {
  return {
    identity: null,
    activity: null,
    availability: null,
    participation: null,
    cohort: null,
  };
}
