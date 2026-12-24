import { getSiteUrl } from "@/lib/siteOrigin";

/**
 * Where a link a person copies should point. In production it is the site's
 * own address, never whatever host a request came in on. Anywhere else (a
 * laptop, a test server) it is the address the person is using, so a link
 * copied from localhost opens on localhost.
 */
export function linkOrigin(
  request: Request,
  environment: string | undefined = process.env.NODE_ENV,
): string {
  if (environment === "production") {
    return getSiteUrl();
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return getSiteUrl();
  }
}
