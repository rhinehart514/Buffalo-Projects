/**
 * Credentials that would let a unit test reach a live service (AI providers,
 * Firebase Admin, GitHub, Vercel). Vitest never loads .env.local, and the
 * shared setup deletes these from process.env, so a developer's shell or
 * local env file cannot turn a unit test into a network call. Tests that need
 * one of these set it explicitly with vi.stubEnv.
 *
 * SNAPSHOT_SOURCE is no credential, but "storage" points public reads at the
 * live snapshot store. The daily refresh runs the suite with it set, so a
 * leaked value made every events page test log a misconfigured store and
 * fall back to the bundled copy. Tests pass the env they mean explicitly.
 */
export const LIVE_SERVICE_ENV_KEYS = [
  "AI_GATEWAY_API_KEY",
  "ANTHROPIC_API_KEY",
  "FIREBASE_SERVICE_ACCOUNT_BASE64",
  "GEMINI_API_KEY",
  "GITHUB_TOKEN",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64",
  "NEXT_PUBLIC_GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "SNAPSHOT_SOURCE",
  "TYPESAFE_API_KEY",
  "VERCEL_OIDC_TOKEN",
] as const;

export function withoutLiveServiceKeys(
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> {
  const blocked = new Set<string>(LIVE_SERVICE_ENV_KEYS);
  return Object.fromEntries(
    Object.entries(env).flatMap(([key, value]) =>
      blocked.has(key) || value === undefined ? [] : [[key, value]],
    ),
  );
}

export function clearLiveServiceKeys(
  env: Record<string, string | undefined> = process.env,
): void {
  for (const key of LIVE_SERVICE_ENV_KEYS) {
    delete env[key];
  }
}
