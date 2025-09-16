import { useEffect, useState, lazy, Suspense } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAppStore } from '../stores/appStore';
import { useAuthStore } from '../stores/authStore';
import { ProjectService } from '../services/projectService';
import { ClassService } from '../services/classService';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

// Lazy load heavy components for better performance
const BusinessModelCanvas = lazy(() => import('../components/tools/BusinessModelCanvas'));
const ProjectJournal = lazy(() => import('../components/tools/ProjectJournal'));
const LeanCanvas = lazy(() => import('../components/tools/LeanCanvas'));
const CustomerInterviewGuide = lazy(() => import('../components/tools/CustomerInterviewGuide'));
const MVPPlanner = lazy(() => import('../components/tools/MVPPlanner'));
const DocumentManager = lazy(() => import('../components/tools/DocumentManager'));
const ContextNotesManager = lazy(() => import('../components/tools/ContextNotesManager'));
const ContextOnboarding = lazy(() => import('../components/onboarding/ContextOnboarding'));
const SmartWorkspaceOverview = lazy(() => import('../components/workspace/SmartWorkspaceOverview'));
const AIBusinessAdvisor = lazy(() => import('../components/workspace/AIBusinessAdvisor'));
const ProjectProfileView = lazy(() => import('../components/workspace/ProjectProfileView'));

// Loading component for Suspense
const ToolLoader = () => (
  <div className="flex items-center justify-center h-64">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
      <p className="text-gray-500">Loading tool...</p>
    </div>
  </div>
);

type ActivityType = 'canvas' | 'lean-canvas' | 'interview-guide' | 'mvp-planner' | 'documents' | 'journal' | 'overview' | 'profile';
type WorkspaceMode = 'building' | 'showcase' | 'portfolio';

const WorkspaceOptimized = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  // Zustand stores
  const { workspace, setWorkspace, updateWorkspace } = useWorkspaceStore();
  const { isLoading, setLoading, error, setError, clearError } = useAppStore();
  const { isAuthenticated, user, addProjectCode } = useAuthStore();
  
  // Local state
  const [currentActivity, setCurrentActivity] = useState<ActivityType>('overview');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('building');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [needsContextSetup, setNeedsContextSetup] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  
  useEffect(() => {
    // Check for mode parameter
    const mode = searchParams.get('mode');
    if (mode === 'showcase') {
      setWorkspaceMode('showcase');
      setCurrentActivity('profile');
    } else if (mode === 'portfolio') {
      setWorkspaceMode('portfolio');
      setCurrentActivity('profile');
    }
    
    // Always try to load the workspace if we have a code
    if (code && code !== 'new') {
      // Check if we already have this workspace in store
      if (workspace && workspace.code === code) {
        setLoading(false);
        return;
      }
      loadWorkspace(code);
    } else if (code === 'new') {
      // Redirect to create page
      navigate('/create', { replace: true });
    } else {
      setLoading(false);
    }
  }, [code, searchParams]);
  
  const loadWorkspace = async (projectCode: string) => {
    try {
      setLoading(true, 'Loading workspace...');
      
      // Validate code format
      if (!ProjectService.validateProjectCode(projectCode)) {
        setError('Invalid project code format. Expected: BUF-XXXX');
        return;
      }
      
      const ws = ProjectService.getWorkspace(projectCode);
      if (!ws) {
        setError('Project not found. Please check your code and try again.');
        return;
      }
      
      setWorkspace(ws);
      clearError();
      
      // Add to recent projects
      ProjectService.addToRecentProjects(ws.code);
      
      // Check if workspace needs context setup
      const needsSetup = ProjectService.needsContextSetup(ws);
      setNeedsContextSetup(needsSetup);
      if (needsSetup) {
        setShowOnboarding(true);
      }
    } catch (err) {
      setError('Failed to load project. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  
  const handleSave = async () => {
    if (!workspace) return;
    
    setSaveStatus('saving');
    try {
      ProjectService.saveWorkspace(workspace);
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      setError('Failed to save workspace');
    }
  };
  
  // Auto-save effect
  useEffect(() => {
    if (!workspace) return;
    
    const saveTimer = setTimeout(() => {
      handleSave();
    }, 2000); // Auto-save after 2 seconds of inactivity
    
    return () => clearTimeout(saveTimer);
  }, [workspace]);
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-400">{useAppStore.getState().loadingMessage || 'Loading...'}</p>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4">
        <Card className="max-w-md w-full">
          <div className="text-center p-8">
            <div className="text-6xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-white mb-4">Error</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <div className="space-y-3">
              <Button onClick={() => navigate('/')} variant="primary" className="w-full">
                Return Home
              </Button>
              <Button 
                onClick={() => {
                  clearError();
                  if (code && code !== 'new') {
                    loadWorkspace(code);
                  }
                }} 
                variant="secondary" 
                className="w-full"
              >
                Try Again
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }
  
  
  if (!workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <Card className="max-w-md w-full p-8 text-center">
          <h2 className="text-2xl font-bold text-white mb-4">No Workspace Loaded</h2>
          <p className="text-gray-400 mb-6">Please create a new project or enter a valid code.</p>
          <Button onClick={() => navigate('/')} variant="primary" className="w-full">
            Return Home
          </Button>
        </Card>
      </div>
    );
  }
  
  // Activity components mapping
  const ActivityComponent = () => {
    switch (currentActivity) {
      case 'overview':
        return <SmartWorkspaceOverview workspace={workspace} />;
      case 'canvas':
        return <BusinessModelCanvas />;
      case 'lean-canvas':
        return <LeanCanvas />;
      case 'interview-guide':
        return <CustomerInterviewGuide />;
      case 'mvp-planner':
        return <MVPPlanner />;
      case 'documents':
        return <DocumentManager />;
      case 'journal':
        return <ProjectJournal />;
      case 'profile':
        return <ProjectProfileView workspace={workspace} mode={workspaceMode} />;
      default:
        return <SmartWorkspaceOverview workspace={workspace} />;
    }
  };
  
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="fixed top-0 w-full z-40 bg-black/80 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold">{workspace.projectName}</h1>
            <span className="text-xs text-gray-500 font-mono bg-zinc-800 px-2 py-1 rounded">
              {workspace.code}
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Save status indicator */}
            <div className="text-xs text-gray-500">
              {saveStatus === 'saving' && '💾 Saving...'}
              {saveStatus === 'saved' && '✓ Saved'}
              {saveStatus === 'error' && '❌ Save failed'}
            </div>
            
            {isAuthenticated ? (
              <>
                <Button onClick={() => navigate('/dashboard')} variant="secondary" size="sm">
                  My Dashboard
                </Button>
                <span className="text-xs text-gray-500">
                  {user?.name}
                </span>
              </>
            ) : (
              <>
                <Button onClick={() => navigate('/dashboard/basic')} variant="secondary" size="sm">
                  All Projects
                </Button>
                <Button onClick={() => navigate('/signin')} variant="primary" size="sm">
                  Sign In
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      
      {/* Workspace content */}
      <div className="flex pt-16">
        {/* Sidebar */}
        <aside className="w-64 h-[calc(100vh-4rem)] bg-zinc-900 border-r border-zinc-800 overflow-y-auto">
          <nav className="p-4 space-y-2">
            {[
              { id: 'overview', label: 'Overview', icon: '🏠' },
              { id: 'canvas', label: 'Business Model Canvas', icon: '📊' },
              { id: 'lean-canvas', label: 'Lean Canvas', icon: '🚀' },
              { id: 'interview-guide', label: 'Customer Interviews', icon: '👥' },
              { id: 'mvp-planner', label: 'MVP Planner', icon: '⚡' },
              { id: 'documents', label: 'Documents', icon: '📄' },
              { id: 'journal', label: 'Journal', icon: '📝' },
              { id: 'profile', label: 'Public Profile', icon: '🌐' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setCurrentActivity(item.id as ActivityType)}
                className={`w-full text-left px-4 py-2 rounded-lg transition-colors ${
                  currentActivity === item.id
                    ? 'bg-zinc-800 text-white'
                    : 'text-gray-400 hover:bg-zinc-800/50 hover:text-white'
                }`}
              >
                <span className="mr-3">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>
          
          {/* AI Advisor */}
          <div className="p-4 border-t border-zinc-800">
            <Suspense fallback={<div className="text-gray-500 text-sm">Loading AI...</div>}>
              <AIBusinessAdvisor workspace={workspace} />
            </Suspense>
          </div>
        </aside>
        
        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentActivity}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Suspense fallback={<ToolLoader />}>
                  <ActivityComponent />
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
      
      {/* Onboarding modal */}
      {showOnboarding && (
        <Suspense fallback={<ToolLoader />}>
          <ContextOnboarding
            onComplete={(contextData) => {
              if (workspace) {
                const updatedWorkspace = {
                  ...workspace,
                  documents: contextData.documents,
                  contextNotes: contextData.contextNotes
                };
                setWorkspace(updatedWorkspace);
                ProjectService.saveWorkspace(updatedWorkspace);
              }
              setShowOnboarding(false);
              setNeedsContextSetup(false);
            }}
            onSkip={() => {
              setShowOnboarding(false);
              setNeedsContextSetup(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default WorkspaceOptimized;