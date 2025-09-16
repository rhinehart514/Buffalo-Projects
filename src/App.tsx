import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ErrorBoundary from './components/ErrorBoundary';

// Lazy load all routes for code splitting
const HomePage = lazy(() => import('./pages/HomePage'));
const Resources = lazy(() => import('./pages/Resources'));
const About = lazy(() => import('./pages/About'));

// Loading component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-900">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
      <p className="text-gray-400">Loading...</p>
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <AnimatePresence mode="wait">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/resources/:category" element={<Resources />} />
              <Route path="/about" element={<About />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
