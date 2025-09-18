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
import useMobileDetect from '../hooks/useMobileDetect';
import type { ProjectDocument, JournalEntry } from '../types';

// Lazy load heavy components for better performance
const BusinessModelCanvas = lazy(() => import('../components/tools/BusinessModelCanvasAdaptive'));
const ProjectJournal = lazy(() => import('../components/tools/ProjectJournal'));
const LeanCanvas = lazy(() => import('../components/tools/LeanCanvas'));
const CustomerInterviewGuide = lazy(() => import('../components/tools/CustomerInterviewGuide'));
const MVPPlanner = lazy(() => import('../components/tools/MVPPlanner'));
const DocumentManager = lazy(() => import('../components/tools/DocumentManager'));
const ContextOnboarding = lazy(() => import('../components/onboarding/ContextOnboarding'));
const SmartWorkspaceOverview = lazy(() => import('../components/workspace/SmartWorkspaceOverview'));
const AIBusinessAdvisor = lazy(() => import('../components/workspace/AIBusinessAdvisor'));
const ProjectProfileView = lazy(() => import('../components/workspace/ProjectProfileView'));
const MobileNavigation = lazy(() => import('../components/navigation/MobileNavigation'));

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

  // Mobile detection
  const { isMobile, isTablet } = useMobileDetect();
  const isMobileDevice = isMobile || isTablet;

  // Zustand stores
  const { workspace, setWorkspace } = useWorkspaceStore();
  const { isLoading, setLoading, error, setError, clearError } = useAppStore();
  const { isAuthenticated, user } = useAuthStore();

  // Local state
  const [currentActivity, setCurrentActivity] = useState<ActivityType>('overview');
  const [_workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('building');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [_needsContextSetup, setNeedsContextSetup] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [classInfo, setClassInfo] = useState<any>(null);
  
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

      // Load class info if this is a class project
      if (ws.classCode) {
        const classData = ClassService.getClassByCode(ws.classCode);
        setClassInfo(classData);
      }
      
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
    if (!workspace) {return;}
    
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
    if (!workspace) {return;}
    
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
        return <SmartWorkspaceOverview workspace={workspace} onToolSelect={(toolId) => setCurrentActivity(toolId as ActivityType)} />;
      case 'canvas':
        return (
          <div className="flex gap-6">
            <div className="flex-1">
              <BusinessModelCanvas
                projectCode={workspace.code}
                initialData={workspace.bmcData}
                onStateChange={(newData) => {
                  const updatedWorkspace = { ...workspace, bmcData: newData };
                  setWorkspace(updatedWorkspace);
                  ProjectService.saveWorkspace(updatedWorkspace);
                }}
                workspaceContext={workspace}
              />
            </div>
            <div className="w-96">
              <Suspense fallback={<div className="text-gray-500 text-sm">Loading AI...</div>}>
                <AIBusinessAdvisor
                  bmcData={workspace.bmcData}
                  projectName={workspace.projectName}
                />
              </Suspense>
            </div>
          </div>
        );
      case 'lean-canvas':
        return (
          <LeanCanvas
            projectCode={workspace.code}
            initialData={workspace.leanCanvasData}
            onStateChange={(newData) => {
              const updatedWorkspace = { ...workspace, leanCanvasData: newData };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
            workspaceContext={workspace}
          />
        );
      case 'interview-guide':
        return (
          <CustomerInterviewGuide
            projectCode={workspace.code}
            interviews={workspace.interviews || []}
            onSaveInterview={(interview) => {
              const updatedWorkspace = {
                ...workspace,
                interviews: [...(workspace.interviews || []), interview]
              };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
            workspaceContext={workspace}
          />
        );
      case 'mvp-planner':
        return (
          <MVPPlanner
            projectCode={workspace.code}
            initialData={workspace.mvpPlan}
            onStateChange={(newPlan) => {
              const updatedWorkspace = { ...workspace, mvpPlan: newPlan };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
            workspaceContext={workspace}
          />
        );
      case 'documents':
        return (
          <DocumentManager
            projectCode={workspace.code}
            documents={workspace.documents || []}
            onDocumentsChange={(updatedDocuments: ProjectDocument[]) => {
              const updatedWorkspace = { ...workspace, documents: updatedDocuments };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
          />
        );
      case 'journal':
        return (
          <ProjectJournal
            projectCode={workspace.code}
            entries={workspace.journal || []}
            onAddEntry={(content) => {
              const newEntry: JournalEntry = {
                id: `entry_${Date.now()}`,
                content,
                timestamp: new Date().toISOString(),
                linkedVersion: undefined
              };
              const updatedWorkspace = {
                ...workspace,
                journal: [...(workspace.journal || []), newEntry]
              };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
            onUpdateEntry={(id, content) => {
              const updatedJournal = (workspace.journal || []).map(entry =>
                entry.id === id ? { ...entry, content } : entry
              );
              const updatedWorkspace = { ...workspace, journal: updatedJournal };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
            onDeleteEntry={(id) => {
              const updatedJournal = (workspace.journal || []).filter(entry => entry.id !== id);
              const updatedWorkspace = { ...workspace, journal: updatedJournal };
              setWorkspace(updatedWorkspace);
              ProjectService.saveWorkspace(updatedWorkspace);
            }}
          />
        );
      case 'profile':
        return <ProjectProfileView workspace={workspace} onModeChange={() => {}} />
      default:
        return <SmartWorkspaceOverview workspace={workspace} onToolSelect={(toolId) => setCurrentActivity(toolId as ActivityType)} />;
    }
  };
  
  // Determine if this is a class workspace
  const isClassWorkspace = workspace?.classCode && classInfo;

  return (
    <div className={`min-h-screen text-white transition-colors duration-300 ${
      isClassWorkspace
        ? 'bg-gradient-to-br from-indigo-950 via-slate-900 to-black'
        : 'bg-black'
    }`}>
      {/* Header */}
      <header className={`fixed top-0 w-full z-40 backdrop-blur-md border-b transition-all duration-300 ${
        isClassWorkspace
          ? 'bg-indigo-950/80 border-indigo-800/50'
          : 'bg-black/80 border-zinc-800'
      }`}>
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {isClassWorkspace && (
              <div className="flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-lg">
                <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                </svg>
                <div className="text-xs">
                  <div className="text-indigo-300 font-medium">{classInfo?.name || 'Class Project'}</div>
                  <div className="text-indigo-400/70">{classInfo?.instructor || 'Academic'}</div>
                </div>
              </div>
            )}
            <h1 className="text-lg font-semibold">{workspace.projectName}</h1>
            <span className={`text-xs font-mono px-2 py-1 rounded transition-colors ${
              isClassWorkspace
                ? 'bg-indigo-900/50 text-indigo-300 border border-indigo-700/30'
                : 'text-gray-500 bg-zinc-800'
            }`}>
              {workspace.code}
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Save status indicator */}
            <div className="text-xs text-gray-500">
              {saveStatus === 'saving' && '💾 Saving context...'}
              {saveStatus === 'saved' && '✓ Context preserved'}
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
        {/* Sidebar - Hidden on mobile */}
        {!isMobileDevice && (
          <aside className={`w-64 h-[calc(100vh-4rem)] border-r overflow-y-auto transition-all duration-300 ${
            isClassWorkspace
              ? 'bg-indigo-950/50 border-indigo-800/30'
              : 'bg-zinc-900 border-zinc-800'
          }`}>
          <nav className="p-4 space-y-2">
            {/* Class Info Badge */}
            {isClassWorkspace && (
              <div className="mb-4 p-3 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  <span className="text-xs text-indigo-300">Active Class Session</span>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-gray-400">
                    <span className="text-indigo-400">Due:</span> {classInfo?.currentAssignment?.dueDate || 'No deadline'}
                  </div>
                  <div className="text-xs text-gray-400">
                    <span className="text-indigo-400">Stage:</span> {(workspace as any).stage || 'Ideation'}
                  </div>
                </div>
              </div>
            )}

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
                className={`w-full text-left px-4 py-2 rounded-lg transition-all duration-200 ${
                  currentActivity === item.id
                    ? isClassWorkspace
                      ? 'bg-indigo-500/20 text-white border border-indigo-500/30'
                      : 'bg-zinc-800 text-white'
                    : isClassWorkspace
                      ? 'text-indigo-200/60 hover:bg-indigo-500/10 hover:text-indigo-200 hover:border-l-2 hover:border-indigo-400'
                      : 'text-gray-400 hover:bg-zinc-800/50 hover:text-white'
                }`}
              >
                <span className="mr-3">{item.icon}</span>
                {item.label}
              </button>
            ))}

            {/* Class-specific help section */}
            {isClassWorkspace && (
              <div className="mt-6 mx-4 p-3 bg-gradient-to-r from-purple-500/5 to-indigo-500/5 border border-purple-500/20 rounded-lg">
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-purple-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="text-xs text-purple-300 font-medium mb-1">Need Help?</p>
                    <p className="text-xs text-purple-200/60 leading-relaxed">
                      Your instructor can see your progress. Use the Journal to document your thinking!
                    </p>
                  </div>
                </div>
              </div>
            )}
          </nav>
          </aside>
        )}
        
        {/* Main content */}
        <main className={`flex-1 overflow-y-auto transition-all duration-300 ${
          isClassWorkspace ? 'bg-gradient-to-br from-transparent to-indigo-950/20' : ''
        }`}>
          <div className="max-w-6xl mx-auto p-8">
            {/* Class Assignment Banner */}
            {isClassWorkspace && classInfo?.currentAssignment && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 border border-indigo-500/20 rounded-xl"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-medium text-indigo-300 mb-1">
                      📚 Current Assignment: {classInfo.currentAssignment.title}
                    </h3>
                    <p className="text-xs text-indigo-200/60">
                      {classInfo.currentAssignment.description}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-indigo-400 font-medium">
                      Due: {new Date(classInfo.currentAssignment.dueDate).toLocaleDateString()}
                    </div>
                    <div className="text-xs text-indigo-300/60 mt-1">
                      Progress tracked by instructor
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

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

      {/* Mobile Navigation - Only shown on mobile devices */}
      {isMobileDevice && (
        <Suspense fallback={null}>
          <MobileNavigation
            projectCode={workspace?.code}
            onToolChange={(tool) => {
              setCurrentActivity(tool as ActivityType);
            }}
          />
        </Suspense>
      )}

      {/* Onboarding modal */}
      {showOnboarding && (
        <Suspense fallback={<ToolLoader />}>
          <ContextOnboarding
            workspace={workspace!}
            onComplete={(contextData: any) => {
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