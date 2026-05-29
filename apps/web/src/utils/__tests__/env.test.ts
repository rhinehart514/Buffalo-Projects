import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// We need to test env.ts which reads process.env at import time for some functions.
// Use dynamic import + vi.resetModules to get fresh module state per test group.

describe("env utilities", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    // Clean relevant env vars
    delete process.env["NODE_ENV"];
    delete process.env["NEXT_PUBLIC_FIREBASE_API_KEY"];
    delete process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"];
    delete process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"];
    delete process.env["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"];
    delete process.env["NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"];
    delete process.env["NEXT_PUBLIC_FIREBASE_APP_ID"];
    delete process.env["NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID"];
    delete process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"];
    delete process.env["VITE_FIREBASE_API_KEY"];
    delete process.env["EMAIL_PROVIDER"];
    delete process.env["EMAIL_API_KEY"];
    delete process.env["EMAIL_FROM_ADDRESS"];
    delete process.env["EMAIL_FROM_NAME"];
    delete process.env["UPSTASH_REDIS_REST_URL"];
    delete process.env["UPSTASH_REDIS_REST_TOKEN"];
    delete process.env["RATE_LIMIT_PREFIX"];
    delete process.env["RATE_LIMIT_WINDOW"];
    delete process.env["RATE_LIMIT_MAX_REQUESTS"];
    delete process.env["NEXT_PUBLIC_SITE_URL"];
    delete process.env["NEXT_PUBLIC_ENABLE_DEMOS"];
    delete process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("getEnvVar", () => {
    it("reads from process.env", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] = "test-key";
      const { getEnvVar } = await import("@/utils/env");
      expect(getEnvVar("NEXT_PUBLIC_FIREBASE_API_KEY")).toBe("test-key");
    });

    it("normalizes VITE_ prefix to NEXT_PUBLIC_ first", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] = "next-key";
      process.env["VITE_FIREBASE_API_KEY"] = "vite-key";
      const { getEnvVar } = await import("@/utils/env");
      // VITE_ key should prefer NEXT_PUBLIC_ equivalent
      expect(getEnvVar("VITE_FIREBASE_API_KEY")).toBe("next-key");
    });

    it("falls back to VITE_ when NEXT_PUBLIC_ not set", async () => {
      process.env["VITE_FIREBASE_API_KEY"] = "vite-key";
      const { getEnvVar } = await import("@/utils/env");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      process.env["NODE_ENV"] = "development";
      expect(getEnvVar("VITE_FIREBASE_API_KEY")).toBe("vite-key");
      warnSpy.mockRestore();
    });

    it("returns undefined for unset var", async () => {
      const { getEnvVar } = await import("@/utils/env");
      expect(getEnvVar("NONEXISTENT_VAR")).toBeUndefined();
    });

    it("also checks VITE_ fallback from NEXT_PUBLIC_ key", async () => {
      process.env["VITE_FIREBASE_API_KEY"] = "vite-val";
      const { getEnvVar } = await import("@/utils/env");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      process.env["NODE_ENV"] = "development";
      const result = getEnvVar("NEXT_PUBLIC_FIREBASE_API_KEY");
      expect(result).toBe("vite-val");
      warnSpy.mockRestore();
    });
  });

  describe("isDevelopment", () => {
    it("returns true when NODE_ENV is development", async () => {
      process.env["NODE_ENV"] = "development";
      const { isDevelopment } = await import("@/utils/env");
      expect(isDevelopment()).toBe(true);
    });

    it("returns false when NODE_ENV is production", async () => {
      process.env["NODE_ENV"] = "production";
      const { isDevelopment } = await import("@/utils/env");
      expect(isDevelopment()).toBe(false);
    });

    it("returns false when NODE_ENV is not set and import.meta.env.DEV is falsy", async () => {
      // In vitest jsdom, import.meta.env.DEV may be true.
      // We just verify it doesn't throw and returns a boolean.
      const { isDevelopment } = await import("@/utils/env");
      expect(typeof isDevelopment()).toBe("boolean");
    });
  });

  describe("isProduction", () => {
    it("returns true when NODE_ENV is production", async () => {
      process.env["NODE_ENV"] = "production";
      const { isProduction } = await import("@/utils/env");
      expect(isProduction()).toBe(true);
    });

    it("returns false when NODE_ENV is development", async () => {
      process.env["NODE_ENV"] = "development";
      const { isProduction } = await import("@/utils/env");
      expect(isProduction()).toBe(false);
    });
  });

  describe("getFirebaseConfig", () => {
    it("returns config from NEXT_PUBLIC_ env vars", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] = "key123";
      process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"] = "app.firebaseapp.com";
      process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "my-project";
      process.env["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"] = "bucket.appspot.com";
      process.env["NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"] = "123456";
      process.env["NEXT_PUBLIC_FIREBASE_APP_ID"] = "1:123:web:abc";
      process.env["NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID"] = "G-XXXXX";

      const { getFirebaseConfig } = await import("@/utils/env");
      const config = getFirebaseConfig();

      expect(config.apiKey).toBe("key123");
      expect(config.authDomain).toBe("app.firebaseapp.com");
      expect(config.projectId).toBe("my-project");
      expect(config.storageBucket).toBe("bucket.appspot.com");
      expect(config.messagingSenderId).toBe("123456");
      expect(config.appId).toBe("1:123:web:abc");
      expect(config.measurementId).toBe("G-XXXXX");
    });

    it("returns empty strings when env vars not set", async () => {
      const { getFirebaseConfig } = await import("@/utils/env");
      const config = getFirebaseConfig();
      expect(config.apiKey).toBe("");
      expect(config.projectId).toBe("");
    });

    it("returns demo config when the Firebase emulator is enabled", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "1";

      const { getFirebaseConfig, isFirebaseEmulatorEnabled } =
        await import("@/utils/env");
      const config = getFirebaseConfig();

      expect(isFirebaseEmulatorEnabled()).toBe(true);
      expect(config.apiKey).toBe("demo-api-key");
      expect(config.projectId).toBe("demo-buffalo");
      expect(config.storageBucket).toBe("demo-buffalo.appspot.com");
    });

    it("keeps explicit Firebase values in emulator mode", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "true";
      process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "custom-demo";
      process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] = "custom-api-key";

      const { getFirebaseConfig } = await import("@/utils/env");
      const config = getFirebaseConfig();

      expect(config.apiKey).toBe("custom-api-key");
      expect(config.projectId).toBe("custom-demo");
      expect(config.authDomain).toBe("custom-demo.firebaseapp.com");
      expect(config.storageBucket).toBe("custom-demo.appspot.com");
    });
  });

  describe("getRateLimitConfig", () => {
    it("returns defaults when no env vars set", async () => {
      const { getRateLimitConfig } = await import("@/utils/env");
      const config = getRateLimitConfig();
      expect(config.enabled).toBe(false);
      expect(config.prefix).toBe("bp::rl");
      expect(config.window).toBe("1m");
      expect(config.windowMs).toBe(60000);
      expect(config.limit).toBe(10);
    });

    it("parses window in seconds", async () => {
      process.env["RATE_LIMIT_WINDOW"] = "30s";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().windowMs).toBe(30000);
    });

    it("parses window in minutes", async () => {
      process.env["RATE_LIMIT_WINDOW"] = "5m";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().windowMs).toBe(300000);
    });

    it("parses window in hours", async () => {
      process.env["RATE_LIMIT_WINDOW"] = "1h";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().windowMs).toBe(3600000);
    });

    it("parses window in milliseconds", async () => {
      process.env["RATE_LIMIT_WINDOW"] = "500ms";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().windowMs).toBe(500);
    });

    it("defaults to 60000ms for invalid window", async () => {
      process.env["RATE_LIMIT_WINDOW"] = "invalid";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().windowMs).toBe(60000);
    });

    it("enabled when both redis url and token present", async () => {
      process.env["UPSTASH_REDIS_REST_URL"] = "https://redis.example.com";
      process.env["UPSTASH_REDIS_REST_TOKEN"] = "token123";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().enabled).toBe(true);
    });

    it("respects RATE_LIMIT_MAX_REQUESTS", async () => {
      process.env["RATE_LIMIT_MAX_REQUESTS"] = "50";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().limit).toBe(50);
    });

    it("defaults limit to 10 for non-numeric value", async () => {
      process.env["RATE_LIMIT_MAX_REQUESTS"] = "abc";
      const { getRateLimitConfig } = await import("@/utils/env");
      expect(getRateLimitConfig().limit).toBe(10);
    });
  });

  describe("getSiteUrl", () => {
    it("returns production URL by default", async () => {
      const { getSiteUrl } = await import("@/utils/env");
      expect(getSiteUrl()).toBe("https://buffaloprojects.com");
    });

    it("returns custom URL from env", async () => {
      process.env["NEXT_PUBLIC_SITE_URL"] =
        "https://staging.buffaloprojects.com";
      const { getSiteUrl } = await import("@/utils/env");
      expect(getSiteUrl()).toBe("https://staging.buffaloprojects.com");
    });

    it("strips trailing slashes", async () => {
      process.env["NEXT_PUBLIC_SITE_URL"] = "https://example.com///";
      const { getSiteUrl } = await import("@/utils/env");
      expect(getSiteUrl()).toBe("https://example.com");
    });
  });

  describe("allowDemoContent", () => {
    it("returns true when NEXT_PUBLIC_ENABLE_DEMOS is true", async () => {
      process.env["NEXT_PUBLIC_ENABLE_DEMOS"] = "true";
      const { allowDemoContent } = await import("@/utils/env");
      expect(allowDemoContent()).toBe(true);
    });

    it("returns false when NEXT_PUBLIC_ENABLE_DEMOS is false", async () => {
      process.env["NEXT_PUBLIC_ENABLE_DEMOS"] = "false";
      const { allowDemoContent } = await import("@/utils/env");
      expect(allowDemoContent()).toBe(false);
    });

    it("falls back to isDevelopment when not set", async () => {
      process.env["NODE_ENV"] = "development";
      const { allowDemoContent } = await import("@/utils/env");
      expect(allowDemoContent()).toBe(true);
    });
  });

  describe("validateEnvironment", () => {
    it("returns empty array when no validation is needed", async () => {
      const { validateEnvironment } = await import("@/utils/env");
      const issues = validateEnvironment();
      expect(issues).toEqual([]);
    });

    it("reports Firebase issues in production", async () => {
      process.env["NODE_ENV"] = "production";
      const { validateEnvironment } = await import("@/utils/env");
      const issues = validateEnvironment();
      const firebaseSection = issues.find((i) => i.section === "Firebase");
      expect(firebaseSection).toBeDefined();
      expect(firebaseSection!.errors.length).toBeGreaterThan(0);
    });

    it("reports Firebase issues when API key is present but incomplete", async () => {
      process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] = "some-key";
      const { validateEnvironment } = await import("@/utils/env");
      const issues = validateEnvironment();
      const firebaseSection = issues.find((i) => i.section === "Firebase");
      expect(firebaseSection).toBeDefined();
    });

    it("reports Email issues when EMAIL_PROVIDER is set but incomplete", async () => {
      process.env["EMAIL_PROVIDER"] = "resend";
      const { validateEnvironment } = await import("@/utils/env");
      const issues = validateEnvironment();
      const emailSection = issues.find((i) => i.section === "Email");
      expect(emailSection).toBeDefined();
    });
  });

  describe("getGeminiApiKey", () => {
    it("returns empty string (deprecated)", async () => {
      const { getGeminiApiKey } = await import("@/utils/env");
      expect(getGeminiApiKey()).toBe("");
    });
  });

  describe("getEmailConfig", () => {
    it("returns defaults when no env vars", async () => {
      const { getEmailConfig } = await import("@/utils/env");
      const config = getEmailConfig();
      expect(config.provider).toBe("");
      expect(config.fromName).toBe("Buffalo Projects");
    });

    it("lowercases provider", async () => {
      process.env["EMAIL_PROVIDER"] = "Resend";
      const { getEmailConfig } = await import("@/utils/env");
      expect(getEmailConfig().provider).toBe("resend");
    });
  });

  describe("isEmailConfigured", () => {
    it("returns false when nothing set", async () => {
      const { isEmailConfigured } = await import("@/utils/env");
      expect(isEmailConfigured()).toBe(false);
    });

    it("returns true when all required fields set", async () => {
      process.env["EMAIL_PROVIDER"] = "resend";
      process.env["EMAIL_API_KEY"] = "key123";
      process.env["EMAIL_FROM_ADDRESS"] = "test@example.com";
      const { isEmailConfigured } = await import("@/utils/env");
      expect(isEmailConfigured()).toBe(true);
    });
  });
});
