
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
