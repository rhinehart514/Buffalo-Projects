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

/**
 * Write a log entry to the systemLogs collection.
 * Fire-and-forget; errors are caught and logged locally.
 */
export async function writeSystemLog(entry: SystemLogEntry): Promise<void> {
  try {
    await adminDb.collection("systemLogs").add({
      ...entry,
      createdAt: FieldValue.serverTimestamp(),
    });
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
