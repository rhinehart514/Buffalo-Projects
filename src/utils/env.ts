/**
 * Universal environment variable access for both Vite and Next.js
 * Handles the differences between import.meta.env (Vite) and process.env (Next.js)
 */

/**
 * Get an environment variable value, checking both Vite and Next.js sources
 */
function getEnvVar(key: string): string | undefined {
  // Check Next.js/Node environment first (works on server and client)
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key];
  }

  // Fall back to Vite environment (if still using Vite somewhere)
  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    return (import.meta as any).env[key];
  }

  return undefined;
}

/**
 * Check if we're in development mode
 */
export function isDevelopment(): boolean {
  if (typeof process !== 'undefined' && process.env.NODE_ENV) {
    return process.env.NODE_ENV === 'development';
  }

  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    return Boolean((import.meta as any).env.DEV);
  }

  return false;
}

/**
 * Check if we're in production mode
 */
export function isProduction(): boolean {
  if (typeof process !== 'undefined' && process.env.NODE_ENV) {
    return process.env.NODE_ENV === 'production';
  }

  if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
    return Boolean((import.meta as any).env.PROD);
  }

  return false;
}

/**
 * Get Firebase configuration from environment
 */
export function getFirebaseConfig() {
  return {
    apiKey: getEnvVar('VITE_FIREBASE_API_KEY') || '',
    authDomain: getEnvVar('VITE_FIREBASE_AUTH_DOMAIN') || '',
    projectId: getEnvVar('VITE_FIREBASE_PROJECT_ID') || '',
    storageBucket: getEnvVar('VITE_FIREBASE_STORAGE_BUCKET') || '',
    messagingSenderId: getEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID') || '',
    appId: getEnvVar('VITE_FIREBASE_APP_ID') || '',
    measurementId: getEnvVar('VITE_FIREBASE_MEASUREMENT_ID') || '',
  };
}

/**
 * Get Gemini API key from environment
 */
export function getGeminiApiKey(): string {
  return getEnvVar('VITE_GEMINI_API_KEY') || '';
}

/**
 * Get analytics configuration
 */
export function getAnalyticsConfig() {
  return {
    enabled: getEnvVar('VITE_ENABLE_ANALYTICS') === 'true',
    analyticsId: getEnvVar('VITE_ANALYTICS_ID') || '',
    posthogKey: getEnvVar('VITE_POSTHOG_KEY') || '',
    posthogHost: getEnvVar('VITE_POSTHOG_HOST') || 'https://app.posthog.com',
  };
}

/**
 * Get error tracking configuration
 */
export function getErrorTrackingConfig() {
  return {
    enabled: getEnvVar('VITE_ENABLE_ERROR_TRACKING') === 'true',
    sentryDsn: getEnvVar('VITE_SENTRY_DSN') || '',
    environment: getEnvVar('VITE_SENTRY_ENVIRONMENT') || 'development',
    tracesSampleRate: parseFloat(getEnvVar('VITE_SENTRY_TRACES_SAMPLE_RATE') || '0.1'),
    replaySampleRate: parseFloat(getEnvVar('VITE_SENTRY_REPLAY_SAMPLE_RATE') || '0.0'),
    replayErrorSampleRate: parseFloat(getEnvVar('VITE_SENTRY_REPLAY_ERROR_SAMPLE_RATE') || '1.0'),
  };
}
