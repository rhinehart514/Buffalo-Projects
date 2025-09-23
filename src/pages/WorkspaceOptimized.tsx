import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAppStore } from '../stores/appStore';
import { ProjectService } from '../services/projectService';
import WorkspaceSTier from '../components/workspace/WorkspaceSTier';

const WorkspaceOptimized = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  // Zustand stores
  const { workspace, setWorkspace } = useWorkspaceStore();
  const { isLoading, setLoading, error, setError, clearError } = useAppStore();

  useEffect(() => {
    if (code && code !== 'new') {
      // Check if we already have this workspace in store
      if (workspace && workspace.code === code) {
        setLoading(false);
        return;
      }
      loadWorkspace(code);
    } else if (code === 'new') {
      navigate('/create', { replace: true });
    } else {
      setLoading(false);
    }
  }, [code]);

  const loadWorkspace = async (projectCode: string) => {
    try {
      setLoading(true, 'Loading workspace...');

      // Validate code format
      if (!ProjectService.validateProjectCode(projectCode)) {
        setError('Invalid project code format. Expected: BUF-XXXX');
        return;
      }

      const ws = await ProjectService.getWorkspace(projectCode);
      if (!ws) {
        setError('Project not found. Please check your code and try again.');
        return;
      }

      setWorkspace(ws);
      clearError();

      // Add to recent projects
      ProjectService.addToRecentProjects(ws.code);
    } catch {
      setError('Failed to load project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-white/60">{useAppStore.getState().loadingMessage || 'Loading...'}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4">
        <div className="max-w-md w-full bg-zinc-900/50 backdrop-blur-xl border border-white/10 rounded-2xl p-8">
          <div className="text-center">
            <div className="text-6xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-white mb-4">Error</h2>
            <p className="text-white/60 mb-6">{error}</p>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/')}
                className="w-full px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-lg transition-colors"
              >
                Return Home
              </button>
              <button
                onClick={() => {
                  clearError();
                  if (code && code !== 'new') {
                    loadWorkspace(code);
                  }
                }}
                className="w-full px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium rounded-lg transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="max-w-md w-full bg-zinc-900/50 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold text-white mb-4">No Workspace Loaded</h2>
          <p className="text-white/60 mb-6">Please create a new project or enter a valid code.</p>
          <button
            onClick={() => navigate('/')}
            className="w-full px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-lg transition-colors"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  // Render context-aware workspace based on user type
  const renderWorkspace = () => {
    const category = workspace.category;

    // For class assignments - simplified, guided experience
    if (category === 'class') {
      return <WorkspaceSTier workspace={workspace} userType="student" />;
    }

    // For personal projects - moderate complexity
    if (category === 'personal') {
      return <WorkspaceSTier workspace={workspace} userType="personal" />;
    }

    // For startups - full feature set
    if (category === 'startup') {
      return <WorkspaceSTier workspace={workspace} userType="entrepreneur" />;
    }

    // Default - legacy behavior for existing workspaces without category
    return <WorkspaceSTier workspace={workspace} userType="default" />;
  };

  return renderWorkspace();
};

export default WorkspaceOptimized;