import { FieldValue } from "firebase-admin/firestore";
import { after } from "next/server";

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

/**
 * after() keeps request work alive until logging settles. Scripts and tests
 * run the best-effort write without awaiting it.
 */
function scheduleSystemLog(entry: SystemLogEntry): void {
  try {
    after(() => writeSystemLog(entry));
  } catch {
    void writeSystemLog(entry);
  }
}

export const systemLogger = {
  auth(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    scheduleSystemLog({ category: "auth", level, message, context });
  },

  cron(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    scheduleSystemLog({ category: "cron", level, message, context });
  },

  webhook(
    level: SystemLogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    scheduleSystemLog({ category: "webhook", level, message, context });
  },

  error(message: string, context?: Record<string, unknown>): void {
    scheduleSystemLog({
      category: "error",
      level: "error",
      message,
      context,
    });
  },
};
