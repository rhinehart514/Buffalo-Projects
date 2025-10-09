import * as Sentry from '@sentry/react';
import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './App';
import './styles/globals.css';

const errorTrackingEnabled = import.meta.env['VITE_ENABLE_ERROR_TRACKING'] === 'true';
const sentryDsn = typeof import.meta.env['VITE_SENTRY_DSN'] === 'string' ? import.meta.env['VITE_SENTRY_DSN'] : '';

if (errorTrackingEnabled && sentryDsn) {
  const tracesSampleRate = Number(import.meta.env['VITE_SENTRY_TRACES_SAMPLE_RATE'] ?? '0.1');
  const replaysSessionSampleRate = Number(import.meta.env['VITE_SENTRY_REPLAY_SAMPLE_RATE'] ?? '0');
  const replaysOnErrorSampleRate = Number(import.meta.env['VITE_SENTRY_REPLAY_ERROR_SAMPLE_RATE'] ?? '1');

  Sentry.init({
    dsn: sentryDsn,
    environment: (typeof import.meta.env['VITE_SENTRY_ENVIRONMENT'] === 'string' ? import.meta.env['VITE_SENTRY_ENVIRONMENT'] : import.meta.env.MODE),
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration(),
    ],
    tracesSampleRate,
    replaysSessionSampleRate,
    replaysOnErrorSampleRate,
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
