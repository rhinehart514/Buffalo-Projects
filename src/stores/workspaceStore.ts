import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Workspace, CanvasState, JournalEntry, ContextNote, ProjectDocument } from '../types';
import { ProjectService } from '../services/projectService';
import { firebaseDatabase } from '../services/firebaseDatabase';
import { logger } from '../utils/logger';

interface WorkspaceStore {
  // Current workspace state
  workspace: Workspace | null;
  isLoading: boolean;
  error: string | null;
  isSyncing: boolean;

  // Recent workspaces for quick access
  recentWorkspaces: string[];

  // Real-time subscription
  unsubscribeWorkspace: (() => void) | null;

  // Actions
  setWorkspace: (workspace: Workspace | null) => void;
  loadWorkspace: (code: string) => Promise<Workspace | null>;
  createWorkspace: (data: {
    projectName: string;
    description?: string;
    category?: string;
    classCode?: string;
  }) => Promise<Workspace>;
  updateWorkspace: (updates: Partial<Workspace>) => Promise<void>;
  deleteWorkspace: (code: string) => Promise<void>;

  // Real-time data operations
  updateCanvas: (data: Partial<CanvasState>) => Promise<void>;
  addJournalEntry: (content: string, linkedVersion?: string) => Promise<JournalEntry>;
  addContextNote: (note: Omit<ContextNote, 'id' | 'createdAt'>) => Promise<ContextNote>;
  uploadDocument: (file: File, metadata?: { title?: string; category?: string }) => Promise<ProjectDocument>;

  // Subscription management
  subscribeToWorkspace: (code: string) => void;
  unsubscribeFromWorkspace: () => void;

  // State management
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  setSyncing: (syncing: boolean) => void;

  // Utilities
  clearWorkspace: () => void;
  addToRecent: (code: string) => void;
  getUserWorkspaces: () => Promise<Workspace[]>;
  getPublicWorkspaces: (limit?: number) => Promise<Workspace[]>;
}

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set, get) => ({
      workspace: null,
      isLoading: false,
      error: null,
      isSyncing: false,
      recentWorkspaces: [],
      unsubscribeWorkspace: null,

      setWorkspace: (workspace) => {
        set({ workspace, error: null });
        if (workspace) {
          get().addToRecent(workspace.code);
        }
      },

      loadWorkspace: async (code) => {
        set({ isLoading: true, error: null });

        try {
          const workspace = await ProjectService.getWorkspace(code);

          set({
            workspace,
            isLoading: false
          });

          if (workspace) {
            get().addToRecent(code);

            // Increment view count (non-blocking)
            firebaseDatabase.incrementViewCount(code).catch((error: any) => {
              logger.warn('Failed to increment view count:', error);
            });
          }

          return workspace;
        } catch (error) {
          logger.error('Error loading workspace:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to load workspace';
          set({
            error: errorMessage,
            isLoading: false
          });
          return null;
        }
      },

      createWorkspace: async (data) => {
        set({ isLoading: true, error: null });

        try {
          const workspace = await firebaseDatabase.createWorkspace(data);

          set({
            workspace,
            isLoading: false
          });

          get().addToRecent(workspace.code);
          return workspace;
        } catch (error) {
          logger.error('Error creating workspace:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to create workspace';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      updateWorkspace: async (updates) => {
        const { workspace } = get();
        if (!workspace) {
          throw new Error('No workspace to update');
        }

        set({ isSyncing: true, error: null });

        try {
          const updatedWorkspace = await ProjectService.updateWorkspace(workspace.code, updates);
          if (!updatedWorkspace) {
            throw new Error('Failed to update workspace');
          }

          set({
            workspace: updatedWorkspace,
            isSyncing: false
          });
        } catch (error) {
          logger.error('Error updating workspace:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to update workspace';
          set({
            error: errorMessage,
            isSyncing: false
          });
          throw error;
        }
      },

      deleteWorkspace: async (code) => {
        set({ isLoading: true, error: null });

        try {
          await firebaseDatabase.deleteWorkspace(code);

          // Clear workspace if it's the current one
          const { workspace } = get();
          if (workspace && workspace.code === code) {
            set({ workspace: null });
          }

          // Remove from recent workspaces
          set((state) => ({
            recentWorkspaces: state.recentWorkspaces.filter(c => c !== code),
            isLoading: false
          }));
        } catch (error) {
          logger.error('Error deleting workspace:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to delete workspace';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      updateCanvas: async (data) => {
        const { workspace } = get();
        if (!workspace) {
          throw new Error('No workspace to update');
        }

        const updatedBmcData = { ...workspace.bmcData, ...data };
        await get().updateWorkspace({ bmcData: updatedBmcData });
      },

      addJournalEntry: async (content, linkedVersion) => {
        const { workspace } = get();
        if (!workspace) {
          throw new Error('No workspace to add journal entry to');
        }

        try {
          const entry = await firebaseDatabase.addJournalEntry(workspace.code, {
            content,
            linkedVersion
          });

          // Update local state
          set((state) => ({
            workspace: state.workspace ? {
              ...state.workspace,
              journal: [...state.workspace.journal, entry]
            } : null
          }));

          return entry;
        } catch (error) {
          logger.error('Error adding journal entry:', error);
          throw error;
        }
      },

      addContextNote: async (note) => {
        const { workspace } = get();
        if (!workspace) {
          throw new Error('No workspace to add context note to');
        }

        try {
          const contextNote = await firebaseDatabase.addContextNote(workspace.code, note);

          // Update local state
          set((state) => ({
            workspace: state.workspace ? {
              ...state.workspace,
              contextNotes: [...state.workspace.contextNotes, contextNote]
            } : null
          }));

          return contextNote;
        } catch (error) {
          logger.error('Error adding context note:', error);
          throw error;
        }
      },

      uploadDocument: async (file, metadata) => {
        const { workspace } = get();
        if (!workspace) {
          throw new Error('No workspace to upload document to');
        }

        try {
          const document = await firebaseDatabase.uploadDocument(workspace.code, file, metadata);

          // Update local state
          set((state) => ({
            workspace: state.workspace ? {
              ...state.workspace,
              documents: [...state.workspace.documents, document]
            } : null
          }));

          return document;
        } catch (error) {
          logger.error('Error uploading document:', error);
          throw error;
        }
      },

      subscribeToWorkspace: (code) => {
        // Unsubscribe from previous workspace
        get().unsubscribeFromWorkspace();

        const unsubscribe = firebaseDatabase.subscribeToWorkspace(code, (workspace) => {
          set({ workspace });
        });

        set({ unsubscribeWorkspace: unsubscribe });
      },

      unsubscribeFromWorkspace: () => {
        const { unsubscribeWorkspace } = get();
        if (unsubscribeWorkspace) {
          unsubscribeWorkspace();
          set({ unsubscribeWorkspace: null });
        }
      },

      setLoading: (loading) => {
        set({ isLoading: loading });
      },

      setError: (error) => {
        set({ error });
      },

      clearError: () => {
        set({ error: null });
      },

      setSyncing: (syncing) => {
        set({ isSyncing: syncing });
      },

      clearWorkspace: () => {
        get().unsubscribeFromWorkspace();
        set({ workspace: null, error: null });
      },

      addToRecent: (code) => {
        set((state) => ({
          recentWorkspaces: [
            code,
            ...state.recentWorkspaces.filter(c => c !== code)
          ].slice(0, 10)
        }));
      },

      getUserWorkspaces: async () => {
        try {
          return await firebaseDatabase.getUserWorkspaces();
        } catch (error) {
          logger.error('Error getting user workspaces:', error);
          throw error;
        }
      },

      getPublicWorkspaces: async (limit) => {
        try {
          return await firebaseDatabase.getPublicWorkspaces(limit);
        } catch (error) {
          logger.error('Error getting public workspaces:', error);
          throw error;
        }
      }
    }),
    {
      name: 'buffalo-workspace-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        recentWorkspaces: state.recentWorkspaces
        // Don't persist the full workspace, only recent codes
      })
    }
  )
);