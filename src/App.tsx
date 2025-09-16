import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ErrorBoundary from './components/ErrorBoundary';
import { ClassService } from './services/classService';

// Lazy load all routes for code splitting with webpackChunkName for better debugging
const Landing = lazy(() => import(/* webpackChunkName: "landing" */ './pages/Landing'));
const Workspace = lazy(() => import(/* webpackChunkName: "workspace" */ './pages/WorkspaceOptimized'));
const CreateProject = lazy(() => import(/* webpackChunkName: "create-project" */ './pages/CreateProject'));
const Dashboard = lazy(() => import(/* webpackChunkName: "dashboard" */ './pages/Dashboard'));
const AuthenticatedDashboard = lazy(() => import(/* webpackChunkName: "auth-dashboard" */ './pages/AuthenticatedDashboard'));
const SignIn = lazy(() => import(/* webpackChunkName: "signin" */ './pages/SignIn'));
const Resources = lazy(() => import(/* webpackChunkName: "resources" */ './pages/Resources'));
const PublicProjects = lazy(() => import(/* webpackChunkName: "public-projects" */ './pages/PublicProjects'));
const About = lazy(() => import(/* webpackChunkName: "about" */ './pages/About'));
const MentorHub = lazy(() => import(/* webpackChunkName: "mentor-hub" */ './pages/MentorHub'));
const TeacherPortal = lazy(() => import(/* webpackChunkName: "teacher-portal" */ './components/TeacherPortal'));
const QuickPublishFlow = lazy(() => import(/* webpackChunkName: "quick-publish" */ './components/import/QuickPublishFlow'));

// Loading component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#000000]">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0070f3] mx-auto mb-4"></div>
      <p className="text-[#a3a3a3]">Loading...</p>
    </div>
  </div>
);

function App() {
  // Initialize default classes on app start
  useEffect(() => {
    ClassService.initializeDefaultClasses();
  }, []);

  return (
    <ErrorBoundary>
      <Router>
        <AnimatePresence mode="wait">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/create" element={<CreateProject />} />
              <Route path="/workspace/new" element={<CreateProject />} />
              <Route path="/workspace/:code" element={<Workspace />} />
              <Route path="/import" element={<QuickPublishFlow />} />
              <Route path="/dashboard" element={<AuthenticatedDashboard />} />
              <Route path="/dashboard/basic" element={<Dashboard />} />
              <Route path="/projects" element={<PublicProjects />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/resources/:category" element={<Resources />} />
              <Route path="/about" element={<About />} />
              <Route path="/mentor" element={<MentorHub />} />
              <Route path="/teacher" element={<TeacherPortal />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
