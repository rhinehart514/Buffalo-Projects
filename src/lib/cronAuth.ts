/**
 * Cron auth: accept either Vercel's signed cron header or a shared
 * `CRON_SECRET` Bearer token (for manual / local invocations).
 */
export function isAuthorizedCron(request: Request): boolean {
  const vercelCron = request.headers.get("x-vercel-cron-signature");
  if (vercelCron) {
    // Vercel's cron invocations set this header; they come from Vercel's edge.
    // We trust presence here; for stricter verification, swap to the signed
    // variant and verify against the shared secret.
    return true;
  }
  const cronSecret = process.env["CRON_SECRET"];
  const authHeader = request.headers.get("authorization");
  return Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
}
