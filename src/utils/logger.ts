/**
 * Production-safe logger utility with enhanced error tracking
 * Ensures errors are never silently dropped
 */

const isDev = import.meta.env.DEV;

// Type for the monitoring reporter function
type ErrorReporter = (error: {
  message: string;
  stack?: string;
  metadata?: Record<string, any>;
  timestamp: string;
  environment: 'development' | 'production';
}) => void | Promise<void>;

// Configurable error reporter - can be set by the application
let errorReporter: ErrorReporter | null = null;

/**
 * Configure the error reporter for production monitoring
 * @param reporter Function to handle error reporting (e.g., Sentry, LogRocket, etc.)
 */
export function setErrorReporter(reporter: ErrorReporter) {
  errorReporter = reporter;
}

/**
 * Format error details from various input types
 */
function formatErrorDetails(args: any[]): {
  message: string;
  stack?: string;
  metadata?: Record<string, any>;
} {
  const details: {
    message: string;
    stack?: string;
    metadata?: Record<string, any>;
  } = { message: '' };

  // Process each argument
  const messageParts: string[] = [];
  const metadata: Record<string, any> = {};

  for (const arg of args) {
    if (arg instanceof Error) {
      // Handle Error instances
      messageParts.push(arg.message);
      if (arg.stack) {
        details.stack = arg.stack;
      }
      // Include any custom properties on the error
      const errorProps = Object.getOwnPropertyNames(arg).filter(
        prop => !['message', 'stack', 'name'].includes(prop)
      );
      if (errorProps.length > 0) {
        errorProps.forEach(prop => {
          metadata[prop] = (arg as any)[prop];
        });
      }
    } else if (typeof arg === 'object' && arg !== null) {
      // Handle plain objects as metadata
      Object.assign(metadata, arg);
    } else {
      // Handle primitives
      messageParts.push(String(arg));
    }
  }

  details.message = messageParts.join(' ') || 'Unknown error';
  if (Object.keys(metadata).length > 0) {
    details.metadata = metadata;
  }

  return details;
}

/**
 * Fire-and-forget error reporting with safe fallback
 */
async function reportErrorSafely(errorDetails: {
  message: string;
  stack?: string;
  metadata?: Record<string, any>;
  timestamp: string;
  environment: 'development' | 'production';
}) {
  if (!errorReporter) {
    // No reporter configured, fall back to console
    console.error('[No Error Reporter Configured]', errorDetails);
    return;
  }

  try {
    // Attempt to report the error
    const result = errorReporter(errorDetails);

    // Handle both sync and async reporters
    if (result instanceof Promise) {
      // Don't await to keep it non-blocking, but catch any rejection
      result.catch(reporterError => {
        console.error('[Error Reporter Failed]', reporterError, 'Original error:', errorDetails);
      });
    }
  } catch (reporterError) {
    // Sync reporter threw an error
    console.error('[Error Reporter Failed]', reporterError, 'Original error:', errorDetails);
  }
}

export const logger = {
  log: (...args: any[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(...args);
    }
  },

  error: (...args: any[]) => {
    // Always call console.error to ensure visibility
    console.error(...args);

    // Format error details for reporting
    const errorDetails = {
      ...formatErrorDetails(args),
      timestamp: new Date().toISOString(),
      environment: (isDev ? 'development' : 'production') as 'development' | 'production'
    };

    // In production, also send to monitoring service
    if (!isDev) {
      // Non-blocking error reporting
      reportErrorSafely(errorDetails);
    }
  },

  warn: (...args: any[]) => {
    if (isDev) {
      console.warn(...args);
    }
  },

  info: (...args: any[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.info(...args);
    }
  },

  debug: (...args: any[]) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.debug(...args);
    }
  },

  // Special method for analytics/metrics that should always run
  metric: (name: string, value: number, metadata?: Record<string, any>) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(`[Metric] ${name}:`, value, metadata);
    }
    // TODO: Integrate with analytics service
    // In production, store metrics for eventual transmission
    else {
      // Store metrics in a queue for analytics service integration
      // This prevents console pollution in production
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          const metrics = JSON.parse(localStorage.getItem('buffalo-metrics') || '[]');
          metrics.push({ name, value, metadata, timestamp: Date.now() });
          // Keep only last 100 metrics to prevent storage bloat
          if (metrics.length > 100) {metrics.shift();}
          localStorage.setItem('buffalo-metrics', JSON.stringify(metrics));
        } catch {
          // Silently fail if localStorage is unavailable
        }
      }
    }
  }
};

export default logger;