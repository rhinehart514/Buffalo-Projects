import { useCallback } from 'react';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAppStore } from '../stores/appStore';
import { ProjectService } from '../services/projectService';
import { Workspace } from '../types';
import { logger } from '../utils/logger';

interface UseWorkspaceSaverOptions {
  onSaveStatusChange?: (status: 'saved' | 'saving' | 'error') => void;
  useLocalState?: boolean;
  localWorkspace?: Workspace | null;
  setLocalWorkspace?: (workspace: Workspace) => void;
}

export const useWorkspaceSaver = (options: UseWorkspaceSaverOptions = {}) => {
  const { setError } = useAppStore();

  const {
    onSaveStatusChange,
    useLocalState = false,
    localWorkspace,
    setLocalWorkspace
  } = options;

  const saveWorkspaceChanges = useCallback((updates: Partial<Workspace>) => {
    try {
      // Get current workspace and setter dynamically to avoid dependency issues
      const currentWorkspace = useLocalState ? localWorkspace : useWorkspaceStore.getState().workspace;
      const setWorkspace = useLocalState ? setLocalWorkspace : useWorkspaceStore.getState().setWorkspace;

      if (!currentWorkspace) {
        logger.error('No workspace found to save');
        setError('No workspace found to save');
        onSaveStatusChange?.('error');
        return false;
      }

      if (!setWorkspace) {
        logger.error('No workspace setter provided');
        setError('Workspace setter not available');
        onSaveStatusChange?.('error');
        return false;
      }

      // Indicate saving status
      onSaveStatusChange?.('saving');

      // Create updated workspace
      const updatedWorkspace = { ...currentWorkspace, ...updates };

      // Update state (local or store)
      setWorkspace(updatedWorkspace);

      // Persist to localStorage
      ProjectService.saveWorkspace(updatedWorkspace);

      // Indicate success
      onSaveStatusChange?.('saved');
      logger.info('Workspace saved successfully', { code: updatedWorkspace.code });

      return true;
    } catch (error) {
      logger.error('Failed to save workspace:', error);
      setError('Failed to save workspace changes');
      onSaveStatusChange?.('error');
      return false;
    }
  }, [
    useLocalState,
    localWorkspace,
    setLocalWorkspace,
    onSaveStatusChange,
    setError
  ]);

  // Convenience method for single field updates
  const updateField = useCallback((field: keyof Workspace, value: any) => {
    return saveWorkspaceChanges({ [field]: value });
  }, [saveWorkspaceChanges]);

  // Convenience method for nested object updates (like BMC data)
  const updateNestedField = useCallback((parentField: keyof Workspace, nestedUpdates: any) => {
    const currentWorkspace = useLocalState ? localWorkspace : useWorkspaceStore.getState().workspace;
    if (!currentWorkspace) {return false;}

    const currentParentValue = currentWorkspace[parentField] || {};
    const updatedParentValue = typeof currentParentValue === 'object' && currentParentValue !== null
      ? { ...currentParentValue, ...nestedUpdates }
      : nestedUpdates;

    return saveWorkspaceChanges({ [parentField]: updatedParentValue });
  }, [saveWorkspaceChanges, useLocalState, localWorkspace]);

  // Convenience method for array updates (like journal entries)
  const updateArrayField = useCallback((field: keyof Workspace, newArray: any[]) => {
    return saveWorkspaceChanges({ [field]: newArray });
  }, [saveWorkspaceChanges]);

  return {
    saveWorkspaceChanges,
    updateField,
    updateNestedField,
    updateArrayField
  };
};

export default useWorkspaceSaver;