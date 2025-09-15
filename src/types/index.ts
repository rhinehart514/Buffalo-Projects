
export type CanvasBlockId =
  | 'keyPartners'
  | 'keyActivities'
  | 'valuePropositions'
  | 'customerRelationships'
  | 'customerSegments'
  | 'keyResources'
  | 'channels'
  | 'costStructure'
  | 'revenueStreams';

export interface CanvasBlockData {
  id: CanvasBlockId;
  title: string;
  description: string;
}

export type CanvasState = Record<CanvasBlockId, string>;

export interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
}

export interface SavedVersion {
  id: string;
  timestamp: string;
  data: {
    projectDescription: string;
    canvasState: CanvasState;
  };
}

// New types for BuffaloProjects
export interface Workspace {
  code: string;           // "BUF-X7K9"
  projectName: string;
  description: string;
  createdAt: string;
  lastModified: string;
  isPublic: boolean;
  publicLink?: string;
  category?: string;
  
  // Tool states
  bmcData: CanvasState;
  projectDescription: string;
  journal: JournalEntry[];
  
  // Versioning
  versions: Version[];
  pivots: Pivot[];
  
  // AI Chat
  chatMessages: ChatMessage[];
}

export interface Version {
  id: string;
  timestamp: string;
  bmcData: CanvasState;
  projectDescription: string;
  snapshot?: string;       // Brief description
}

export interface Pivot {
  id: string;
  date: string;
  fromVersion: string;
  toVersion: string;
  fields: string[];       // Which BMC fields changed
  magnitude: 'minor' | 'major' | 'complete';
  userNotes?: string;
  aiAnalysis?: string;
}

export interface JournalEntry {
  id: string;
  timestamp: string;
  content: string;
  linkedVersion?: string;
}

export interface PublicProject {
  code: string;
  name: string;
  description: string;
  link?: string;
  category: string;
  pivotCount: number;
  createdAt: string;
  lastModified: string;
}
