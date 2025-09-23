import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectService } from '../services/projectService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAppStore } from '../stores/appStore';
import { logger } from '../utils/logger';
import SimplifiedOnboarding from '../components/onboarding/SimplifiedOnboarding';

const CreateProject = () => {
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
        await ProjectService.saveWorkspace(newWorkspace);
      }

      // Set workspace and navigate immediately
      setWorkspace(newWorkspace);
      logger.debug(`Created simplified workspace: ${newWorkspace.code}`);

      // Navigate directly to workspace - no more onboarding steps!
      navigate(`/workspace/${newWorkspace.code}`);

    } catch (err) {
      logger.error('Error creating simplified project:', err);
      setError('Failed to create project. Please try again.');
      setIsCreating(false);
    }
  };

  const handleSkipSetup = async () => {
    // Create a default workspace for users who want to skip everything
    handleCreateProject({
      name: 'My Buffalo Project',
      type: 'personal',
      description: 'Quick start workspace'
    });
  };

  if (isCreating) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-400">Creating your workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <SimplifiedOnboarding
      onComplete={handleCreateProject}
      onSkip={handleSkipSetup}
    />
  );
};

export default CreateProject;