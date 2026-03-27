import type { CanvasBlockId, ProjectCategory, Workspace } from "../../types";

export type EvidenceLinkMap = Record<CanvasBlockId, string[]>;

export interface CoreSlice {
  currentWorkspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  error: string | null;

  loadWorkspace: (code: string) => Promise<void>;
  loadWorkspaces: () => Promise<void>;
  createWorkspace: (data: {
    projectName: string;
    description?: string;
    category?: ProjectCategory;
    classCode?: string;
    stage?: Workspace["stage"];
    tags?: string[];
    location?: Workspace["location"];
    buffaloAffiliated?: boolean;
    /**
     * @deprecated projectType is no longer used. All projects are unified.
     * This parameter is kept for backwards compatibility and will be ignored.
     */
    projectType?: "showcase" | "workspace";
    oneLiner?: string;
    publicLink?: string;
  }) => Promise<Workspace>;
  updateWorkspace: (updates: Partial<Workspace>) => void;
  saveWorkspace: () => Promise<void>;
  deleteWorkspace: (workspaceCode: string) => Promise<void>;
  publishWorkspace: (workspaceCode: string) => Promise<Workspace>;
  unpublishWorkspace: (workspaceCode: string) => Promise<Workspace>;
  setWorkspace: (workspace: Workspace | null) => void;
  clearWorkspace: () => void;
  clearError: () => void;
  assignClassCode: (workspaceCode: string, classCode?: string | null) => void;
  joinGroupCode: (groupCode: string) => Promise<void>;
  leaveGroupCode: () => Promise<void>;
}

export interface CanvasSlice {
  saveAndCreateSnapshot: (note?: string) => Promise<boolean>;
  restoreVersion: (versionId: string) => Promise<void>;
  linkEvidence: (documentId: string, blockId: CanvasBlockId) => void;
  unlinkEvidence: (documentId: string, blockId: CanvasBlockId) => void;
}

export interface EncryptionSlice {
  encryptionKey: string | null;
  encryptionEnabled: boolean;
  encryptionKeyHint: string | null;

  setEncryptionKey: (key: string | null) => void;
  enableEncryption: (password: string) => Promise<void>;
  disableEncryption: () => Promise<void>;
  decryptCurrentWorkspace: (password: string) => Promise<boolean>;
}

export type WorkspaceStore = CoreSlice & CanvasSlice & EncryptionSlice;
