import { isDevelopment } from "./env";

const isDev = isDevelopment();

type ErrorReporter = (error: {
  message: string;
  stack?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
  environment: "development" | "production";
}) => void | Promise<void>;

let errorReporter: ErrorReporter | null = null;

export function setErrorReporter(reporter: ErrorReporter) {
  errorReporter = reporter;
}

function formatErrorDetails(args: unknown[]) {
  const messageParts: string[] = [];
  const metadata: Record<string, unknown> = {};
  let stack: string | undefined;

  for (const arg of args) {
    if (arg instanceof Error) {
      messageParts.push(arg.message);
      stack ??= arg.stack;
    } else if (typeof arg === "object" && arg !== null) {
      Object.assign(metadata, arg);
    } else {
      messageParts.push(String(arg));
    }
  }

  return {
    message: messageParts.join(" ") || "Unknown error",
    stack,
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  };
}

export const logger = {
  log: (...args: unknown[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(...args);
    }
  },

  error: (...args: unknown[]) => {
    console.error(...args);

    if (!isDev && errorReporter) {
      try {
        const result = errorReporter({
          ...formatErrorDetails(args),
          timestamp: new Date().toISOString(),
          environment: "production",
        });
        if (result instanceof Promise) {
          // eslint-disable-next-line @typescript-eslint/no-empty-function
          result.catch(() => {});
        }
      } catch (_err) {
        // Reporter failed — error already logged via console.error above
      }
    }
  },

  warn: (...args: unknown[]) => {
    if (isDev) {
      console.warn(...args);
    }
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
