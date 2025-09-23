import { useEffect, useState } from 'react';
import { ProjectService } from '../services/projectService';
import { Workspace } from '../types';
import { logger } from '../utils/logger';

interface UseWorkspaceLoaderOptions {
  onLoadStart?: () => void;
  onLoadComplete?: (workspace: Workspace | null) => void;
  onLoadError?: (error: string) => void;
  autoLoad?: boolean;
}

/**
 * Hook for loading workspace data with consistent error handling
 * Consolidates the duplicate workspace loading patterns found across multiple pages
 */
export const useWorkspaceLoader = (
  code: string | undefined,
  searchParams?: URLSearchParams,
  options: UseWorkspaceLoaderOptions = {}
) => {
  const {
    onLoadStart,
    onLoadComplete,
    onLoadError,
    autoLoad = true
  } = options;

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = async (projectCode: string): Promise<Workspace | null> => {
    try {
      setLoading(true);
      setError(null);
      onLoadStart?.();

      logger.debug(`Loading workspace: ${projectCode}`);

      const ws = await ProjectService.getWorkspace(projectCode);

      if (!ws) {
        const errorMessage = 'Project not found. Please check your code and try again.';
        setError(errorMessage);
        onLoadError?.(errorMessage);
        return null;
      }

      // Add to recent projects
      ProjectService.addToRecentProjects(projectCode);

      setWorkspace(ws);
      onLoadComplete?.(ws);
      logger.debug(`Workspace loaded successfully: ${projectCode}`);

      return ws;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load workspace';
      logger.error('Workspace loading error:', error);
      setError(errorMessage);
      onLoadError?.(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Auto-load effect
  useEffect(() => {
    if (!autoLoad || !code || code === 'new') {return;}

    loadWorkspace(code);
  }, [code, searchParams, autoLoad]);

  // Manual load function
  const reloadWorkspace = () => {
    if (code && code !== 'new') {
      return loadWorkspace(code);
    }
    return Promise.resolve(null);
  };

  // Clear workspace
  const clearWorkspace = () => {
    setWorkspace(null);
    setError(null);
    setLoading(false);
  };

  return {
    workspace,
    loading,
    error,
    loadWorkspace,
    reloadWorkspace,
    clearWorkspace,
    setWorkspace // For manual updates
  };
};

export default useWorkspaceLoader;