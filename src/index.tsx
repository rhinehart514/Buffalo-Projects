
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import './services/performanceMonitoring'; // Auto-initializes Web Vitals monitoring
// import { logger } from './utils/logger'; // Removed - using prodLogger instead
// import pwaService from './services/pwaService'; // Commented out - PWA not initialized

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

// PWA features temporarily disabled until assets are created
// if (process.env.NODE_ENV === 'production') {
//   pwaService.init().catch(error => {
//     logger.error('Failed to initialize PWA features:', error);
//   });
// }

// Performance monitoring removed to reduce bundle size
// reportWebVitals(sendToAnalytics);
