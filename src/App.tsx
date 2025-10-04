import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import AccessibilityProvider from './components/AccessibilityProvider';
import { ClassService } from './services/classService';
import { useAuthStore } from './stores/authStore';

// Development components (removed PerformanceDashboard - available via dedicated route)

// Lazy load all routes for code splitting with webpackChunkName for better debugging
const Landing = lazy(() => import(/* webpackChunkName: "landing" */ './pages/LandingFixed'));
const Workspace = lazy(() => import(/* webpackChunkName: "workspace" */ './pages/WorkspaceOptimized'));
const CreateProject = lazy(() => import(/* webpackChunkName: "create-project" */ './pages/CreateProjectFixed'));
const Dashboard = lazy(() => import(/* webpackChunkName: "dashboard" */ './pages/Dashboard'));
const AuthenticatedDashboard = lazy(() => import(/* webpackChunkName: "auth-dashboard" */ './pages/AuthenticatedDashboard'));
const SignIn = lazy(() => import(/* webpackChunkName: "signin" */ './pages/SignInFixed'));
const Resources = lazy(() => import(/* webpackChunkName: "resources" */ './pages/ResourcesFixed'));
const PublicProjects = lazy(() => import(/* webpackChunkName: "public-projects" */ './pages/PublicProjectsFixed'));
const About = lazy(() => import(/* webpackChunkName: "about" */ './pages/AboutFixed'));
const MentorHub = lazy(() => import(/* webpackChunkName: "mentor-hub" */ './pages/MentorHub'));
const AdminPortal = lazy(() => import(/* webpackChunkName: "admin-portal" */ './components/AdminPortal'));
const QuickPublishFlow = lazy(() => import(/* webpackChunkName: "quick-publish" */ './components/import/QuickPublishFlow'));
const ProjectShowcase = lazy(() => import(/* webpackChunkName: "project-showcase" */ './components/workspace/ProjectShowcaseView'));
const ProfessorDashboard = lazy(() => import(/* webpackChunkName: "professor-dashboard" */ './pages/ProfessorDashboard'));
const ProfessorOnboarding = lazy(() => import(/* webpackChunkName: "professor-onboarding" */ './pages/ProfessorOnboarding'));
const UserProfile = lazy(() => import(/* webpackChunkName: "user-profile" */ './pages/UserProfileFixed'));
const ProfilePage = lazy(() => import(/* webpackChunkName: "profile-page" */ './pages/ProfilePage'));
const DesignSystemTest = lazy(() => import(/* webpackChunkName: "design-system" */ './pages/DesignSystemTest'));

// Loading component - minimal to prevent layout shift
const PageLoader = () => (
  <div className="w-full h-screen flex items-center justify-center bg-[#000000]">
    <div className="text-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0070f3] mx-auto mb-2"></div>
      <p className="text-[#a3a3a3] text-sm">Loading...</p>
    </div>
  </div>
);

// 404 Page Component
const NotFoundPage = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#000000] text-white">
    <div className="text-center">
      <h1 className="text-6xl font-bold mb-4">404</h1>
      <p className="text-xl mb-4">Page not found</p>
      <a href="/" className="text-[#0070f3] hover:underline">Return to Home</a>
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
              <Route path="/design-system" element={<DesignSystemTest />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AccessibilityProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
