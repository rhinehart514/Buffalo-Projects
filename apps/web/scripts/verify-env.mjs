#!/usr/bin/env node
/* global Buffer, URL, console, process */

/**
 * Verify environment variables are loaded correctly
 * This helps debug Firebase config issues
 */

import { readFileSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import {
  firebaseClientEnvironmentKeys,
  firebaseConfigSchema,
} from "../src/services/firebaseEnvironment.ts";
import {
  mailProvider,
  isRedactedPlaceholder,
} from "../src/services/mailConfig.ts";

// Load environment variables from .env.local manually (like Next.js does)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Parse one dotenv assignment without exposing the value in logs.
 *
 * The project env files use quoted values for URLs, emails, and service
 * account material. Next.js strips those quotes, so this loader must do the
 * same before validating the resulting values.
 */
export function parseDotenvLine(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) {
    return null;
  }

  const separatorIndex = trimmed.indexOf("=");
  if (separatorIndex <= 0) {
    return null;
  }

  let key = trimmed.slice(0, separatorIndex).trim();
  if (key.startsWith("export ")) {
    key = key.slice("export ".length).trim();
  }

  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    return null;
  }

  let value = trimmed.slice(separatorIndex + 1).trim();
  const quote = value[0];
  const isQuoted = quote === '"' || quote === "'";
  let closingQuoteIndex = -1;
  if (isQuoted) {
    for (let index = 1; index < value.length; index += 1) {
      if (
        value[index] === quote &&
        (quote === "'" || value[index - 1] !== "\\")
      ) {
        closingQuoteIndex = index;
        break;
      }
    }
  }

  const trailingValue =
    closingQuoteIndex >= 0 ? value.slice(closingQuoteIndex + 1) : "";
  if (
    closingQuoteIndex > 0 &&
    (!trailingValue.trim() || trailingValue.trim().startsWith("#"))
  ) {
    value = value.slice(1, closingQuoteIndex);
    if (quote === '"') {
      value = value.replace(/\\(["\\nrt])/g, (_, escaped) => {
        if (escaped === "n") return "\n";
        if (escaped === "r") return "\r";
        if (escaped === "t") return "\t";
        return escaped;
      });
    }
  } else {
    // Match dotenv's common unquoted inline-comment behavior while retaining
    // values such as URLs and base64 padding.
    value = value.replace(/\s+#.*$/, "").trimEnd();
  }

  return { key, value };
}

export function loadDotenvFile(envPath, target = process.env) {
  try {
    const envContent = readFileSync(envPath, "utf8");
    envContent.split("\n").forEach((line) => {
      const parsed = parseDotenvLine(line);
      if (parsed && target[parsed.key] === undefined) {
        target[parsed.key] = parsed.value;
      }
    });
  } catch {
    // File doesn't exist, continue
  }
}

export function loadDotenvFiles(
  baseDirectory = join(__dirname, ".."),
  target = process.env,
) {
  for (const envFile of [".env.local", ".env"]) {
    loadDotenvFile(join(baseDirectory, envFile), target);
  }
}

function runVerification() {
  loadDotenvFiles();

  const firebaseConfig = Object.fromEntries(
    Object.entries(firebaseClientEnvironmentKeys).map(([field, key]) => [
      field,
      process.env[key] || "",
    ]),
  );
  const firebaseValidation = firebaseConfigSchema.safeParse(firebaseConfig);
  const missingFirebase = new Set(
    firebaseValidation.success
      ? []
      : firebaseValidation.error.issues.map(
          (issue) => firebaseClientEnvironmentKeys[issue.path[0]],
        ),
  );
  const EXPECTED_VARS = [
    ...Object.values(firebaseClientEnvironmentKeys),
    "NEXT_PUBLIC_SITE_URL",
  ];

  console.log("🔍 Environment Variable Verification\n");
  console.log("Environment:", process.env.NODE_ENV || "unknown");
  console.log("Vercel:", process.env.VERCEL ? "Yes" : "No");
  console.log("");

  let hasIssues = false;
  let hasProductionIssues = false;

  function isPlaceholderValue(value) {
    if (!value || value.trim() === "") {
      return true;
    }

    const normalized = value.trim().toLowerCase();
    return (
      normalized.includes("your_") ||
      normalized.includes("_here") ||
      normalized.includes("change_this") ||
      normalized.includes("placeholder")
    );
  }

  function previewValue(value) {
    return value.length > 20
      ? `${value.substring(0, 8)}...${value.substring(value.length - 4)}`
      : value;
  }

  function reportSecretConfigured(name) {
    console.log(`✅ ${name}: configured`);
  }

  function isHttpUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function reportProductionError(message) {
    console.log(`❌ Production error: ${message}`);
    hasProductionIssues = true;
  }

  function validateFirebaseServiceAccount(value) {
    try {
      const decoded = Buffer.from(value, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      const requiredFields = ["project_id", "client_email", "private_key"];
      const missing = requiredFields.filter(
        (field) =>
          typeof parsed[field] !== "string" || parsed[field].length < 1,
      );
      if (missing.length > 0) {
        return `missing ${missing.join(", ")}`;
      }
      if (!parsed.private_key.includes("BEGIN PRIVATE KEY")) {
        return "private_key does not look like a PEM private key";
      }
      return null;
    } catch {
      return "must be base64-encoded Firebase service account JSON";
    }
  }

  function validateAdminEmails(value) {
    const emails = value
      .split(",")
      .map((email) => email.trim())
      .filter(Boolean);

    if (emails.length === 0) {
      return "must include at least one email address";
    }

    const invalid = emails.filter(
      (email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    );
    if (invalid.length > 0) {
      return `contains invalid email address: ${invalid[0]}`;
    }

    return null;
  }

  function validateSecretFormatting(name, value) {
    if (value !== value.trim()) {
      return `${name} must not include leading or trailing whitespace.`;
    }

    if (/[\r\n\t]/.test(value)) {
      return `${name} must not include control whitespace characters.`;
    }

    return null;
  }

  for (const varName of EXPECTED_VARS) {
    const value = process.env[varName];

    if (!value || missingFirebase.has(varName)) {
      console.log(`❌ ${varName}: MISSING`);
      hasIssues = true;
    } else if (isPlaceholderValue(value)) {
      console.log(`⚠️  ${varName}: PLACEHOLDER DETECTED`);
      console.log(`   Value: ${value.substring(0, 30)}...`);
      hasIssues = true;
    } else if (
      varName === "NEXT_PUBLIC_FIREBASE_API_KEY" &&
      !value.startsWith("AIza")
    ) {
      console.log(`⚠️  ${varName}: Invalid format (should start with 'AIza')`);
      console.log(`   Value: ${value.substring(0, 10)}...`);
      hasIssues = true;
    } else {
      console.log(`✅ ${varName}: ${previewValue(value)}`);
    }
  }

  // Production-critical runtime vars fail only for real production deploys.
  // Next.js sets NODE_ENV=production for Vercel preview builds too, so use
  // VERCEL_ENV to avoid blocking disposable preview deployments on production-only
  // server/OAuth secrets that are intentionally scoped to production.
  const isVercelPreview =
    process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "production";
  const isProduction =
    process.argv.includes("--production") ||
    process.env.VERCEL_ENV === "production" ||
    (!isVercelPreview && process.env.NODE_ENV === "production");

  if (isProduction) {
    console.log("\n🔒 Production Environment Checks\n");

    const PRODUCTION_VARS = [
      {
        name: "FIREBASE_SERVICE_ACCOUNT_BASE64",
        warning: "Server-side Firebase routes may fail.",
      },
      {
        name: "UPSTASH_REDIS_REST_URL",
        warning: "Rate limiting and caching will be unavailable.",
      },
      {
        name: "UPSTASH_REDIS_REST_TOKEN",
        warning: "Rate limiting and caching will be unavailable.",
      },
      {
        name: "ADMIN_EMAILS",
        warning: "Admin routes will be inaccessible.",
      },
      {
        name: "SESSION_SECRET",
        warning: "Session signing will use an insecure default.",
      },
      {
        name: "OAUTH_ENCRYPTION_KEY",
        warning: "Stored OAuth tokens may fall back to weaker shared secrets.",
      },
      {
        name: "OAUTH_STATE_SECRET",
        warning: "OAuth connection flows may have weaker state validation.",
      },
      {
        name: "COHORT_INTEREST_ID_SECRET",
        warning: "Cohort interest intake cannot create stable opaque IDs.",
      },
      {
        name: "SMTP_USER",
        warning: "Open Cohort confirmation email delivery will be unavailable.",
      },
      {
        name: "SMTP_PASS",
        warning: "Open Cohort confirmation email delivery will be unavailable.",
      },
    ];

    // Resend (RESEND_API_KEY) is the primary mail provider; SMTP is required
    // only as the fallback when no Resend key is configured.
    const resendKey = process.env.RESEND_API_KEY;
    const allowRedacted =
      process.argv.includes("--allow-redacted") && process.env.VERCEL !== "1";
    const hasResend =
      mailProvider(process.env) === "resend" ||
      (allowRedacted && isRedactedPlaceholder(resendKey));
    if (
      resendKey?.trim() &&
      isRedactedPlaceholder(resendKey) &&
      !allowRedacted
    ) {
      reportProductionError(
        "RESEND_API_KEY is not set. Email delivery will be unavailable.",
      );
    }
    for (const { name, warning } of PRODUCTION_VARS) {
      if (
        (process.env.COHORT_INTEREST_ENABLED === "false" || hasResend) &&
        (name === "SMTP_USER" || name === "SMTP_PASS")
      ) {
        continue;
      }
      const value = process.env[name];
      // Vercel redacts sensitive values in env downloads. Only the remote
      // preflight may defer format checks; the production build must validate
      // the actual injected value before it can be promoted.
      if (
        value === "[SENSITIVE]" &&
        process.argv.includes("--allow-redacted") &&
        process.env.VERCEL !== "1"
      ) {
        console.log(
          `✅ ${name}: configured in Vercel; format checked during remote build`,
        );
        continue;
      }
      if (value === "[SENSITIVE]" || isPlaceholderValue(value)) {
        reportProductionError(`${name} is not set. ${warning}`);
      } else {
        const validationError =
          name === "FIREBASE_SERVICE_ACCOUNT_BASE64"
            ? validateFirebaseServiceAccount(value)
            : name === "UPSTASH_REDIS_REST_URL" && !isHttpUrl(value)
              ? "must be a valid HTTP(S) URL"
              : name === "ADMIN_EMAILS"
                ? validateAdminEmails(value)
                : null;

        const secretFormattingError = [
          "UPSTASH_REDIS_REST_TOKEN",
          "SESSION_SECRET",
          "OAUTH_ENCRYPTION_KEY",
          "OAUTH_STATE_SECRET",
          "COHORT_INTEREST_ID_SECRET",
          "SMTP_USER",
          "SMTP_PASS",
        ].includes(name)
          ? validateSecretFormatting(name, value)
          : null;

        if (validationError) {
          reportProductionError(`${name} ${validationError}.`);
        } else if (secretFormattingError) {
          reportProductionError(secretFormattingError);
        } else if (
          [
            "UPSTASH_REDIS_REST_TOKEN",
            "SESSION_SECRET",
            "OAUTH_ENCRYPTION_KEY",
            "OAUTH_STATE_SECRET",
            "COHORT_INTEREST_ID_SECRET",
          ].includes(name) &&
          value.length < 32
        ) {
          reportProductionError(`${name} must be at least 32 characters.`);
        } else {
          reportSecretConfigured(name);
        }
      }
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl && !isHttpUrl(siteUrl)) {
      reportProductionError(
        "NEXT_PUBLIC_SITE_URL must be a valid HTTP(S) URL.",
      );
    } else if (siteUrl && !siteUrl.trim().startsWith("https://")) {
      reportProductionError(
        "NEXT_PUBLIC_SITE_URL must use HTTPS in production.",
      );
    } else if (
      siteUrl &&
      /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\/?$/i.test(
        siteUrl.trim(),
      )
    ) {
      reportProductionError(
        "NEXT_PUBLIC_SITE_URL must point at the production origin.",
      );
    }

    console.log("");
  }

  console.log("");

  if (hasIssues || hasProductionIssues) {
    console.log("❌ Issues detected! Fix the environment variables above.");
    process.exit(1);
  } else {
    console.log("✅ All environment variables look good!");
    process.exit(0);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  runVerification();
}
