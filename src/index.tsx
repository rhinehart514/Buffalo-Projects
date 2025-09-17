
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';
// Removed web-vitals to reduce bundle size
// import reportWebVitals, { sendToAnalytics } from './utils/reportWebVitals';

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

// Performance monitoring removed to reduce bundle size
// reportWebVitals(sendToAnalytics);
