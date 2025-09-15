import { create } from 'zustand';
import type { Workspace, JournalEntry, ChatMessage } from '../types/index';
import * as workspaceService from '../services/workspaceService';
import { nanoid } from 'nanoid';

interface WorkspaceStore {
  workspace: Workspace | null;
  loading: boolean;
  error: string | null;
  
  // Actions
  loadWorkspace: (code: string) => Promise<boolean>;
  createNewWorkspace: (code: string, projectName?: string) => void;
  saveWorkspace: () => void;
  updateBMC: (field: string, value: string) => void;
  updateProjectInfo: (name: string, description: string) => void;
  addJournalEntry: (content: string) => void;
  addChatMessage: (message: ChatMessage) => void;
  togglePublic: () => void;
  setPublicLink: (link: string) => void;
  setCategory: (category: string) => void;
  createSnapshot: (description?: string) => void;
  reset: () => void;
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  workspace: null,
  loading: false,
  error: null,
  
  loadWorkspace: async (code: string) => {
    set({ loading: true, error: null });
    
    const workspace = workspaceService.loadWorkspace(code);
    
    if (workspace) {
      set({ workspace, loading: false });
      return true;
    } else {
      set({ workspace: null, loading: false, error: 'Workspace not found' });
      return false;
    }
  },
  
  createNewWorkspace: (code: string, projectName?: string) => {
    const workspace = workspaceService.createWorkspace(code, projectName);
    workspaceService.saveWorkspace(workspace);
    set({ workspace, error: null });
  },
  
  saveWorkspace: () => {
    const { workspace } = get();
    if (workspace) {
      workspaceService.saveWorkspace(workspace);
    }
  },
  
  updateBMC: (field: string, value: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      bmcData: {
        ...workspace.bmcData,
        [field]: value,
      },
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  updateProjectInfo: (name: string, description: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      projectName: name,
      projectDescription: description,
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  addJournalEntry: (content: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const entry: JournalEntry = {
      id: nanoid(),
      timestamp: new Date().toISOString(),
      content,
      linkedVersion: workspace.versions.length > 0 
        ? workspace.versions[workspace.versions.length - 1].id 
        : undefined,
    };
    
    const updatedWorkspace = {
      ...workspace,
      journal: [...workspace.journal, entry],
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  addChatMessage: (message: ChatMessage) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      chatMessages: [...workspace.chatMessages, message],
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  togglePublic: () => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      isPublic: !workspace.isPublic,
    };
    
    if (!updatedWorkspace.isPublic) {
      workspaceService.removePublicProject(workspace.code);
    }
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  setPublicLink: (link: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      publicLink: link,
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  setCategory: (category: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    const updatedWorkspace = {
      ...workspace,
      category,
    };
    
    set({ workspace: updatedWorkspace });
    workspaceService.saveWorkspace(updatedWorkspace);
  },
  
  createSnapshot: (description?: string) => {
    const { workspace } = get();
    if (!workspace) return;
    
    workspaceService.saveVersion(workspace, description);
    
    // Reload to get updated versions and pivots
    const updatedWorkspace = workspaceService.loadWorkspace(workspace.code);
    if (updatedWorkspace) {
      set({ workspace: updatedWorkspace });
    }
  },
  
  reset: () => {
    set({ workspace: null, loading: false, error: null });
  },
}));