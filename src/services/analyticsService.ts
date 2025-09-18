import { logger } from '../utils/logger';

interface AnalyticsEvent {
  name: string;
  properties?: Record<string, any>;
  timestamp?: number;
}

interface UserProperties {
  role?: 'student' | 'teacher' | 'mentor' | 'admin';
  organization?: string;
  projectCount?: number;
  classCode?: string;
}

class AnalyticsService {
  private static initialized = false;
  private static userId: string | null = null;
  private static queue: AnalyticsEvent[] = [];

  // Initialize analytics services
  static async initialize() {
    if (this.initialized) {return;}

    const analyticsEnabled = import.meta.env.VITE_ENABLE_ANALYTICS === 'true';
    if (!analyticsEnabled) {
      logger.log('Analytics disabled');
      return;
    }

    try {
      // Initialize Google Analytics
      if (import.meta.env.VITE_ANALYTICS_ID) {
        await this.initializeGA();
      }

      // Initialize PostHog
      if (import.meta.env.VITE_POSTHOG_KEY) {
        await this.initializePostHog();
      }

      this.initialized = true;
      this.flushQueue();
      logger.log('Analytics initialized');
    } catch (error) {
      logger.error('Failed to initialize analytics:', error);
    }
  }

  // Initialize Google Analytics
  private static async initializeGA() {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${import.meta.env.VITE_ANALYTICS_ID}`;
    document.head.appendChild(script);

    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).gtag = function() {
      (window as any).dataLayer.push(arguments);
    };
    (window as any).gtag('js', new Date());
    (window as any).gtag('config', import.meta.env.VITE_ANALYTICS_ID);
  }

  // Initialize PostHog
  private static async initializePostHog() {
    const { default: posthog } = await import('posthog-js');

    posthog.init(import.meta.env.VITE_POSTHOG_KEY, {
      api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://app.posthog.com',
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      session_recording: {
        maskTextSelector: '.sensitive-data'
      } as any
    });

    (window as any).posthog = posthog;
  }

  // Identify user
  static identify(userId: string, properties?: UserProperties) {
    this.userId = userId;

    if (!this.initialized) {
      logger.warn('Analytics not initialized');
      return;
    }

    try {
      // Google Analytics
      if ((window as any).gtag) {
        (window as any).gtag('config', import.meta.env.VITE_ANALYTICS_ID, {
          user_id: userId
        });
      }

      // PostHog
      if ((window as any).posthog) {
        (window as any).posthog.identify(userId, properties);
      }
    } catch (error) {
      logger.error('Failed to identify user:', error);
    }
  }

  // Track event
  static track(eventName: string, properties?: Record<string, any>) {
    const event: AnalyticsEvent = {
      name: eventName,
      properties: {
        ...properties,
        timestamp: Date.now(),
        userId: this.userId
      }
    };

    if (!this.initialized) {
      this.queue.push(event);
      return;
    }

    this.sendEvent(event);
  }

  // Send event to analytics services
  private static sendEvent(event: AnalyticsEvent) {
    try {
      // Google Analytics
      if ((window as any).gtag) {
        (window as any).gtag('event', event.name, {
          event_category: 'engagement',
          event_label: event.properties?.label,
          value: event.properties?.value,
          ...event.properties
        });
      }

      // PostHog
      if ((window as any).posthog) {
        (window as any).posthog.capture(event.name, event.properties);
      }
    } catch (error) {
      logger.error('Failed to track event:', error);
    }
  }

  // Track page view
  static pageView(path: string, title?: string) {
    this.track('page_view', {
      path,
      title: title || document.title,
      referrer: document.referrer
    });
  }

  // Track workspace events
  static trackWorkspace(action: string, workspaceCode: string, details?: any) {
    this.track(`workspace_${action}`, {
      workspace_code: workspaceCode,
      ...details
    });
  }

  // Track tool usage
  static trackToolUsage(toolName: string, action: string, details?: any) {
    this.track(`tool_${action}`, {
      tool: toolName,
      ...details
    });
  }

  // Track AI interactions
  static trackAI(action: string, section?: string, details?: any) {
    this.track(`ai_${action}`, {
      section,
      ...details
    });
  }

  // Track conversion events
  static trackConversion(type: string, value?: number, details?: any) {
    this.track(`conversion_${type}`, {
      value,
      currency: 'USD',
      ...details
    });
  }

  // Track errors
  static trackError(error: Error, context?: any) {
    this.track('error', {
      message: error.message,
      stack: error.stack,
      context
    });
  }

  // Flush queued events
  private static flushQueue() {
    while (this.queue.length > 0) {
      const event = this.queue.shift();
      if (event) {
        this.sendEvent(event);
      }
    }
  }

  // Set user properties
  static setUserProperties(properties: UserProperties) {
    if ((window as any).posthog) {
      (window as any).posthog.people.set(properties);
    }
  }

  // Track timing
  static trackTiming(category: string, variable: string, time: number) {
    this.track('timing_complete', {
      category,
      variable,
      time,
      label: `${category}_${variable}`
    });
  }

  // Track feature usage
  static trackFeature(featureName: string, used: boolean = true) {
    this.track('feature_usage', {
      feature: featureName,
      used
    });
  }

  // Session recording control
  static startSessionRecording() {
    if ((window as any).posthog) {
      (window as any).posthog.startSessionRecording();
    }
  }

  static stopSessionRecording() {
    if ((window as any).posthog) {
      (window as any).posthog.stopSessionRecording();
    }
  }

  // Reset analytics (on logout)
  static reset() {
    this.userId = null;

    if ((window as any).posthog) {
      (window as any).posthog.reset();
    }
  }
}

// Auto-initialize on import if in production
if (import.meta.env.PROD) {
  AnalyticsService.initialize();
}

export default AnalyticsService;