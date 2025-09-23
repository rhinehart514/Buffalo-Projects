import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace as WorkspaceType, CanvasState, ContextNote, ProjectDocument } from '../types';
import { ProjectService } from '../services/projectService';
import { ClassService } from '../services/classService';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { PlatformNav } from '../components/navigation/PlatformNav';
import BusinessModelCanvas from '../components/tools/BusinessModelCanvas';
import ProjectJournal from '../components/tools/ProjectJournal';
import LeanCanvas from '../components/tools/LeanCanvas';
import CustomerInterviewGuide from '../components/tools/CustomerInterviewGuide';
import MVPPlanner from '../components/tools/MVPPlanner';
import DocumentManager from '../components/tools/DocumentManager';
import ContextNotesManager from '../components/tools/ContextNotesManager';
import ContextOnboarding from '../components/onboarding/ContextOnboarding';
import SmartWorkspaceOverview from '../components/workspace/SmartWorkspaceOverview';
import AIBusinessAdvisor from '../components/workspace/AIBusinessAdvisor';
import ProjectProfileView from '../components/workspace/ProjectProfileView';
import FreeAIService from '../services/aiService';
import useWorkspaceSaver from '../hooks/useWorkspaceSaver';
import { useAutoSave } from '../hooks/useAutoSave';

const Workspace = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [workspace, setWorkspace] = useState<WorkspaceType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentActivity, setCurrentActivity] = useState<'canvas' | 'lean-canvas' | 'interview-guide' | 'mvp-planner' | 'documents' | 'journal' | 'overview' | 'profile'>('overview');
  const [workspaceMode, setWorkspaceMode] = useState<'building' | 'showcase' | 'portfolio'>('building');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [needsContextSetup, setNeedsContextSetup] = useState(false);

  // If code is 'new', show creation form
  const [isCreating, setIsCreating] = useState(code === 'new');
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [classCode, setClassCode] = useState('');

  // Consolidated workspace saving hook for local state mode
  const { saveWorkspaceChanges, updateField, updateArrayField } = useWorkspaceSaver({
    useLocalState: true,
    localWorkspace: workspace,
    setLocalWorkspace: setWorkspace,
    onSaveStatusChange: setSaveStatus
  });

  // Save function for manual saves and save-on-exit
  const saveWorkspace = useCallback(async () => {
    if (!workspace) { return; }

    try {
      setSaveStatus('saving');
      ProjectService.saveWorkspace(workspace);
      setSaveStatus('saved');
    } catch (error) {
      setSaveStatus('error');
      console.error('Error saving workspace:', error);
    }
  }, [workspace]);

  // Auto-save hook with manual control (disabled auto-save)
  const { saveNow, hasUnsavedChanges } = useAutoSave(
    workspace,
    saveWorkspace,
    {
      enabled: false, // Disable auto-save
      delay: 1000,
      onSaveStart: () => setSaveStatus('saving'),
      onSaveComplete: () => setSaveStatus('saved'),
      onSaveError: () => setSaveStatus('error')
    }
  );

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

    if (code && code !== 'new') {
      loadWorkspace(code);
    } else {
      setLoading(false);
    }
  }, [code, searchParams]);

  // Save-on-exit functionality
  useEffect(() => {
    if (!workspace) { return; }

    // Save when user leaves the page (beforeunload)
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        // Save immediately on exit
        saveNow();

        // Show browser warning for unsaved changes
        event.preventDefault();
        event.returnValue = '';
        return '';
      }
    };

    // Save when component unmounts (navigation within app)
    const handleUnload = () => {
      if (hasUnsavedChanges) {
        saveNow();
      }
    };

    // Save when user navigates away or closes tab
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('unload', handleUnload);

    // Save when activity changes (switching tools)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('unload', handleUnload);

      // Save on component cleanup (navigation)
      if (hasUnsavedChanges) {
        saveNow();
      }
    };
  }, [workspace, hasUnsavedChanges, saveNow]);

  // Save when changing activities (switching tools within workspace)
  useEffect(() => {
    return () => {
      if (hasUnsavedChanges) {
        saveNow();
      }
    };
  }, [currentActivity, hasUnsavedChanges, saveNow]);

  const loadWorkspace = async (projectCode: string) => {
    try {
      setLoading(true);

      // Validate code format
      if (!ProjectService.validateProjectCode(projectCode)) {
        setError('Invalid project code format. Expected: BUF-XXXX (example: BUF-A7K9)');
        return;
      }

      const ws = await ProjectService.getWorkspace(projectCode);
      if (!ws) {
        // Provide more helpful error with action options
        setError(`Project ${projectCode} not found. This project may not exist yet or may be private.`);
        return;
      }

      setWorkspace(ws);
      setError(null);

      // Add to recent projects
      ProjectService.addToRecentProjects(ws.code);

      // Check if workspace needs context setup
      const needsSetup = ProjectService.needsContextSetup(ws);
      setNeedsContextSetup(needsSetup);
      if (needsSetup) {
        setShowOnboarding(true);
      }
    } catch (loadError) {
      console.error('Workspace load error:', loadError);
      setError('Failed to load project. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async () => {
    if (!projectName.trim()) {
      setError('Project name is required');
      return;
    }

    try {
      setLoading(true);

      // Validate class code if provided
      if (classCode.trim()) {
        const validation = ClassService.validateClassCode(classCode.trim());
        if (!validation.isValid) {
          setError(validation.message || 'Invalid class code');
          return;
        }
      }

      const newWorkspace = await ProjectService.createWorkspace(
        projectName.trim(),
        projectDescription.trim(),
        classCode.trim() || undefined
      );

      setWorkspace(newWorkspace);
      setIsCreating(false);
      setError(null);
      
      // Always show onboarding for new projects
      setShowOnboarding(true);
      setNeedsContextSetup(true);

      // Update URL to the new project code
      navigate(`/workspace/${newWorkspace.code}`, { replace: true });
    } catch {
      setError('Failed to create project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCanvasUpdate = (newCanvasData: CanvasState) => {
    if (!workspace) { return; }

    // Update workspace state without immediate saving (save-on-exit pattern)
    const updatedWorkspace = {
      ...workspace,
      bmcData: newCanvasData,
      lastModified: new Date().toISOString()
    };

    setWorkspace(updatedWorkspace);
    setSaveStatus('saving'); // Show saving indicator briefly for UX

    // Clear the saving indicator after brief delay (visual feedback only)
    setTimeout(() => {
      setSaveStatus(hasUnsavedChanges ? 'saving' : 'saved');
    }, 300);
  };

  const handleAddJournalEntry = (content: string) => {
    if (!workspace) {return;}

    const updated = ProjectService.addJournalEntry(workspace.code, content);
    if (updated) {
      setWorkspace(updated);
      setSaveStatus('saved');
    }
  };

  const handleUpdateJournalEntry = (entryId: string, content: string) => {
    if (!workspace) {return;}

    const updatedJournal = workspace.journal.map(entry =>
      entry.id === entryId ? { ...entry, content } : entry
    );

    updateArrayField('journal', updatedJournal);
  };

  const handleDeleteJournalEntry = (entryId: string) => {
    if (!workspace) {return;}

    const updatedJournal = workspace.journal.filter(entry => entry.id !== entryId);
    updateArrayField('journal', updatedJournal);
  };

  const handleDocumentsChange = (documents: any[]) => {
    if (!workspace) {return;}

    updateField('documents', documents);
  };

  const handleContextNotesChange = (contextNotes: any[]) => {
    if (!workspace) {return;}

    updateField('contextNotes', contextNotes);
  };

  const togglePublic = () => {
    if (!workspace) {return;}
    
    const updated = ProjectService.togglePublic(workspace.code);
    if (updated) {
      setWorkspace(updated);
    }
  };

  const handleCompleteOnboarding = (contextData: {
    documents: ProjectDocument[];
    contextNotes: ContextNote[];
    projectGoals: string;
    targetCustomer: string;
    keyAssumptions: string[];
  }) => {
    if (!workspace) {return;}

    // Update the existing workspace with context data
    const updatedWorkspace = { ...workspace };
    
    // Add context data
    updatedWorkspace.documents = [...updatedWorkspace.documents, ...contextData.documents];
    updatedWorkspace.contextNotes = [...updatedWorkspace.contextNotes, ...contextData.contextNotes];

    // Create goals and customer context notes if not already included
    if (contextData.projectGoals && !contextData.contextNotes.some(note => note.category === 'strategy')) {
      updatedWorkspace.contextNotes.push({
        id: 'goals_' + Date.now(),
        title: 'Project Goals',
        content: contextData.projectGoals,
        category: 'strategy',
        createdAt: new Date().toISOString(),
        tags: ['goals', 'objectives']
      });
    }

    if (contextData.targetCustomer && !contextData.contextNotes.some(note => note.category === 'customer')) {
      updatedWorkspace.contextNotes.push({
        id: 'customer_' + Date.now(),
        title: 'Target Customer',
        content: contextData.targetCustomer,
        category: 'customer',
        createdAt: new Date().toISOString(),
        tags: ['customer-focused', 'segments']
      });
    }

    // Add assumptions as notes
    contextData.keyAssumptions.forEach((assumption, index) => {
      updatedWorkspace.contextNotes.push({
        id: `assumption_${Date.now()}_${index}`,
        title: `Key Assumption ${index + 1}`,
        content: assumption,
        category: 'insight',
        createdAt: new Date().toISOString(),
        tags: ['assumptions', 'validation-needed']
      });
    });

    // Pre-populate relevant canvas sections based on context
    if (contextData.targetCustomer && !updatedWorkspace.bmcData.customerSegments.trim()) {
      updatedWorkspace.bmcData.customerSegments = contextData.targetCustomer;
    }

    // Save updated workspace
    saveWorkspaceChanges(updatedWorkspace);
    setShowOnboarding(false);
    setNeedsContextSetup(false);
    setSaveStatus('saved');

    // Add welcome journal entry
    const welcomeEntry = `🚀 Project setup complete! 

Goals: ${contextData.projectGoals}

Target Customer: ${contextData.targetCustomer}

Key Assumptions to Validate:
${contextData.keyAssumptions.map((a, i) => `${i + 1}. ${a}`).join('\n')}

Next steps: Start with the Business Model Canvas to map out your complete business model!`;

    ProjectService.addJournalEntry(updatedWorkspace.code, welcomeEntry);
  };

  const handleSkipOnboarding = () => {
    setShowOnboarding(false);
    setNeedsContextSetup(false);
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center px-4">
        <div className="text-center max-w-md mx-auto">
          <div className="w-12 h-12 border-4 border-[#0070f3] border-t-transparent rounded-full animate-spin mb-6 mx-auto"></div>
          <h2 className="text-xl font-semibold text-white mb-2">
            {code === 'new' ? 'Creating workspace...' : `Loading ${code}...`}
          </h2>
          <p className="text-[#a3a3a3] text-sm">
            {code === 'new'
              ? 'Setting up your new project workspace'
              : 'Fetching your project data and business model'}
          </p>
          <div className="mt-6 text-xs text-[#737373]">
            This usually takes just a moment
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center px-4">
        <Card variant="default" className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle className="text-[#ee0a24]">Workspace Not Found</CardTitle>
            <CardDescription className="text-[#a3a3a3]">{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="text-sm text-[#737373] bg-[#111111] p-3 rounded-lg">
                <div className="font-medium text-white mb-2">What you can do:</div>
                <ul className="space-y-1 text-xs">
                  <li>• Check that your project code is correct</li>
                  <li>• Ask the project creator to share the code again</li>
                  <li>• Create a new project if you don't have one</li>
                </ul>
              </div>

              <div className="space-y-3">
                <Button
                  variant="primary"
                  onClick={() => navigate('/workspace/new')}
                  className="w-full"
                >
                  Create New Project
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate('/')}
                  className="w-full"
                >
                  Go Home
                </Button>
                {code && code !== 'new' && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setError(null);
                      loadWorkspace(code);
                    }}
                    className="w-full text-xs"
                  >
                    Try Loading {code} Again
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show onboarding if needed
  if (showOnboarding && workspace) {
    return (
      <ContextOnboarding
        workspace={workspace}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  }

  if (isCreating || !workspace) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <Card variant="default" className="max-w-lg mx-auto">
          <CardHeader>
            <CardTitle>Create New Project</CardTitle>
            <CardDescription>
              Start building your idea with our business model canvas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Import Option */}
            <div className="mb-6 p-4 bg-[#111111] rounded-lg border border-[#262626]">
              <p className="text-sm text-[#a3a3a3] mb-3">Have an existing project?</p>
              <Button
                variant="outline"
                onClick={() => navigate('/import')}
                className="w-full"
              >
                Import from GitHub, Website, Video, etc. →
              </Button>
            </div>
            
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#262626]"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-[#000000] text-[#737373]">or create new</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                  placeholder="My Awesome Startup"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Description
                </label>
                <textarea
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors resize-none"
                  rows={3}
                  placeholder="Briefly describe your project idea..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Class Code (Optional)
                </label>
                <input
                  type="text"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                  placeholder="CELINE-ENT-2024"
                />
                <p className="text-xs text-[#737373] mt-1">
                  Enter your class code to associate this project with your course
                </p>
              </div>

              {error && (
                <div className="p-3 bg-[#ee0a24]/10 border border-[#ee0a24]/20 rounded-lg">
                  <p className="text-[#ee0a24] text-sm">{error}</p>
                </div>
              )}

              <div className="flex space-x-3 pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => navigate('/')}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button 
                  variant="primary" 
                  onClick={handleCreateProject}
                  disabled={!projectName.trim()}
                  className="flex-1"
                >
                  Create Project
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] relative">
      {/* Unified Navigation */}
      <PlatformNav theme="dark" variant="full" workspaceCode={workspace.code} />

      {/* Save Status - Floating indicator */}
      <motion.div
        className="fixed top-20 right-6 z-50 flex items-center space-x-2 text-xs px-3 py-2 rounded-lg backdrop-blur-md"
        animate={{
          backgroundColor: saveStatus === 'saved' ? 'rgba(16, 185, 129, 0.1)' :
                          saveStatus === 'saving' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)',
          color: saveStatus === 'saved' ? '#10b981' : saveStatus === 'saving' ? '#f59e0b' : '#ef4444'
        }}
      >
        {saveStatus === 'saving' && (
          <div className="w-3 h-3 border border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
        )}
        {saveStatus === 'saved' && (
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        )}
        <span>
          {saveStatus === 'saved' && 'Auto-saved'}
          {saveStatus === 'saving' && 'Saving...'}
          {saveStatus === 'error' && 'Save failed'}
        </span>
      </motion.div>

      {/* Main Workspace Layout */}
      <div className="flex h-[calc(100vh-14px)] pt-14">
        {/* Primary Work Surface */}
        <motion.main 
          className="flex-1 relative overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <div className="h-full overflow-y-auto">
            <div className="max-w-7xl mx-auto p-6">
              {/* Activity Content */}
              <AnimatePresence mode="wait">
                {currentActivity === 'canvas' && (
                  <motion.div
                    key="canvas"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* Business Model Canvas - Full Width */}
                    <BusinessModelCanvas
                      projectCode={workspace.code}
                      initialData={workspace.bmcData}
                      onStateChange={handleCanvasUpdate}
                      workspaceContext={workspace}
                    />

                    {/* AI Business Advisor - Floating Draggable Component */}
                    <AIBusinessAdvisor
                      bmcData={workspace.bmcData}
                      projectName={workspace.projectName}
                      onSuggestionApply={(section, suggestion) => {
                        // Apply AI suggestion to BMC
                        const updatedData = { ...workspace.bmcData };
                        if (updatedData[section]) {
                          updatedData[section] = suggestion;
                          handleCanvasUpdate(updatedData);
                        }
                      }}
                    />
                  </motion.div>
                )}

                {currentActivity === 'lean-canvas' && (
                  <motion.div
                    key="lean-canvas"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* Lean Canvas */}
                    <LeanCanvas
                      projectCode={workspace.code}
                      initialData={workspace.leanCanvasData}
                      workspaceContext={workspace}
                      onStateChange={(newState) => {
                        updateField('leanCanvasData', newState);
                      }}
                    />
                  </motion.div>
                )}

                {currentActivity === 'interview-guide' && (
                  <motion.div
                    key="interview-guide"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* Customer Interview Guide */}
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
                  </motion.div>
                )}

                {currentActivity === 'mvp-planner' && (
                  <motion.div
                    key="mvp-planner"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* MVP Planner */}
                    <MVPPlanner
                      projectCode={workspace.code}
                      initialData={workspace.mvpPlan}
                      workspaceContext={workspace}
                      onStateChange={(newState) => {
                        updateField('mvpPlan', newState);
                      }}
                    />
                  </motion.div>
                )}

                {currentActivity === 'documents' && (
                  <motion.div
                    key="documents"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* Document Manager */}
                    <DocumentManager
                      projectCode={workspace.code}
                      documents={workspace.documents || []}
                      onDocumentsChange={handleDocumentsChange}
                    />
                    
                    {/* Context Notes Manager */}
                    <ContextNotesManager
                      projectCode={workspace.code}
                      notes={workspace.contextNotes || []}
                      onNotesChange={handleContextNotesChange}
                    />
                  </motion.div>
                )}

                {currentActivity === 'journal' && (
                  <motion.div
                    key="journal"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-6"
                  >
                    {/* Project Journal */}
                    <ProjectJournal
                      projectCode={workspace.code}
                      entries={workspace.journal}
                      onAddEntry={handleAddJournalEntry}
                      onUpdateEntry={handleUpdateJournalEntry}
                      onDeleteEntry={handleDeleteJournalEntry}
                    />
                  </motion.div>
                )}

                {currentActivity === 'profile' && (
                  <motion.div
                    key="profile"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ProjectProfileView
                      workspace={workspace}
                      onModeChange={(mode) => {
                        setWorkspaceMode(mode);
                        if (mode === 'building') {
                          setCurrentActivity('overview');
                        }
                      }}
                      onToolSelect={(tool: string) => setCurrentActivity(tool as any)}
                    />
                  </motion.div>
                )}

                {currentActivity === 'overview' && (
                  <motion.div
                    key="overview"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                  >
                    <SmartWorkspaceOverview
                      workspace={workspace}
                      onToolSelect={(tool: string) => setCurrentActivity(tool as any)}
                      currentTool={currentActivity}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.main>

        {/* Contextual Sidebar */}
        <AnimatePresence>
          {(sidebarOpen || window.innerWidth >= 1024) && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="bg-[#111111] border-l border-[#262626] overflow-hidden flex-shrink-0"
            >
              <div className="p-6 h-full overflow-y-auto">
                {/* Navigation */}
                <div className="mb-8">
                  <h3 className="text-sm font-medium text-white mb-4">Navigation</h3>
                  <div className="space-y-2">
                    <button
                      onClick={() => setCurrentActivity(workspaceMode === 'building' ? 'overview' : 'profile')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        (currentActivity === 'overview' || currentActivity === 'profile')
                          ? 'bg-[#f59e0b]/10 border border-[#f59e0b]/20 text-[#f59e0b]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">
                        {workspaceMode === 'building' ? '📊 Overview' : '🎯 Profile'}
                      </div>
                      <div className="text-xs opacity-70">
                        {workspaceMode === 'building' ? 'Project dashboard' : 'Project showcase'}
                      </div>
                    </button>
                    
                    <button
                      onClick={() => setCurrentActivity('documents')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'documents'
                          ? 'bg-[#8b5cf6]/10 border border-[#8b5cf6]/20 text-[#8b5cf6]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">📄 Documents</div>
                      <div className="text-xs opacity-70">Upload context files</div>
                    </button>
                    
                    <button
                      onClick={() => setCurrentActivity('journal')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'journal'
                          ? 'bg-[#10b981]/10 border border-[#10b981]/20 text-[#10b981]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">📖 Journal</div>
                      <div className="text-xs opacity-70">Document progress</div>
                    </button>
                  </div>
                </div>

                {/* Business Tools */}
                <div className="mb-8">
                  <h3 className="text-sm font-medium text-white mb-4">Business Tools</h3>
                  <div className="space-y-2">
                    {/* Context Setup Button - only show if needed */}
                    {needsContextSetup && (
                      <button
                        onClick={() => setShowOnboarding(true)}
                        className="w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] bg-[#0070f3]/10 border border-[#0070f3]/20 text-[#0070f3] hover:bg-[#0070f3]/20"
                      >
                        <div className="text-sm font-medium">⚙️ Context Setup</div>
                        <div className="text-xs opacity-70">Complete project setup first</div>
                      </button>
                    )}
                    
                    <button
                      onClick={() => setCurrentActivity('canvas')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'canvas'
                          ? 'bg-[#0070f3]/10 border border-[#0070f3]/20 text-[#0070f3]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">🎨 Business Canvas</div>
                      <div className="text-xs opacity-70">Full business model</div>
                    </button>
                    
                    <button
                      onClick={() => setCurrentActivity('lean-canvas')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'lean-canvas'
                          ? 'bg-[#8b5cf6]/10 border border-[#8b5cf6]/20 text-[#8b5cf6]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">⚡ Lean Canvas</div>
                      <div className="text-xs opacity-70">Problem-focused approach</div>
                    </button>
                    
                    <button
                      onClick={() => setCurrentActivity('interview-guide')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'interview-guide'
                          ? 'bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#ef4444]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">🎤 Customer Interviews</div>
                      <div className="text-xs opacity-70">Research & validation</div>
                    </button>
                    
                    <button
                      onClick={() => setCurrentActivity('mvp-planner')}
                      className={`w-full p-4 rounded-lg text-left transition-colors touch-manipulation min-h-[44px] ${
                        currentActivity === 'mvp-planner'
                          ? 'bg-[#06b6d4]/10 border border-[#06b6d4]/20 text-[#06b6d4]'
                          : 'bg-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#404040]'
                      }`}
                    >
                      <div className="text-sm font-medium">📋 MVP Planner</div>
                      <div className="text-xs opacity-70">Feature & timeline planning</div>
                    </button>
                  </div>
                </div>

                {/* AI Context Info */}
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-medium text-white">AI Context</h3>
                    <button
                      onClick={() => {
                        // Clear AI cache to refresh suggestions
                        FreeAIService.clearCache();
                        // Show feedback
                        setSaveStatus('saved');
                      }}
                      className="text-xs text-[#737373] hover:text-white transition-colors"
                      title="Clear AI cache to refresh suggestions"
                    >
                      Clear Cache
                    </button>
                  </div>
                  <div className="space-y-2 text-xs text-[#737373]">
                    <div className="flex justify-between">
                      <span>Business Model:</span>
                      <span className="text-white">
                        {Math.round((Object.values(workspace.bmcData).filter((v: string) => v.trim().length > 0).length / 9) * 100)}%
                      </span>
                    </div>
                    {workspace.leanCanvasData && (
                      <div className="flex justify-between">
                        <span>Lean Canvas:</span>
                        <span className="text-white">
                          {Math.round((Object.values(workspace.leanCanvasData).filter((v: string) => v?.trim?.()?.length > 0).length / 9) * 100)}%
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Interviews:</span>
                      <span className="text-white">{workspace.interviews?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>MVP Features:</span>
                      <span className="text-white">{workspace.mvpPlan?.features?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Documents:</span>
                      <span className="text-white">{workspace.documents?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Context Notes:</span>
                      <span className="text-white">{workspace.contextNotes?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Journal Entries:</span>
                      <span className="text-white">{workspace.journal.length}</span>
                    </div>
                    
                    {((workspace.interviews?.length || 0) > 0 || (workspace.mvpPlan?.features?.length || 0) > 0 || workspace.journal.length > 0 || (workspace.documents?.length || 0) > 0 || (workspace.contextNotes?.length || 0) > 0) && (
                      <div className="mt-2 p-2 bg-[#262626] rounded text-xs">
                        <div className="text-[#10b981] mb-1">✓ Rich context available</div>
                        <div className="text-[#a3a3a3]">
                          AI suggestions will be tailored to your research, features, documents, and insights.
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Project Info */}
                <div className="mb-8">
                  <h3 className="text-sm font-medium text-white mb-4">Project Info</h3>
                  <div className="space-y-3">
                    <div>
                      <div className="text-xs text-[#737373] mb-1">Code</div>
                      <div className="text-sm text-white font-mono">{workspace.code}</div>
                    </div>
                    {workspace.classCode && (
                      <div>
                        <div className="text-xs text-[#737373] mb-1">Class</div>
                        <div className="text-sm text-white">{workspace.classCode}</div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-[#737373] mb-1">Created</div>
                      <div className="text-sm text-white">
                        {new Date(workspace.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sharing */}
                <div>
                  <h3 className="text-sm font-medium text-white mb-4">Sharing</h3>
                  <div className="space-y-3">
                    <Button
                      variant={workspace.isPublic ? "success" : "outline"}
                      onClick={togglePublic}
                      className="w-full"
                    >
                      {workspace.isPublic ? (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Public Project
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                          Make Public
                        </>
                      )}
                    </Button>
                    {workspace.isPublic && (
                      <div className="text-xs text-[#737373] p-2 bg-[#111111] rounded-lg">
                        <p className="mb-1">✨ Your project is visible in the public gallery</p>
                        <p>Others can view and learn from your work</p>
                      </div>
                    )}
                    {!workspace.classCode && !workspace.isPublic && (
                      <div className="text-xs text-[#737373] p-2 bg-[#111111] rounded-lg">
                        <p>💡 Share your project with the Buffalo community when you&apos;re ready</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#111111] border border-[#262626] rounded-lg max-w-md w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-white">Project Settings</h2>
                <button
                  onClick={() => setShowSettings(false)}
                  className="text-[#737373] hover:text-white"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Project Name</label>
                  <div className="text-white">{workspace.projectName}</div>
                </div>
                
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Description</label>
                  <div className="text-white">{workspace.description || 'No description'}</div>
                </div>
                
                <div className="pt-4 border-t border-[#262626]">
                  <div className="text-xs text-[#737373] space-y-1">
                    <div>Code: {workspace.code}</div>
                    <div>Created: {new Date(workspace.createdAt).toLocaleDateString()}</div>
                    <div>Versions: {workspace.versions.length}</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Sidebar Toggle - Enhanced touch target */}
      <motion.button
        className="lg:hidden fixed bottom-6 right-6 w-16 h-16 bg-[#0070f3] rounded-full flex items-center justify-center shadow-lg z-40 touch-manipulation"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Toggle navigation menu"
      >
        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </motion.button>
    </div>
  );
};

export default Workspace;