/**
 * WorkspaceToolsContainer Component
 * Container for rendering different workspace tools based on current activity
 */
import React, { Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace, CanvasState } from '../../types';
import { ActivityType } from './WorkspaceSidebar';

// Lazy load tool components for better performance
const BusinessModelCanvas = lazy(() => import('../tools/BusinessModelCanvas'));
const LeanCanvas = lazy(() => import('../tools/LeanCanvas'));
const CustomerInterviewGuide = lazy(() => import('../tools/CustomerInterviewGuide'));
const MVPPlanner = lazy(() => import('../tools/MVPPlanner'));
const DocumentManager = lazy(() => import('../tools/DocumentManager'));
const ProjectJournal = lazy(() => import('../tools/ProjectJournal'));
const ContextNotesManager = lazy(() => import('../tools/ContextNotesManager'));
const SmartWorkspaceOverview = lazy(() => import('./SmartWorkspaceOverview'));
const ProjectProfileView = lazy(() => import('./ProjectProfileView'));

interface WorkspaceToolsContainerProps {
  workspace: Workspace;
  currentActivity: ActivityType;
  onCanvasUpdate: (canvas: CanvasState) => void;
  onFieldUpdate: (field: string, value: unknown) => void;
}

/**
 * Container component that renders the appropriate tool based on current activity
 * Handles lazy loading and animations for smooth transitions
 */
export const WorkspaceToolsContainer: React.FC<WorkspaceToolsContainerProps> = ({
  workspace,
  currentActivity,
  onCanvasUpdate,
  onFieldUpdate
}) => {
  // Loading component for lazy loaded tools
  const ToolLoader = () => (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
    </div>
  );

  // Tool rendering logic
  const renderTool = () => {
    switch (currentActivity) {
      case 'overview':
        return (
          <SmartWorkspaceOverview
            workspace={workspace}
            onToolSelect={(_tool) => {
              // Handle tool selection from overview
              // Tool selection handled by parent component
            }}
          />
        );

      case 'canvas':
        return (
          <BusinessModelCanvas
            projectCode={workspace.code}
            initialData={workspace.bmcData}
            onStateChange={onCanvasUpdate}
            workspaceContext={workspace}
            className="h-full"
          />
        );

      case 'lean-canvas':
        return (
          <LeanCanvas
            projectCode={workspace.code}
            initialData={workspace.leanCanvasData}
            onStateChange={(data) => onFieldUpdate('leanCanvasData', data)}
            workspaceContext={workspace}
          />
        );

      case 'interview-guide':
        return (
          <CustomerInterviewGuide
            projectCode={workspace.code}
            interviews={workspace.interviews || []}
            onSaveInterview={(interview) => {
              const updatedInterviews = [...(workspace.interviews || []), interview];
              onFieldUpdate('interviews', updatedInterviews);
            }}
            workspaceContext={workspace}
          />
        );

      case 'mvp-planner':
        return (
          <MVPPlanner
            projectCode={workspace.code}
            initialData={workspace.mvpPlan}
            onStateChange={(plan) => onFieldUpdate('mvpPlan', plan)}
            workspaceContext={workspace}
          />
        );

      case 'documents':
        return (
          <DocumentManager
            projectCode={workspace.code}
            documents={workspace.documents || []}
            onDocumentsChange={(docs) => onFieldUpdate('documents', docs)}
          />
        );

      case 'journal':
        return (
          <ProjectJournal
            projectCode={workspace.code}
            entries={workspace.journal || []}
            onAddEntry={(content) => {
              const newEntry = {
                id: Date.now().toString(),
                content,
                timestamp: new Date().toISOString(),
                type: 'entry' as const
              };
              const updatedEntries = [...(workspace.journal || []), newEntry];
              onFieldUpdate('journal', updatedEntries);
            }}
          />
        );

      case 'context-notes':
        return (
          <ContextNotesManager
            projectCode={workspace.code}
            notes={workspace.contextNotes || []}
            onNotesChange={(notes) => onFieldUpdate('contextNotes', notes)}
          />
        );

      case 'profile':
        return (
          <ProjectProfileView
            workspace={workspace}
            onModeChange={(_mode) => {
              // Mode change handled by parent component
            }}
          />
        );

      default:
        return (
          <div className="flex items-center justify-center h-64 text-gray-500">
            <p>Select a tool from the sidebar to begin</p>
          </div>
        );
    }
  };

  return (
    <div className="flex-1 overflow-auto">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentActivity}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          className="h-full"
        >
          <Suspense fallback={<ToolLoader />}>
            {renderTool()}
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default WorkspaceToolsContainer;