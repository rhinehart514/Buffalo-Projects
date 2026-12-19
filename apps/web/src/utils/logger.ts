import { isDevelopment } from "./env";

const isDev = isDevelopment();

export const logger = {
  log: (...args: unknown[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(...args);
    }
  },

  error: (...args: unknown[]) => {
    console.error(...args);
  },

  // Printed in production too: a warning nobody can read explains nothing.
  // Pass no secret, sign-in link or email address to it.
  warn: (...args: unknown[]) => {
    console.warn(...args);
  },

  info: (...args: unknown[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.info(...args);
    }
  },

  debug: (...args: unknown[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.debug(...args);
    }
  },

  metric: (name: string, value: number, metadata?: Record<string, unknown>) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(`[Metric] ${name}:`, value, metadata);
    } else if (typeof window !== "undefined" && window.localStorage) {
      try {
        const stored = localStorage.getItem("buffalo-metrics");
        const parsed: unknown = stored ? JSON.parse(stored) : [];
        const metrics: Array<Record<string, unknown>> = Array.isArray(parsed)
          ? parsed.filter(
              (entry): entry is Record<string, unknown> =>
                entry !== null && typeof entry === "object",
            )
          : [];
        metrics.push({ name, value, metadata, timestamp: Date.now() });
        if (metrics.length > 100) {
          metrics.shift();
        }
        localStorage.setItem("buffalo-metrics", JSON.stringify(metrics));
      } catch (_err) {
        // localStorage unavailable
      }
    }
  },
};
