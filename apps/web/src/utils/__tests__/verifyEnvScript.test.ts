import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";
import {
  loadDotenvFile,
  parseDotenvLine,
} from "../../../scripts/verify-env.mjs";

const scriptPath = resolve(process.cwd(), "scripts/verify-env.mjs");

const secretValues = {
  ADMIN_EMAILS: "operator@example.com",
  COHORT_INTEREST_ID_SECRET: "cohort-secret-that-is-at-least-32-characters",
  FIREBASE_SERVICE_ACCOUNT_BASE64: Buffer.from(
    JSON.stringify({
      project_id: "buffalo-projects-test",
      client_email: "firebase@example.com",
      private_key: "-----BEGIN PRIVATE KEY-----test-----END PRIVATE KEY-----",
    }),
  ).toString("base64"),
  OAUTH_ENCRYPTION_KEY: "oauth-encryption-key-at-least-32-characters",
  OAUTH_STATE_SECRET: "oauth-state-secret-at-least-32-characters",
  SESSION_SECRET: "session-secret-that-is-at-least-32-characters",
  SMTP_PASS: "smtp-password-that-is-long-enough",
  SMTP_USER: "smtp-user@example.com",
  UPSTASH_REDIS_REST_TOKEN: "upstash-token-that-is-at-least-32-characters",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
};

const publicValues = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "AIza-test-public-browser-key",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:123:web:test",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "test.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "123",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "buffalo-projects-test",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "test.firebasestorage.app",
  NEXT_PUBLIC_SITE_URL: "https://buffaloprojects.example",
};

const productionEnv = {
  ...process.env,
  ...publicValues,
  ...secretValues,
  COHORT_INTEREST_ENABLED: "",
  RESEND_API_KEY: "",
  NODE_ENV: "production",
};

describe("dotenv loading", () => {
  it("strips standard dotenv quotes and preserves equals in values", () => {
    expect(
      parseDotenvLine(
        'NEXT_PUBLIC_SITE_URL="https://example.com" # public URL',
      ),
    ).toEqual({
      key: "NEXT_PUBLIC_SITE_URL",
      value: "https://example.com",
    });
    expect(
      parseDotenvLine("FIREBASE_SERVICE_ACCOUNT_BASE64='encoded==value'"),
    ).toEqual({
      key: "FIREBASE_SERVICE_ACCOUNT_BASE64",
      value: "encoded==value",
    });
    expect(parseDotenvLine("export PORT=3000 # local server")).toEqual({
      key: "PORT",
      value: "3000",
    });
  });

  it("loads quoted values without overwriting process-provided values", () => {
    const directory = mkdtempSync(resolve(tmpdir(), "buffalo-verify-env-"));
    const envPath = resolve(directory, ".env.local");
    const target = { EXISTING: "from-process" };

    try {
      writeFileSync(
        envPath,
        [
          'NEXT_PUBLIC_SITE_URL="https://buffaloprojects.example"',
          "EXISTING=from-file",
          "FIREBASE_SERVICE_ACCOUNT_BASE64=encoded==value",
        ].join("\n"),
      );

      loadDotenvFile(envPath, target);

      expect(target).toEqual({
        EXISTING: "from-process",
        NEXT_PUBLIC_SITE_URL: "https://buffaloprojects.example",
        FIREBASE_SERVICE_ACCOUNT_BASE64: "encoded==value",
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe("production environment verification", () => {
  it("confirms secrets without exposing any part of their values", () => {
    const output = execFileSync(
      process.execPath,
      [scriptPath, "--production"],
      {
        encoding: "utf8",
        env: productionEnv,
      },
    );

    for (const [name, value] of Object.entries(secretValues)) {
      expect(output).toContain(`✅ ${name}: configured`);
      expect(output).not.toContain(value);
    }
  });

  it("rejects a malformed public Firebase browser key", () => {
    const result = spawnSync(process.execPath, [scriptPath], {
      encoding: "utf8",
      env: {
        ...productionEnv,
        NEXT_PUBLIC_FIREBASE_API_KEY: "redacted-key",
        NODE_ENV: "test",
      },
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      "NEXT_PUBLIC_FIREBASE_API_KEY: Invalid format",
    );
  });

  it("requires SMTP credentials for production confirmation delivery", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--production"], {
      encoding: "utf8",
      env: {
        ...productionEnv,
        SMTP_PASS: "",
      },
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("SMTP_PASS is not set");
  });

  it("permits missing SMTP credentials only when intake is explicitly disabled", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--production"], {
      encoding: "utf8",
      env: {
        ...productionEnv,
        COHORT_INTEREST_ENABLED: "false",
        SMTP_USER: "",
        SMTP_PASS: "",
      },
    });

    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain("SMTP_USER is not set");
    expect(result.stdout).not.toContain("SMTP_PASS is not set");
  });

  it("permits missing SMTP credentials when Resend is the mail provider", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--production"], {
      encoding: "utf8",
      env: {
        ...productionEnv,
        RESEND_API_KEY: "re_test_key",
        SMTP_USER: "",
        SMTP_PASS: "",
      },
    });

    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain("SMTP_USER is not set");
    expect(result.stdout).not.toContain("SMTP_PASS is not set");
  });

  it.each(["true", "FALSE", "0"])(
    "still requires SMTP when the intake switch is %s",
    (enabled) => {
      const result = spawnSync(process.execPath, [scriptPath, "--production"], {
        encoding: "utf8",
        env: {
          ...productionEnv,
          COHORT_INTEREST_ENABLED: enabled,
          SMTP_PASS: "",
        },
      });

      expect(result.status).toBe(1);
      expect(result.stdout).toContain("SMTP_PASS is not set");
    },
  );

  it("rejects whitespace-padded SMTP credentials", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--production"], {
      encoding: "utf8",
      env: {
        ...productionEnv,
        SMTP_USER: " smtp-user@example.com",
      },
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      "SMTP_USER must not include leading or trailing whitespace.",
    );
  });
});
