import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace as WorkspaceType, CanvasState, ContextNote, ProjectDocument } from '../types';
import { ProjectService } from '../services/projectService';
import { ClassService } from '../services/classService';
import useWorkspaceSaver from '../hooks/useWorkspaceSaver';

// Lazy load components for performance
const BusinessModelCanvas = lazy(() => import('../components/tools/BusinessModelCanvasRedesigned'));
const ProjectJournal = lazy(() => import('../components/tools/ProjectJournal'));
const LeanCanvas = lazy(() => import('../components/tools/LeanCanvas'));
const CustomerInterviewGuide = lazy(() => import('../components/tools/CustomerInterviewGuide'));
const MVPPlanner = lazy(() => import('../components/tools/MVPStrategicPlanner'));
const DocumentHub = lazy(() => import('../components/tools/DocumentHub'));
const ContextOnboarding = lazy(() => import('../components/onboarding/ContextOnboarding'));
const SmartWorkspaceOverview = lazy(() => import('../components/workspace/SmartDashboard'));
const AIBusinessAdvisor = lazy(() => import('../components/workspace/AIBusinessAdvisor'));
const ProjectProfileView = lazy(() => import('../components/workspace/ProjectProfileView'));

type ActivityType = 'overview' | 'canvas' | 'lean-canvas' | 'interview-guide' | 'mvp-planner' | 'documents' | 'journal' | 'profile';

const WorkspaceRedesigned = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Core state
  const [workspace, setWorkspace] = useState<WorkspaceType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentActivity, setCurrentActivity] = useState<ActivityType>('overview');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Workspace saving hook
  const { saveWorkspaceChanges, updateField, updateArrayField } = useWorkspaceSaver({
    useLocalState: true,
    localWorkspace: workspace,
    setLocalWorkspace: setWorkspace,
    onSaveStatusChange: setSaveStatus
  });

  // Load workspace
  useEffect(() => {
    if (code && code !== 'new') {
      loadWorkspace(code);
    } else if (code === 'new') {
      navigate('/create', { replace: true });
    } else {
      setLoading(false);
    }
  }, [code]);

  const loadWorkspace = async (projectCode: string) => {
    try {
      setLoading(true);

      if (!ProjectService.validateProjectCode(projectCode)) {
        setError('Invalid project code format');
        return;
      }

      const ws = ProjectService.getWorkspace(projectCode);
      if (!ws) {
        setError('Project not found');
        return;
      }

      setWorkspace(ws);
      setError(null);

      // Add to recent projects
      ProjectService.addToRecentProjects(ws.code);

      // Check for onboarding needs
      if (ProjectService.needsContextSetup(ws)) {
        setShowOnboarding(true);
      }
    } catch (err) {
      setError('Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  // Navigation structure - Profile removed from main nav
  const navigationStructure = {
    workspace: [
      { id: 'overview', label: 'Dashboard', icon: '📊', color: 'blue' },
    ],
    tools: [
      { id: 'canvas', label: 'Business Canvas', icon: '🎨', color: 'indigo' },
      { id: 'lean-canvas', label: 'Lean Canvas', icon: '🚀', color: 'pink' },
      { id: 'mvp-planner', label: 'MVP Planner', icon: '⚡', color: 'yellow' },
      { id: 'interview-guide', label: 'Interviews', icon: '👥', color: 'green' },
    ],
    resources: [
      { id: 'documents', label: 'Documents', icon: '📄', color: 'gray' },
      { id: 'journal', label: 'Journal', icon: '📝', color: 'teal' },
    ],
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-black flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="relative w-20 h-20 mx-auto mb-6">
            <motion.div
              className="absolute inset-0 border-4 border-blue-500/20 rounded-full"
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            />
            <motion.div
              className="absolute inset-2 border-4 border-t-blue-500 rounded-full"
              animate={{ rotate: -360 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            />
          </div>
          <p className="text-gray-400">Loading workspace...</p>
        </motion.div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-black flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-gray-900/50 backdrop-blur-xl rounded-2xl border border-gray-800 p-8"
        >
          <div className="text-center">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">⚠️</span>
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">Error Loading Workspace</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/')}
                className="w-full px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
              >
                Return Home
              </button>
              {code && (
                <button
                  onClick={() => loadWorkspace(code)}
                  className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                >
                  Try Again
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!workspace) {return null;}

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-black">
      {/* Enhanced Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-gray-900/80 backdrop-blur-xl border-b border-gray-800">
        <div className="px-4 h-16 flex items-center justify-between">
          {/* Left: Project Info */}
          <div className="flex items-center gap-4">
            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 hover:bg-gray-800 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d={mobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>

            {/* Sidebar Toggle (Desktop) */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:block p-2 hover:bg-gray-800 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d={sidebarCollapsed ? "M13 5l7 7-7 7" : "M11 19l-7-7 7-7"} />
              </svg>
            </button>

            {/* Project Name & Code */}
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold text-white truncate max-w-[200px] sm:max-w-none">
                {workspace.projectName}
              </h1>
              <span className="hidden sm:inline-flex px-2 py-1 bg-gray-800 text-gray-400 text-xs font-mono rounded">
                {workspace.code}
              </span>
            </div>
          </div>

          {/* Right: Status & Actions */}
          <div className="flex items-center gap-4">
            {/* Save Status Indicator */}
            <div className="hidden sm:flex items-center gap-2">
              <motion.div
                initial={false}
                animate={{
                  color: saveStatus === 'saved' ? '#10b981' :
                         saveStatus === 'saving' ? '#f59e0b' : '#ef4444'
                }}
                className="flex items-center gap-2 text-sm"
              >
                {saveStatus === 'saving' ? (
                  <motion.div
                    className="w-4 h-4 border-2 border-current border-t-transparent rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                ) : saveStatus === 'saved' ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                )}
                <span className="hidden md:inline">
                  {saveStatus === 'saved' ? 'All changes saved' :
                   saveStatus === 'saving' ? 'Saving...' : 'Save failed'}
                </span>
              </motion.div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              {/* View Public Profile */}
              {workspace.isPublic && (
                <button
                  onClick={() => window.open(`/profile/${workspace.code}`, '_blank')}
                  className="px-3 py-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 hover:text-purple-300 border border-purple-600/30 rounded-lg text-sm transition-all flex items-center gap-2"
                  title="View public profile"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  <span className="hidden sm:inline">Public View</span>
                </button>
              )}

              <button
                onClick={() => {
                  const url = `${window.location.origin}/workspace/${workspace.code}`;
                  navigator.clipboard.writeText(url);
                }}
                className="p-2 hover:bg-gray-800 rounded-lg transition-colors group relative"
                title="Copy link"
              >
                <svg className="w-5 h-5 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m9.032 4.026a9.001 9.001 0 01-7.432 0m9.032-4.026A9.001 9.001 0 0112 3c-4.474 0-8.268 3.12-9.032 7.326m0 0A9.001 9.001 0 0012 21c4.474 0 8.268-3.12 9.032-7.326" />
                </svg>
              </button>

              <button
                onClick={() => navigate('/')}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white rounded-lg text-sm transition-colors"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex pt-16">
        {/* Enhanced Sidebar */}
        <AnimatePresence initial={false}>
          {!sidebarCollapsed && (
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={`fixed lg:sticky top-16 left-0 h-[calc(100vh-4rem)] w-72 bg-gray-900/50 backdrop-blur-xl border-r border-gray-800 overflow-y-auto z-40 ${
                mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
              }`}
            >
              <nav className="p-4 space-y-6">
                {/* Workspace Section */}
                <div>
                  <h3 className="px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Workspace
                  </h3>
                  <div className="space-y-1">
                    {navigationStructure.workspace.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setCurrentActivity(item.id as ActivityType);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                          currentActivity === item.id
                            ? 'bg-blue-600/20 text-blue-400 border border-blue-600/30'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                        }`}
                      >
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium">{item.label}</span>
                        {currentActivity === item.id && (
                          <motion.div
                            layoutId="activeIndicator"
                            className="ml-auto w-1.5 h-1.5 bg-blue-400 rounded-full"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Business Tools Section */}
                <div>
                  <h3 className="px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Business Tools
                  </h3>
                  <div className="space-y-1">
                    {navigationStructure.tools.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setCurrentActivity(item.id as ActivityType);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                          currentActivity === item.id
                            ? 'bg-blue-600/20 text-blue-400 border border-blue-600/30'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                        }`}
                      >
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium">{item.label}</span>
                        {currentActivity === item.id && (
                          <motion.div
                            layoutId="activeIndicator"
                            className="ml-auto w-1.5 h-1.5 bg-blue-400 rounded-full"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Resources Section */}
                <div>
                  <h3 className="px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Resources
                  </h3>
                  <div className="space-y-1">
                    {navigationStructure.resources.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setCurrentActivity(item.id as ActivityType);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                          currentActivity === item.id
                            ? 'bg-blue-600/20 text-blue-400 border border-blue-600/30'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                        }`}
                      >
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium">{item.label}</span>
                        {currentActivity === item.id && (
                          <motion.div
                            layoutId="activeIndicator"
                            className="ml-auto w-1.5 h-1.5 bg-blue-400 rounded-full"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Project Stats */}
                <div className="px-3 py-4 bg-gray-800/50 rounded-lg border border-gray-700">
                  <h4 className="text-sm font-medium text-white mb-3">Project Stats</h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Canvas Progress</span>
                      <span className="text-gray-300">
                        {Math.round((Object.values(workspace.bmcData).filter((v: string) => v.trim().length > 0).length / 9) * 100)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Journal Entries</span>
                      <span className="text-gray-300">{workspace.journal.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Documents</span>
                      <span className="text-gray-300">{workspace.documents?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Created</span>
                      <span className="text-gray-300">
                        {new Date(workspace.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      const updated = ProjectService.togglePublic(workspace.code);
                      if (updated) {setWorkspace(updated);}
                    }}
                    className={`w-full px-3 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                      workspace.isPublic
                        ? 'bg-green-600/20 text-green-400 border border-green-600/30'
                        : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d={workspace.isPublic
                          ? "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          : "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        }
                      />
                    </svg>
                    <span className="text-sm font-medium">
                      {workspace.isPublic ? 'Public Project' : 'Make Public'}
                    </span>
                  </button>
                </div>
              </nav>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          />
        )}

        {/* Main Content Area */}
        <main className={`flex-1 min-h-[calc(100vh-4rem)] transition-all ${
          sidebarCollapsed ? 'lg:ml-0' : 'lg:ml-0'
        }`}>
          <div className="max-w-7xl mx-auto p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentActivity}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Suspense fallback={
                  <div className="flex items-center justify-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                  </div>
                }>
                  {currentActivity === 'overview' && (
                    <SmartWorkspaceOverview
                      workspace={workspace}
                      onToolSelect={(tool: string) => setCurrentActivity(tool as ActivityType)}
                      currentTool={currentActivity}
                    />
                  )}

                  {currentActivity === 'canvas' && (
                    <div className="space-y-6">
                      <BusinessModelCanvas
                        projectCode={workspace.code}
                        initialData={workspace.bmcData}
                        onStateChange={(data: CanvasState) => updateField('bmcData', data)}
                        workspaceContext={workspace}
                      />
                      <AIBusinessAdvisor
                        bmcData={workspace.bmcData}
                        projectName={workspace.projectName}
                        onSuggestionApply={(section, suggestion) => {
                          const updatedData = { ...workspace.bmcData };
                          if (updatedData[section]) {
                            updatedData[section] = suggestion;
                            updateField('bmcData', updatedData);
                          }
                        }}
                      />
                    </div>
                  )}

                  {currentActivity === 'lean-canvas' && (
                    <LeanCanvas
                      projectCode={workspace.code}
                      initialData={workspace.leanCanvasData}
                      workspaceContext={workspace}
                      onStateChange={(data) => updateField('leanCanvasData', data)}
                    />
                  )}

                  {currentActivity === 'interview-guide' && (
                    <CustomerInterviewGuide
                      projectCode={workspace.code}
                      interviews={workspace.interviews || []}
                      workspaceContext={workspace}
                      onSaveInterview={(interview) => {
                        const updatedInterviews = [...(workspace.interviews || [])];
                        const existingIndex = updatedInterviews.findIndex(i => i.id === interview.id);
                        if (existingIndex >= 0) {
                          updatedInterviews[existingIndex] = interview;
                        } else {
                          updatedInterviews.push(interview);
                        }
                        updateField('interviews', updatedInterviews);
                      }}
                    />
                  )}

                  {currentActivity === 'mvp-planner' && (
                    <MVPPlanner
                      projectCode={workspace.code}
                      initialData={workspace.mvpPlan}
                      workspaceContext={workspace}
                      onStateChange={(data) => updateField('mvpPlan', data)}
                    />
                  )}

                  {currentActivity === 'documents' && (
                    <DocumentHub
                      projectCode={workspace.code}
                      documents={workspace.documents || []}
                      contextNotes={workspace.contextNotes || []}
                      onDocumentsChange={(docs) => updateField('documents', docs)}
                      onNotesChange={(notes) => updateField('contextNotes', notes)}
                    />
                  )}

                  {currentActivity === 'journal' && (
                    <ProjectJournal
                      projectCode={workspace.code}
                      entries={workspace.journal}
                      onAddEntry={(content) => {
                        const updated = ProjectService.addJournalEntry(workspace.code, content);
                        if (updated) {setWorkspace(updated);}
                      }}
                      onUpdateEntry={(entryId, content) => {
                        const updatedJournal = workspace.journal.map(entry =>
                          entry.id === entryId ? { ...entry, content } : entry
                        );
                        updateArrayField('journal', updatedJournal);
                      }}
                      onDeleteEntry={(entryId) => {
                        const updatedJournal = workspace.journal.filter(entry => entry.id !== entryId);
                        updateArrayField('journal', updatedJournal);
                      }}
                    />
                  )}

                  {currentActivity === 'profile' && (
                    <ProjectProfileView
                      workspace={workspace}
                      onModeChange={() => {}}
                      onToolSelect={(tool: string) => setCurrentActivity(tool as ActivityType)}
                    />
                  )}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Onboarding Modal */}
      {showOnboarding && (
        <Suspense fallback={null}>
          <ContextOnboarding
            workspace={workspace}
            onComplete={(contextData) => {
              // Handle onboarding completion
              setShowOnboarding(false);
            }}
            onSkip={() => setShowOnboarding(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default WorkspaceRedesigned;