import { timingSafeEqual } from "node:crypto";

/** Compare credentials without exposing prefix timing or throwing on unequal lengths. */
export function safeEqual(expected: string, supplied: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function cronAuthorized(
  request: Request,
  secret: string | undefined = process.env["CRON_SECRET"],
): boolean {
  return (
    Boolean(secret) &&
    safeEqual(`Bearer ${secret}`, request.headers.get("Authorization") ?? "")
  );
}
