// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SYSTEM LOGGER
// Server-side logger that writes to systemLogs collection for admin visibility.
// Use for auth failures, API errors, admin actions, and cron results.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export type SystemLogCategory = "auth" | "cron" | "webhook" | "error";
export type SystemLogLevel = "info" | "warn" | "error";

interface SystemLogEntry {
  category: SystemLogCategory;
  level: SystemLogLevel;
  message: string;
  context?: Record<string, unknown>;
}

const REDACTED = "[redacted]";
const SENSITIVE_CONTEXT_KEY =
  /token|secret|password|authorization|cookie|api.?key/i;

function redactContext(context: NonNullable<SystemLogEntry["context"]>) {
  const safeContext = { ...context };
  for (const key of Object.keys(safeContext)) {
    if (SENSITIVE_CONTEXT_KEY.test(key)) {
      safeContext[key] = REDACTED;
    }
  }
  return safeContext;
}

/**
 * Write a log entry to the systemLogs collection.
 * Fire-and-forget; errors are caught and logged locally.
 */
async function writeSystemLog(entry: SystemLogEntry): Promise<void> {
  try {
    const data = {
      ...entry,
      createdAt: FieldValue.serverTimestamp(),
    };
    if (entry.context) {
      data.context = redactContext(entry.context);
    }
    await adminDb.collection("systemLogs").add(data);
  } catch (err) {
    // Don't throw — this is best-effort logging
    logger.error("systemLogger.write.failed", { entry, error: err });
  }
}

// Convenience methods
export const systemLogger = {
  /**
   * Log authentication-related events (failures, suspicious activity).
   */
  auth(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    void writeSystemLog({ category: "auth", level, message, context });
  },

  /**
   * Log cron job results and failures.
   */
  cron(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    void writeSystemLog({ category: "cron", level, message, context });
  },

  /**
   * Log webhook processing events.
   */
  webhook(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    void writeSystemLog({ category: "webhook", level, message, context });
  },

  /**
   * Log API errors and unexpected failures.
   */
  error(message: string, context?: Record<string, unknown>): void {
    void writeSystemLog({
      category: "error",
      level: "error",
      message,
      context,
    });
  },
};
