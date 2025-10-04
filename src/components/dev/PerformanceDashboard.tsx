/**
 * Performance Dashboard Component
 * Real-time performance monitoring with Apple-style design
 * Development tool for tracking reconstruction progress
 */

import React, { useState, useEffect, useCallback } from 'react';
import { performanceMonitor, type PerformanceReport, type MetricRating } from '../../lib/performance-monitor';
import { designSystem } from '../../styles/design-system';

// ====================
// Types
// ====================

interface MetricCardProps {
  name: string;
  value: number;
  unit: string;
  rating: MetricRating;
  budget?: number;
  description: string;
}

interface PerformanceDashboardProps {
  /** Whether to show the dashboard (development only) */
  enabled?: boolean;
  /** Position of the dashboard */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Compact mode for smaller display */
  compact?: boolean;
}

// ====================
// Utility Functions
// ====================

const formatValue = (value: number, unit: string): string => {
  if (unit === 'ms') {
    return value < 1000 ? `${value.toFixed(0)}ms` : `${(value / 1000).toFixed(1)}s`;
  }
  if (unit === 'KB') {
    return value > 1024 ? `${(value / 1024).toFixed(1)}MB` : `${value.toFixed(0)}KB`;
  }
  if (unit === '%') {
    return `${value.toFixed(1)}%`;
  }
  return `${value.toFixed(2)}${unit}`;
};

const getRatingColor = (rating: MetricRating): string => {
  switch (rating) {
    case 'good': return designSystem.colors.semantic.success;
    case 'needs-improvement': return designSystem.colors.environment.sunrise;
    case 'poor': return designSystem.colors.semantic.error;
    default: return designSystem.colors.gray[500];
  }
};

const getBudgetStatus = (actual: number, budget: number): MetricRating => {
  const ratio = actual / budget;
  if (ratio <= 0.8) {
    return 'good';
  }
  if (ratio <= 1.2) {
    return 'needs-improvement';
  }
  return 'poor';
};

// ====================
// Metric Card Component
// ====================

const MetricCard: React.FC<MetricCardProps> = ({
  name,
  value,
  unit,
  rating,
  budget,
  description,
}) => {
  const formattedValue = formatValue(value, unit);
  const color = getRatingColor(rating);
  const budgetStatus = budget ? getBudgetStatus(value, budget) : rating;
  const budgetColor = getRatingColor(budgetStatus);

  return (
    <div className="bg-gray-900/90 backdrop-blur-md border border-gray-700/50 rounded-lg p-3 min-w-[120px]">
      {/* Metric Header */}
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-micro text-gray-400 font-medium uppercase tracking-wider">
          {name}
        </h4>
        <div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: color }}
          title={`Rating: ${rating}`}
        />
      </div>

      {/* Metric Value */}
      <div className="mb-2">
        <div
          className="text-heading font-bold"
          style={{ color }}
        >
          {formattedValue}
        </div>

        {budget && (
          <div className="text-caption text-gray-500">
            Budget: <span style={{ color: budgetColor }}>{formatValue(budget, unit)}</span>
          </div>
        )}
      </div>

      {/* Progress Bar */}
      {budget && (
        <div className="mb-2">
          <div className="w-full bg-gray-800 rounded-full h-1.5">
            <div
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, (value / budget) * 100)}%`,
                backgroundColor: budgetColor,
              }}
            />
          </div>
        </div>
      )}

      {/* Description */}
      <div className="text-micro text-gray-500 leading-tight">
        {description}
      </div>
    </div>
  );
};

// ====================
// Performance Dashboard Component
// ====================

export const PerformanceDashboard: React.FC<PerformanceDashboardProps> = ({
  enabled = import.meta.env.DEV,
  position = 'bottom-right',
  compact = false,
}) => {
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [isVisible, setIsVisible] = useState(enabled);

  // Handle performance report updates
  const handlePerformanceReport = useCallback((newReport: PerformanceReport) => {
    setReport(newReport);
  }, []);

  // Initialize performance monitoring
  useEffect(() => {
    if (!enabled || !isVisible) {
      return;
    }

    // Initialize monitor with callback
    performanceMonitor.init(handlePerformanceReport);

    // Get initial report
    const initialReport = performanceMonitor.getReport();
    setReport(initialReport);

    // Cleanup on unmount
    return () => {
      performanceMonitor.cleanup();
    };
  }, [enabled, isVisible, handlePerformanceReport]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Toggle visibility with Ctrl/Cmd + Shift + P
      if (event.ctrlKey && event.shiftKey && event.key === 'P') {
        event.preventDefault();
        setIsVisible(prev => !prev);
      }
      // Toggle expansion with Ctrl/Cmd + Shift + E
      if (event.ctrlKey && event.shiftKey && event.key === 'E') {
        event.preventDefault();
        setIsExpanded(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  // Don't render in production or when disabled
  if (!enabled || !isVisible || !report) {
    return null;
  }

  // Position styles
  const positionClasses = {
    'top-left': 'top-4 left-4',
    'top-right': 'top-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'bottom-right': 'bottom-4 right-4',
  };

  // Get budget status
  const budgetStatus = performanceMonitor.getBudgetStatus();

  return (
    <div
      className={`fixed ${positionClasses[position]} z-maximum max-w-sm transition-all duration-300`}
      style={{
        maxHeight: isExpanded ? '80vh' : 'auto',
        overflow: isExpanded ? 'auto' : 'visible',
      }}
    >
      {/* Dashboard Header */}
      <div className="bg-gray-900/95 backdrop-blur-md border border-gray-700/50 rounded-lg mb-2">
        <div className="flex items-center justify-between p-3">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-blue-600 rounded-full animate-pulse" />
            <h3 className="text-caption font-semibold text-white">
              Performance Monitor
            </h3>
          </div>

          <div className="flex items-center space-x-2">
            {/* Toggle Expansion */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-gray-400 hover:text-white transition-colors"
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Close Dashboard */}
            <button
              onClick={() => setIsVisible(false)}
              className="text-gray-400 hover:text-white transition-colors"
              title="Close (Ctrl+Shift+P to reopen)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Quick Summary */}
        {!isExpanded && (
          <div className="px-3 pb-3 flex space-x-2 text-micro">
            <div className="flex items-center space-x-1">
              <span className="text-gray-500">LCP:</span>
              <span style={{ color: getRatingColor(budgetStatus.LCP?.status || 'good') }}>
                {report.coreWebVitals.LCP ? formatValue(report.coreWebVitals.LCP, 'ms') : 'N/A'}
              </span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="text-gray-500">Bundle:</span>
              <span className="text-white">
                {report.customMetrics.BundleSize?.total || 0}KB
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Expanded Dashboard Content */}
      {isExpanded && (
        <div className="space-y-3">
          {/* Core Web Vitals */}
          <div className="space-y-2">
            <h4 className="text-caption font-semibold text-white px-1">Core Web Vitals</h4>
            <div className="grid grid-cols-2 gap-2">
              {report.coreWebVitals.LCP && (
                <MetricCard
                  name="LCP"
                  value={report.coreWebVitals.LCP}
                  unit="ms"
                  rating={budgetStatus.LCP?.status || 'good'}
                  budget={designSystem.performance.metrics.LCP}
                  description="Largest Contentful Paint"
                />
              )}

              {report.coreWebVitals.FCP && (
                <MetricCard
                  name="FCP"
                  value={report.coreWebVitals.FCP}
                  unit="ms"
                  rating={budgetStatus.FCP?.status || 'good'}
                  budget={designSystem.performance.metrics.FCP}
                  description="First Contentful Paint"
                />
              )}

              {report.coreWebVitals.CLS !== undefined && (
                <MetricCard
                  name="CLS"
                  value={report.coreWebVitals.CLS}
                  unit=""
                  rating={budgetStatus.CLS?.status || 'good'}
                  budget={designSystem.performance.metrics.CLS}
                  description="Cumulative Layout Shift"
                />
              )}

              {report.coreWebVitals.INP && (
                <MetricCard
                  name="INP"
                  value={report.coreWebVitals.INP}
                  unit="ms"
                  rating={budgetStatus.INP?.status || 'good'}
                  budget={designSystem.performance.metrics.INP}
                  description="Interaction to Next Paint"
                />
              )}
            </div>
          </div>

          {/* Bundle Analysis */}
          {report.customMetrics.BundleSize && (
            <div className="space-y-2">
              <h4 className="text-caption font-semibold text-white px-1">Bundle Analysis</h4>
              <div className="grid grid-cols-3 gap-2">
                <MetricCard
                  name="JS"
                  value={report.customMetrics.BundleSize.js}
                  unit="KB"
                  rating={getBudgetStatus(report.customMetrics.BundleSize.js, designSystem.performance.bundles.initial)}
                  budget={designSystem.performance.bundles.initial}
                  description="JavaScript bundle"
                />

                <MetricCard
                  name="CSS"
                  value={report.customMetrics.BundleSize.css}
                  unit="KB"
                  rating={getBudgetStatus(report.customMetrics.BundleSize.css, 50)}
                  budget={50}
                  description="CSS bundle"
                />

                <MetricCard
                  name="Total"
                  value={report.customMetrics.BundleSize.total}
                  unit="KB"
                  rating={getBudgetStatus(report.customMetrics.BundleSize.total, designSystem.performance.bundles.total)}
                  budget={designSystem.performance.bundles.total}
                  description="Total bundle size"
                />
              </div>
            </div>
          )}

          {/* Memory Usage */}
          {report.customMetrics.MemoryUsage && (
            <div className="space-y-2">
              <h4 className="text-caption font-semibold text-white px-1">Memory Usage</h4>
              <MetricCard
                name="Memory"
                value={report.customMetrics.MemoryUsage.percentage}
                unit="%"
                rating={getBudgetStatus(report.customMetrics.MemoryUsage.percentage, 50)}
                budget={50}
                description={`${report.customMetrics.MemoryUsage.used}MB / ${report.customMetrics.MemoryUsage.total}MB`}
              />
            </div>
          )}

          {/* Connection Info */}
          {report.connection && (
            <div className="bg-gray-900/90 backdrop-blur-md border border-gray-700/50 rounded-lg p-3">
              <h4 className="text-caption font-semibold text-white mb-2">Connection</h4>
              <div className="text-micro text-gray-400 space-y-1">
                <div>Type: <span className="text-white">{report.connection.type}</span></div>
                <div>Downlink: <span className="text-white">{report.connection.downlink}Mbps</span></div>
                <div>RTT: <span className="text-white">{report.connection.rtt}ms</span></div>
              </div>
            </div>
          )}

          {/* Keyboard Shortcuts */}
          <div className="bg-gray-900/90 backdrop-blur-md border border-gray-700/50 rounded-lg p-3">
            <h4 className="text-caption font-semibold text-white mb-2">Shortcuts</h4>
            <div className="text-micro text-gray-400 space-y-1">
              <div><kbd className="text-white">Ctrl+Shift+P</kbd> Toggle dashboard</div>
              <div><kbd className="text-white">Ctrl+Shift+E</kbd> Expand/collapse</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformanceDashboard;