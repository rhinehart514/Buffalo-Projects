import { onCLS, onINP, onFCP, onLCP, onTTFB, Metric } from 'web-vitals';

const vitalsUrl = 'https://vitals.vercel-analytics.com/v1/vitals';

function getConnectionSpeed() {
  const nav = navigator as any;
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  return conn ? conn.effectiveType : 'unknown';
}

const reportWebVitals = (onPerfEntry?: (metric: Metric) => void) => {
  if (onPerfEntry && onPerfEntry instanceof Function) {
    onCLS(onPerfEntry);
    onINP(onPerfEntry);
    onFCP(onPerfEntry);
    onLCP(onPerfEntry);
    onTTFB(onPerfEntry);
  }
};

// Send metrics to analytics endpoint (optional)
export const sendToAnalytics = (metric: Metric) => {
  const body = {
    dsn: process.env.NODE_ENV === 'production' ? 'buffalo-projects' : 'dev',
    id: metric.id,
    page: window.location.pathname,
    href: window.location.href,
    event_name: metric.name,
    value: metric.value.toString(),
    speed: getConnectionSpeed(),
  };

  // Only log in development, in production you'd send to an analytics service
  if (process.env.NODE_ENV === 'development') {
    console.log('[Web Vitals]', metric.name, metric.value, metric.rating);
  }
  
  // In production, you could send to an analytics endpoint
  // if (process.env.NODE_ENV === 'production') {
  //   fetch(vitalsUrl, {
  //     method: 'POST',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify(body),
  //   }).catch((error) => console.error('[Analytics]', error));
  // }
};

export default reportWebVitals;