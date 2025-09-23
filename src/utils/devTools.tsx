// Development-only utilities that will be tree-shaken in production
export const isDevelopment = process.env.NODE_ENV === 'development';

// Development logging that gets removed in production
export const devLog = (...args: any[]) => {
  if (isDevelopment) {
    // eslint-disable-next-line no-console
    console.log('[DEV]', ...args);
  }
};

export const devWarn = (...args: any[]) => {
  if (isDevelopment) {
     
    console.warn('[DEV]', ...args);
  }
};

export const devError = (...args: any[]) => {
  if (isDevelopment) {
     
    console.error('[DEV]', ...args);
  }
};

// Performance monitoring for development
export const perfMark = (name: string) => {
  if (isDevelopment && 'performance' in window) {
    performance.mark(name);
  }
};

export const perfMeasure = (name: string, startMark: string, endMark: string) => {
  if (isDevelopment && 'performance' in window) {
    performance.measure(name, startMark, endMark);
    const measures = performance.getEntriesByName(name);
    devLog(`Performance: ${name} took ${measures[0]?.duration.toFixed(2)}ms`);
  }
};

// Bundle size analyzer helper
export const logChunkInfo = () => {
  if (isDevelopment) {
    devLog('Chunk loading info:', {
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href
    });
  }
};

// Development-only component debugging
import React from 'react';

export const DebugComponent = ({ children, name }: { children: React.ReactNode; name: string }) => {
  if (isDevelopment) {
    devLog(`Rendering component: ${name}`);
  }
  return <>{children}</>;
};
