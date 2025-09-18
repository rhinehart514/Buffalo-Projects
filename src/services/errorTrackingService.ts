import * as Sentry from '@sentry/react';
import React from 'react';
import { logger } from '../utils/logger';

interface ErrorContext {
  user?: {
    id: string;
    email?: string;
    role?: string;
  };
  workspace?: {
    code: string;
    name: string;
  };
  action?: string;
  extra?: Record<string, any>;
}

class ErrorTrackingService {
  private static initialized = false;

  // Initialize Sentry
  static initialize() {
    if (this.initialized) {return;}

    const errorTrackingEnabled = import.meta.env.VITE_ENABLE_ERROR_TRACKING === 'true';
    const dsn = import.meta.env.VITE_SENTRY_DSN;

    if (!errorTrackingEnabled || !dsn) {
      logger.log('Error tracking disabled or DSN not provided');
      return;
    }

    try {
      Sentry.init({
        dsn,
        environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || 'development',
        integrations: [
          Sentry.browserTracingIntegration(),
          Sentry.replayIntegration({
            maskAllText: false,
            blockAllMedia: false
          } as any)
        ],
        tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1.0,
        beforeSend(event, hint) {
          // Filter out non-critical errors
          if (event.exception) {
            const error = hint.originalException as Error | undefined;

            // Ignore network errors that are expected
            if (error && error.message && (
              error.message.includes('NetworkError') ||
              error.message.includes('Failed to fetch')
            )) {
              return null;
            }

            // Ignore ResizeObserver errors
            if (error && error.message && error.message.includes('ResizeObserver')) {
              return null;
            }
          }

          // Add app context
          event.contexts = {
            ...event.contexts,
            app: {
              version: '1.0.0',
              build: import.meta.env.VITE_BUILD_ID || 'unknown'
            }
          };

          return event;
        }
      });

      this.initialized = true;
      logger.log('Error tracking initialized');
    } catch (error) {
      logger.error('Failed to initialize error tracking:', error);
    }
  }

  // Set user context
  static setUser(user: ErrorContext['user']) {
    if (!this.initialized) {return;}

    Sentry.setUser(user || null);
  }

  // Set workspace context
  static setWorkspaceContext(workspace: ErrorContext['workspace']) {
    if (!this.initialized) {return;}

    Sentry.setContext('workspace', workspace || null);
  }

  // Capture exception with context
  static captureException(error: Error, context?: ErrorContext) {
    if (!this.initialized) {
      logger.error('Error tracking not initialized:', error);
      return;
    }

    // Add context
    if (context) {
      if (context.user) {
        this.setUser(context.user);
      }

      if (context.workspace) {
        this.setWorkspaceContext(context.workspace);
      }

      if (context.extra) {
        Sentry.setExtras(context.extra);
      }

      if (context.action) {
        Sentry.addBreadcrumb({
          message: context.action,
          level: 'info',
          category: 'user-action'
        });
      }
    }

    // Capture the exception
    Sentry.captureException(error);
  }

  // Capture message
  static captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
    if (!this.initialized) {
      logger.log(`[${level.toUpperCase()}]`, message);
      return;
    }

    const sentryLevel = level === 'error' ? 'error' : level === 'warning' ? 'warning' : 'info';
    Sentry.captureMessage(message, sentryLevel);
  }

  // Add breadcrumb
  static addBreadcrumb(message: string, data?: any) {
    if (!this.initialized) {return;}

    Sentry.addBreadcrumb({
      message,
      data,
      category: 'user-action',
      level: 'info',
      timestamp: Date.now() / 1000
    });
  }

  // Track workspace action
  static trackWorkspaceAction(action: string, workspaceCode: string, details?: any) {
    this.addBreadcrumb(`Workspace ${action}`, {
      workspace: workspaceCode,
      ...details
    });
  }

  // Track tool usage
  static trackToolAction(tool: string, action: string, details?: any) {
    this.addBreadcrumb(`Tool ${action}`, {
      tool,
      ...details
    });
  }

  // Track API errors
  static trackAPIError(endpoint: string, error: any, context?: any) {
    this.captureException(
      new Error(`API Error: ${endpoint}`),
      {
        extra: {
          endpoint,
          response: error.response,
          status: error.status,
          ...context
        }
      }
    );
  }

  // Performance monitoring
  static startTransaction(name: string, op: string = 'navigation') {
    if (!this.initialized) {return null;}

    // startTransaction is deprecated in newer versions
    // Using startSpan instead if available, fallback to null
    return (Sentry as any).startSpan ? (Sentry as any).startSpan({ name, op }) : null;
  }

  // Error boundary wrapper
  static withErrorBoundary(Component: React.ComponentType, fallback?: React.ComponentType) {
    if (!this.initialized) {return Component;}

    // Default fallback component
    const defaultFallback = () =>
      React.createElement('div', {
        className: 'min-h-screen bg-[#0a0a0a] flex items-center justify-center'
      },
        React.createElement('div', { className: 'text-center p-8' },
          React.createElement('h2', {
            className: 'text-2xl font-bold text-white mb-4'
          }, 'Something went wrong'),
          React.createElement('p', {
            className: 'text-gray-400 mb-6'
          }, "We've been notified and are working on a fix."),
          React.createElement('button', {
            onClick: () => window.location.reload(),
            className: 'px-6 py-2 bg-[#0070f3] text-white rounded-lg hover:bg-[#0061d5] transition-colors'
          }, 'Reload Page')
        )
      );

    return Sentry.withErrorBoundary(Component, {
      fallback: fallback || defaultFallback,
      showDialog: false
    } as any);
  }

  // Profiler wrapper for performance monitoring
  static withProfiler(Component: React.ComponentType, name: string) {
    if (!this.initialized) {return Component;}

    return Sentry.withProfiler(Component, { name });
  }

  // Clear user context (on logout)
  static clearContext() {
    if (!this.initialized) {return;}

    Sentry.setUser(null);
    Sentry.setContext('workspace', null);
  }

  // Test error tracking
  static testError() {
    this.captureException(
      new Error('Test error from Buffalo Projects'),
      {
        user: { id: 'test-user', email: 'test@buffalo.edu' },
        extra: { test: true, timestamp: new Date().toISOString() }
      }
    );
  }
}

// Auto-initialize in production
if (import.meta.env.PROD) {
  ErrorTrackingService.initialize();
}

export default ErrorTrackingService;