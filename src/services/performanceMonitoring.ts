/**
 * Performance Monitoring Service
 * Tracks Core Web Vitals and performance metrics for the application
 */
import { Metric, onCLS, onFCP, onINP, onLCP, onTTFB } from "web-vitals";

interface PerformanceMetrics {
  FCP?: number; // First Contentful Paint
  LCP?: number; // Largest Contentful Paint
  CLS?: number; // Cumulative Layout Shift
  TTFB?: number; // Time to First Byte
  INP?: number; // Interaction to Next Paint (replaces FID)
}

/**
 * Performance monitoring service for tracking Core Web Vitals
 */
class PerformanceMonitor {
  private metrics: PerformanceMetrics = {};
  private metricsCallback?: (metrics: PerformanceMetrics) => void;

  /**
   * Initialize performance monitoring
   */
  init(onReport?: (metrics: PerformanceMetrics) => void) {
    this.metricsCallback = onReport;

    // Track Core Web Vitals
    onFCP(this.handleMetric);
    onLCP(this.handleMetric);
    onCLS(this.handleMetric);
    onTTFB(this.handleMetric);
    onINP(this.handleMetric); // INP replaces FID for responsiveness metrics

    // Track custom metrics
    this.trackCustomMetrics();

    // Log initial performance timing
    this.logNavigationTiming();
  }

  /**
   * Handle Web Vitals metric reporting
   */
  private handleMetric = (metric: Metric) => {
    // Store metric value
    this.metrics[metric.name as keyof PerformanceMetrics] = metric.value;

    // Log to console in development
    if (import.meta.env.DEV) {
      const rating = this.getRating(metric.name, metric.value);
      // Performance metrics logged in development only
      // eslint-disable-next-line no-console
      console.log(
        `%c[Web Vitals] ${metric.name}: ${metric.value.toFixed(2)}${
          metric.name === "CLS" ? "" : "ms"
        } (${rating})`,
        `color: ${
          rating === "good"
            ? "green"
            : rating === "needs-improvement"
            ? "orange"
            : "red"
        }`
      );
    }

    // Send to analytics if configured
    this.sendToAnalytics(metric);

    // Call callback if provided
    if (this.metricsCallback) {
      this.metricsCallback(this.metrics);
    }
  };

  /**
   * Get rating for a metric value
   */
  private getRating(
    metricName: string,
    value: number
  ): "good" | "needs-improvement" | "poor" {
    const thresholds: Record<string, { good: number; poor: number }> = {
      FCP: { good: 1800, poor: 3000 },
      LCP: { good: 2500, poor: 4000 },
      CLS: { good: 0.1, poor: 0.25 },
      TTFB: { good: 800, poor: 1800 },
      INP: { good: 200, poor: 500 }, // INP replaces FID for interactivity
    };

    const threshold = thresholds[metricName];
    if (!threshold) {
      return "good";
    }

    if (value <= threshold.good) {
      return "good";
    }
    if (value <= threshold.poor) {
      return "needs-improvement";
    }
    return "poor";
  }

  /**
   * Track custom performance metrics
   */
  private trackCustomMetrics() {
    // Track time to interactive
    if (window.performance && performance.timing) {
      const interactive =
        performance.timing.domInteractive - performance.timing.navigationStart;
      // eslint-disable-next-line no-console
      console.log(
        `%c[Performance] Time to Interactive: ${interactive}ms`,
        "color: blue"
      );
    }

    // Track resource loading
    const resources = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    const jsResources = resources.filter((r) => r.name.includes(".js"));
    const cssResources = resources.filter((r) => r.name.includes(".css"));

    const totalJsSize = jsResources.reduce(
      (sum, r) => sum + (r.transferSize || 0),
      0
    );
    const totalCssSize = cssResources.reduce(
      (sum, r) => sum + (r.transferSize || 0),
      0
    );

    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.log(
        `%c[Performance] JS Bundle: ${(totalJsSize / 1024).toFixed(
          2
        )}KB, CSS: ${(totalCssSize / 1024).toFixed(2)}KB`,
        "color: blue"
      );
    }
  }

  /**
   * Log navigation timing for debugging
   */
  private logNavigationTiming() {
    if (!window.performance || !performance.timing) {
      return;
    }

    const timing = performance.timing;
    const navigationStart = timing.navigationStart;

    const metrics = {
      "DNS Lookup": timing.domainLookupEnd - timing.domainLookupStart,
      "TCP Connection": timing.connectEnd - timing.connectStart,
      "Request Time": timing.responseStart - timing.requestStart,
      "Response Time": timing.responseEnd - timing.responseStart,
      "DOM Processing": timing.domComplete - timing.domLoading,
      "Page Load": timing.loadEventEnd - navigationStart,
    };

    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.group("%c[Performance] Navigation Timing", "color: blue");
      Object.entries(metrics).forEach(([key, value]) => {
        // eslint-disable-next-line no-console
        console.log(`${key}: ${value}ms`);
      });
      // eslint-disable-next-line no-console
      console.groupEnd();
    }
  }

  /**
   * Send metrics to analytics service
   */
  private sendToAnalytics(metric: Metric) {
    // Send to Google Analytics if available
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", metric.name, {
        value: Math.round(
          metric.name === "CLS" ? metric.value * 1000 : metric.value
        ),
        metric_id: metric.id,
        metric_value: metric.value,
        metric_delta: metric.delta,
        event_category: "Web Vitals",
        event_label: metric.id,
        non_interaction: true,
      });
    }

    // Send to custom analytics endpoint
    if (import.meta.env.VITE_ANALYTICS_ENDPOINT) {
      fetch(import.meta.env.VITE_ANALYTICS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metric: metric.name,
          value: metric.value,
          timestamp: Date.now(),
          url: window.location.href,
        }),
      }).catch(() => {
        // Fail silently
      });
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics = {};
  }

  /**
   * Create performance mark
   */
  mark(name: string) {
    if (performance && performance.mark) {
      performance.mark(name);
    }
  }

  /**
   * Measure between two marks
   */
  measure(name: string, startMark: string, endMark?: string) {
    if (performance && performance.measure) {
      try {
        const measure = endMark
          ? performance.measure(name, startMark, endMark)
          : performance.measure(name, startMark);

        if (import.meta.env.DEV) {
          // eslint-disable-next-line no-console
          console.log(
            `%c[Performance] ${name}: ${measure.duration.toFixed(2)}ms`,
            "color: blue"
          );
        }

        return measure.duration;
      } catch {
        // Marks may not exist
        return 0;
      }
    }
    return 0;
  }
}

// Export singleton instance
export const performanceMonitor = new PerformanceMonitor();

// Auto-initialize on import
if (typeof window !== "undefined") {
  // Wait for page load to ensure accurate metrics
  if (document.readyState === "complete") {
    performanceMonitor.init();
  } else {
    window.addEventListener("load", () => {
      performanceMonitor.init();
    });
  }
}

export default performanceMonitor;
