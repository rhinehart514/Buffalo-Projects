import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ErrorBoundary from './components/ErrorBoundary';
import AccessibilityProvider from './components/AccessibilityProvider';
import { ClassService } from './services/classService';
import { useAuthStore } from './stores/authStore';

// Development components (removed PerformanceDashboard - available via dedicated route)

// Lazy load all routes for code splitting with webpackChunkName for better debugging
const Landing = lazy(() => import(/* webpackChunkName: "landing" */ './pages/LandingRedesigned'));
const Workspace = lazy(() => import(/* webpackChunkName: "workspace" */ './pages/WorkspaceOptimized'));
const CreateProject = lazy(() => import(/* webpackChunkName: "create-project" */ './pages/CreateProject'));
const Dashboard = lazy(() => import(/* webpackChunkName: "dashboard" */ './pages/Dashboard'));
const AuthenticatedDashboard = lazy(() => import(/* webpackChunkName: "auth-dashboard" */ './pages/AuthenticatedDashboard'));
const SignIn = lazy(() => import(/* webpackChunkName: "signin" */ './pages/SignIn'));
const Resources = lazy(() => import(/* webpackChunkName: "resources" */ './pages/Resources'));
const PublicProjects = lazy(() => import(/* webpackChunkName: "public-projects" */ './pages/PublicProjects'));
const About = lazy(() => import(/* webpackChunkName: "about" */ './pages/About'));
const MentorHub = lazy(() => import(/* webpackChunkName: "mentor-hub" */ './pages/MentorHub'));
const AdminPortal = lazy(() => import(/* webpackChunkName: "admin-portal" */ './components/AdminPortal'));
const QuickPublishFlow = lazy(() => import(/* webpackChunkName: "quick-publish" */ './components/import/QuickPublishFlow'));
const ProjectShowcase = lazy(() => import(/* webpackChunkName: "project-showcase" */ './components/workspace/ProjectShowcaseView'));
const ProfessorDashboard = lazy(() => import(/* webpackChunkName: "professor-dashboard" */ './pages/ProfessorDashboard'));
const ProfessorOnboarding = lazy(() => import(/* webpackChunkName: "professor-onboarding" */ './pages/ProfessorOnboarding'));
const UserProfile = lazy(() => import(/* webpackChunkName: "user-profile" */ './pages/UserProfile'));
const ProfilePage = lazy(() => import(/* webpackChunkName: "profile-page" */ './pages/ProfilePage'));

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
  const { initialize } = useAuthStore();

  // Initialize default classes and auth on app start
  useEffect(() => {
    ClassService.initializeDefaultClasses();
    initialize();
  }, [initialize]);

  return (
    <ErrorBoundary>
      <Router>
        <AccessibilityProvider>
          <AnimatePresence mode="wait">
            <Suspense fallback={<PageLoader />}>
              <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/create" element={<CreateProject />} />
              <Route path="/workspace/new" element={<CreateProject />} />
              <Route path="/workspace/:code" element={<Workspace />} />
              <Route path="/showcase/:code" element={<ProjectShowcase />} />
              <Route path="/p/:code" element={<ProfilePage />} />
              <Route path="/import" element={<QuickPublishFlow />} />
              <Route path="/dashboard" element={<AuthenticatedDashboard />} />
              <Route path="/dashboard/basic" element={<Dashboard />} />
              <Route path="/projects" element={<PublicProjects />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/resources/:category" element={<Resources />} />
              <Route path="/about" element={<About />} />
              <Route path="/mentor" element={<MentorHub />} />
              <Route path="/admin" element={<AdminPortal />} />
              <Route path="/professor" element={<ProfessorOnboarding />} />
              <Route path="/professor/:classCode" element={<ProfessorDashboard />} />
              <Route path="/profile" element={<UserProfile />} />
              <Route path="/profile/:userId" element={<UserProfile />} />
              <Route path="/settings" element={<UserProfile />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </AccessibilityProvider>

      {/* Development Performance Dashboard available via /dev route if needed */}
      </Router>
    </ErrorBoundary>
  );
}

export default App;
