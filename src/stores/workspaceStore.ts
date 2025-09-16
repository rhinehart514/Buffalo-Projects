import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Workspace, CanvasState, Version, JournalEntry, Pivot, ContextNote, ProjectDocument } from '../types';

interface WorkspaceStore {
  // Current workspace
  workspace: Workspace | null;
  
  // Recent workspaces for quick access
  recentWorkspaces: string[];
  
  // Actions
  setWorkspace: (workspace: Workspace) => void;
  updateWorkspace: (updates: Partial<Workspace>) => void;
  updateCanvas: (data: Partial<CanvasState>) => void;
  addJournalEntry: (entry: JournalEntry) => void;
  addVersion: (version: Version) => void;
  addPivot: (pivot: Pivot) => void;
  addDocument: (document: ProjectDocument) => void;
  addContextNote: (note: ContextNote) => void;
  clearWorkspace: () => void;
  addToRecent: (code: string) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set) => ({
      workspace: null,
      recentWorkspaces: [],
      
      setWorkspace: (workspace) => 
        set((state) => ({
          workspace,
          recentWorkspaces: [
            workspace.code,
            ...state.recentWorkspaces.filter(code => code !== workspace.code)
          ].slice(0, 10) // Keep last 10 recent workspaces
        })),
      
      updateWorkspace: (updates) =>
        set((state) => ({
          workspace: state.workspace 
            ? { 
                ...state.workspace, 
                ...updates,
                lastModified: new Date().toISOString()
              } 
            : null
        })),
      
      updateCanvas: (data) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                bmcData: { ...state.workspace.bmcData, ...data },
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      addJournalEntry: (entry) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                journal: [...state.workspace.journal, entry],
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      addVersion: (version) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                versions: [...state.workspace.versions, version],
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      addPivot: (pivot) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                pivots: [...state.workspace.pivots, pivot],
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      addDocument: (document) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                documents: [...state.workspace.documents, document],
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      addContextNote: (note) =>
        set((state) => ({
          workspace: state.workspace
            ? {
                ...state.workspace,
                contextNotes: [...state.workspace.contextNotes, note],
                lastModified: new Date().toISOString()
              }
            : null
        })),
      
      clearWorkspace: () => set({ workspace: null }),
      
      addToRecent: (code) =>
        set((state) => ({
          recentWorkspaces: [
            code,
            ...state.recentWorkspaces.filter(c => c !== code)
          ].slice(0, 10)
        }))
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