import * as Sentry from '@sentry/react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { toast } from 'sonner';

import AccessibilityProvider from './components/AccessibilityProvider';
import ErrorBoundary from './components/ErrorBoundary';

import AppFooter from '@/components/common/AppFooter';
import { PlatformNav } from '@/components/navigation/PlatformNav';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { pageVariants } from '@/lib/motion';
import AnalyticsService from '@/services/analyticsService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

// Lazy load pages
const Landing = lazy(() => import('./pages/Landing'));
const SignIn = lazy(() => import('./pages/SignIn'));
const SignUp = lazy(() => import('./pages/SignUp'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Workspace = lazy(() => import('./pages/Workspace'));
const About = lazy(() => import('./pages/About'));
const PublicProjects = lazy(() => import('./pages/PublicProjects'));
const Resources = lazy(() => import('./pages/Resources'));
const PublicProjectDetail = lazy(() => import('./pages/PublicProjectDetail'));
const Groups = lazy(() => import('./pages/Groups'));
const WorkspaceComponent = Workspace; // alias for reuse in workspace route

// Loading component
const PageLoader = () => (
  <div className="flex h-screen w-full items-center justify-center bg-[#0b0d0f]">
    <div className="text-center">
      <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-primary"></div>
      <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Loading Buffalo Projects</p>
    </div>
  </div>
);

function PageTransition({ children }: { children: ReactNode }) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className="w-full">{children}</div>;
  }

  return (
    <motion.div
      className="w-full"
      variants={pageVariants}
      initial="initial"
      animate="enter"
      exit="exit"
    >
      {children}
    </motion.div>
  );
}

// Protected Route wrapper
function ProtectedRoute({ component: Component }: { component: ComponentType }) {
  const { user, loading } = useAuthStore();

  if (loading) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/signin" replace />;
  }

  return (
    <PageTransition>
      <Component />
    </PageTransition>
  );
}

// Public Route wrapper (redirect to dashboard if already logged in)
function PublicRoute({ component: Component }: { component: ComponentType }) {
  const { user, loading } = useAuthStore();

  if (loading) {
    return <PageLoader />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <PageTransition>
      <Component />
    </PageTransition>
  );
}

// 404 Page
const NotFound = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="text-center space-y-4">
      <h1 className="font-display text-6xl font-semibold text-foreground">404</h1>
      <p className="text-base text-muted-foreground">The page you were looking for has pivoted.</p>
      <a
        href="/"
        className="font-medium text-primary transition-colors hover:text-primary/80 hover:underline"
      >
        Return Home →
      </a>
    </div>
  </div>
);

function WorkspaceRoute() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { loading: authLoading } = useAuthStore();
  const {
    currentWorkspace,
    loadWorkspace,
    loading: workspaceLoading,
    error,
    clearError,
  } = useWorkspaceStore();
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    if (!code) {
      return;
    }

    let isMounted = true;

    const load = async () => {
      try {
        await loadWorkspace(code);
      } finally {
        if (isMounted) {
          setInitializing(false);
        }
      }
    };

    void load();

    return () => {
      isMounted = false;
    };
  }, [code, loadWorkspace]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const workspaceLoaded = currentWorkspace && currentWorkspace.code === code;
  const isLoading = authLoading || workspaceLoading || initializing;

  if (isLoading) {
    return <PageLoader />;
  }

  if (!workspaceLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="space-y-4 text-center">
          <h2 className="font-display text-2xl text-foreground">Workspace not found</h2>
          <p className="text-sm text-muted-foreground">
            We couldn&apos;t find workspace <span className="font-medium">{code}</span>. Double-check the code or request a new invite.
          </p>
          <Button onClick={() => { void navigate('/'); }} className="rounded-full px-4 text-sm">
            Return home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <WorkspaceComponent />
    </PageTransition>
  );
}

function AppShell() {
  const location = useLocation();
  const { user } = useAuthStore();
  const errorTrackingEnabled = import.meta.env['VITE_ENABLE_ERROR_TRACKING'] === 'true';

  useEffect(() => {
    void AnalyticsService.initialize();
  }, []);

  useEffect(() => {
    const pathWithQuery = `${location.pathname}${location.search}`;
    AnalyticsService.pageView(pathWithQuery, document.title);

    if (errorTrackingEnabled) {
      Sentry.setTag('route', location.pathname);
    }
  }, [location.pathname, location.search, errorTrackingEnabled]);

  useEffect(() => {
    if (user?.uid) {
      const props: Parameters<typeof AnalyticsService.identify>[1] = {
        ...(user.entrepreneurshipExperience ? { role: user.entrepreneurshipExperience } : {}),
        ...(user.buffaloConnection ? { organization: user.buffaloConnection } : {}),
      };
      AnalyticsService.identify(user.uid, props);

      if (errorTrackingEnabled) {
        Sentry.setUser({
          id: user.uid,
          ...(user.email ? { email: user.email } : {}),
        });
        if (user.entrepreneurshipExperience) {
          Sentry.setTag('user_role', user.entrepreneurshipExperience);
        } else {
          Sentry.setTag('user_role', 'unspecified');
        }
      }
    } else {
      AnalyticsService.reset();
      if (errorTrackingEnabled) {
        Sentry.setUser(null);
        Sentry.setTag('user_role', 'anonymous');
      }
    }
  }, [user?.uid, user?.email, user?.entrepreneurshipExperience, user?.buffaloConnection, errorTrackingEnabled]);

  return (
    <AccessibilityProvider>
      <PlatformNav />
      <div id="main-content" role="main" className="min-h-screen bg-background pt-20">
        <Suspense fallback={<PageLoader />}>
          <AnimatePresence mode="wait" initial={false}>
            <Routes location={location} key={location.pathname}>
              {/* Public routes */}
              <Route path="/" element={<PageTransition><Landing /></PageTransition>} />
              <Route path="/about" element={<PageTransition><About /></PageTransition>} />
              <Route path="/projects" element={<PageTransition><PublicProjects /></PageTransition>} />
              <Route path="/resources" element={<PageTransition><Resources /></PageTransition>} />
              <Route path="/projects/:code" element={<PageTransition><PublicProjectDetail /></PageTransition>} />

              {/* Auth routes - redirect to dashboard if already logged in */}
              <Route path="/signin" element={<PublicRoute component={SignIn} />} />
              <Route path="/signup" element={<PublicRoute component={SignUp} />} />

              {/* Protected routes - require authentication */}
              <Route path="/dashboard" element={<ProtectedRoute component={Dashboard} />} />
              <Route path="/groups" element={<ProtectedRoute component={Groups} />} />

              {/* Workspace route supports offline-first access */}
              <Route path="/workspace/:code" element={<WorkspaceRoute />} />

              {/* 404 */}
              <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </div>
      <AppFooter />
      <Toaster />
    </AccessibilityProvider>
  );
}

function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <ErrorBoundary>
      <Router>
        <AppShell />
      </Router>
    </ErrorBoundary>
  );
}

export default App;
