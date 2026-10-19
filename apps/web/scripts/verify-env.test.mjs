import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const fixture = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "AIzaReleaseTestOnly",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-buffalo.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-buffalo",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "demo-buffalo.appspot.com",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "123456789",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:123:web:release-test",
  NEXT_PUBLIC_SITE_URL: "https://buffaloprojects.com",
  FIREBASE_SERVICE_ACCOUNT_BASE64: Buffer.from(
    JSON.stringify({
      project_id: "demo-buffalo",
      client_email: "test@example.com",
      private_key: "-----BEGIN PRIVATE KEY-----test-only",
    }),
  ).toString("base64"),
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "x".repeat(32),
  ADMIN_EMAILS: "test@example.com",
  SESSION_SECRET: "s".repeat(32),
  OAUTH_ENCRYPTION_KEY: "e".repeat(32),
  OAUTH_STATE_SECRET: "o".repeat(32),
  COHORT_INTEREST_ID_SECRET: "[SENSITIVE]",
  COHORT_INTEREST_ENABLED: "false",
  SMTP_USER: "",
  SMTP_PASS: "",
  RESEND_API_KEY: "",
  VERCEL: "",
  VERCEL_ENV: "",
  NODE_ENV: "test",
};
function verify(args, overrides = {}) {
  return spawnSync(
    process.execPath,
    [new URL("verify-env.mjs", import.meta.url).pathname, ...args],
    {
      env: { ...process.env, ...fixture, ...overrides },
      encoding: "utf8",
    },
  );
}
test("remote preflight defers redacted secret validation", () => {
  const result = verify(["--production", "--allow-redacted"]);
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /format checked during remote build/);
});
test("production build rejects redacted secrets even with the preflight option", () => {
  const result = verify(["--allow-redacted"], {
    VERCEL: "1",
    VERCEL_ENV: "production",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /COHORT_INTEREST_ID_SECRET is not set/);
});
test("enabled intake requires email credentials during preflight", () => {
  const result = verify(["--production", "--allow-redacted"], {
    COHORT_INTEREST_ENABLED: "true",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /SMTP_USER is not set/);
  assert.match(result.stdout, /SMTP_PASS is not set/);
});
