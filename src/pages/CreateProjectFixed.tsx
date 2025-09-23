import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectService } from '../services/projectService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAppStore } from '../stores/appStore';
import { logger } from '../utils/logger';
import SimplifiedOnboardingFixed from '../components/onboarding/SimplifiedOnboardingFixed';

const CreateProjectFixed = () => {
  const navigate = useNavigate();
  const { setWorkspace } = useWorkspaceStore();
  const { setError, clearError } = useAppStore();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateProject = async (projectData: {
    name: string;
    type: 'personal' | 'class' | 'startup';
    description?: string;
  }) => {
    setIsCreating(true);
    clearError();

    try {
      // Transfer demo data if it exists
      const demoData = localStorage.getItem('buffalo-demo-data');
      let initialBMCData = {};

      if (demoData) {
        try {
          const parsedDemoData = JSON.parse(demoData);
          initialBMCData = parsedDemoData;
          // Clear demo data after transfer
          localStorage.removeItem('buffalo-demo-data');
          logger.debug('Demo data transferred to new workspace');
        } catch (error) {
          logger.error('Failed to transfer demo data:', error);
        }
      }

      // Create the workspace with simplified data
      const newWorkspace = await ProjectService.createWorkspace(
        projectData.name,
        projectData.description || `${projectData.type.charAt(0).toUpperCase() + projectData.type.slice(1)} project created in Buffalo Projects`,
        undefined, // No class code for simplified flow
        projectData.type
      );

      // Apply demo data if available
      if (Object.keys(initialBMCData).length > 0) {
        newWorkspace.bmcData = {
          ...newWorkspace.bmcData,
          ...initialBMCData
        };

        // Save updated workspace
        await ProjectService.saveWorkspace(newWorkspace);
        logger.debug('Applied demo data to new workspace');
      }

      setWorkspace(newWorkspace);
      navigate(`/workspace/${newWorkspace.code}`);
      logger.info('Workspace created and navigated:', newWorkspace.code);
    } catch (error) {
      logger.error('Failed to create workspace:', error);
      setError('Failed to create workspace. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSkipSetup = async () => {
    // Create a quick workspace without setup
    await handleCreateProject({
      name: 'My Project',
      type: 'personal',
      description: 'Quick start workspace'
    });
  };

  if (isCreating) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#000',
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '3px solid rgba(255,255,255,0.1)',
            borderTop: '3px solid #3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }}></div>
          <p style={{ color: '#9ca3af' }}>Creating your workspace...</p>
        </div>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <SimplifiedOnboardingFixed
      onComplete={handleCreateProject}
      onSkip={handleSkipSetup}
    />
  );
};

export default CreateProjectFixed;