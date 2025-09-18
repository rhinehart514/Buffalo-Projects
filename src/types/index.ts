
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

// Tool Data Types
export interface LeanCanvasData {
  problem: string;
  solution: string;
  keyMetrics: string;
  uniqueValueProposition: string;
  unfairAdvantage: string;
  channels: string;
  customerSegments: string;
  costStructure: string;
  revenueStreams: string;
}

export interface InterviewSession {
  id: string;
  intervieweeName: string;
  date: string;
  duration: number;
  segment: string;
  responses: { [questionId: string]: string };
  insights: string[];
  actionItems: string[];
  rating: number; // 1-5 validation score
}

export interface MVPFeature {
  id: string;
  name: string;
  description: string;
  priority: 'must-have' | 'should-have' | 'nice-to-have';
  effort: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  status: 'idea' | 'planned' | 'in-progress' | 'done';
  dependencies: string[];
  userStory: string;
  acceptanceCriteria: string[];
}

export interface MVPPlan {
  features: MVPFeature[];
  timeline: {
    phase: string;
    duration: number;
    features: string[];
  }[];
  resources: {
    team: string[];
    budget: number;
    timeline: number;
  };
  riskAssessment: {
    technical: string[];
    market: string[];
    resource: string[];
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
  
  // Class association
  classCode?: string;     // Class this project belongs to
  
  // Tool states
  bmcData: CanvasState;
  leanCanvasData?: LeanCanvasData;
  interviews?: InterviewSession[];
  mvpPlan?: MVPPlan;
  projectDescription: string;
  journal: JournalEntry[];
  
  // Versioning
  versions: Version[];
  pivots: Pivot[];
  
  // AI Chat
  chatMessages: ChatMessage[];
  
  // Project Documents
  documents: ProjectDocument[];

  // Context Notes
  contextNotes: ContextNote[];

  // Iframe Embeds (for mobile compatibility)
  iframeEmbeds?: IframeEmbed[];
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
  impactScore?: number;   // 0-100 score for mobile components
}

export interface JournalEntry {
  id: string;
  timestamp: string;
  content: string;
  linkedVersion?: string;
}

export interface IframeEmbed {
  id: string;             // Required for mobile components
  url: string;
  title: string;
  description?: string;
  type: 'framer' | 'figma' | 'codepen' | 'youtube' | 'vimeo' | 'github_pages' | 'vercel' | 'netlify' | 'custom';
  embedType?: 'framer' | 'figma' | 'codepen' | 'youtube' | 'vimeo' | 'github_pages' | 'vercel' | 'netlify' | 'custom'; // Legacy
  addedAt: string;        // Required for mobile components
  dimensions?: {
    width?: number;
    height?: number;
    aspectRatio?: '16:9' | '4:3' | '1:1' | 'auto';
  };
  allowFeatures?: string[]; // ['autoplay', 'camera', 'microphone']
  isVerified?: boolean; // Security validation passed
}

export interface ProjectDocument {
  id: string;
  name: string;
  type: 'pdf' | 'txt' | 'md' | 'doc' | 'iframe_embed';
  size: number; // For iframe embeds, this represents estimated data size
  uploadedAt: string;
  content?: string; // Extracted text content (for traditional docs)
  contentPreview?: string; // First 100 chars of content for quick display
  summary?: string; // AI-generated summary
  tags?: string[]; // Auto-generated tags

  // iframe-specific fields
  iframeEmbed?: IframeEmbed;
}

export interface ContextNote {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  tags?: string[];
  category?: 'research' | 'insight' | 'competitor' | 'customer' | 'strategy' | 'general' | 'technical' | 'feature';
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
  classInfo?: {
    name: string;
    instructor: string;
  };
}

// Class Management Types
export interface ClassWorkspace {
  id: string;
  classCode: string;           // "BUF-CLASS-SPRING24-ENT101"
  teacherCode: string;         // "BUF-TEACH-XXXX" for teacher access
  name: string;                // Display name (e.g., "Entrepreneurship 101")
  instructor: string;
  semester: string;
  year: number;
  isActive: boolean;
  
  // Settings
  allowPublicProjects: boolean;
  requireProjectSubmission: boolean;
  maxProjectsPerStudent?: number;
  
  // Dates
  startDate: string;
  endDate: string;
  createdAt: string;
  
  // Teacher permissions
  permissions: TeacherPermissions;
  
  // Student management
  studentWorkspaces: string[];  // Array of student BUF-XXXX codes
  assignments: Assignment[];
  
  // Analytics cache
  lastAnalyticsUpdate?: string;
  analytics?: ClassAnalytics;
}

export interface TeacherPermissions {
  canViewAllStudentWork: boolean;
  canEditStudentProjects: boolean;
  canCreateAssignments: boolean;
  canExportClassData: boolean;
  canManageStudentAccess: boolean;
  canViewPrivateNotes: boolean;
}

export interface ClassStudent {
  projectCode: string;    // BUF-XXXX
  studentName?: string;   // Optional, can be anonymous
  joinedAt: string;
  lastActive: string;
  projectCount: number;
  currentStage?: ProjectStage;
  completedAssignments: string[];
  isActive: boolean;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  createdAt: string;
  requirements: AssignmentRequirement[];
  submissions: StudentSubmission[];
  isRequired: boolean;
  maxScore?: number;
}

export interface AssignmentRequirement {
  id: string;
  type: 'canvas_completion' | 'journal_entry' | 'version_count' | 'pivot_analysis' | 'custom';
  description: string;
  criteria: any; // Flexible criteria based on type
}

export interface StudentSubmission {
  studentCode: string;
  submittedAt: string;
  versionId?: string;
  notes?: string;
  status: 'pending' | 'completed' | 'late' | 'missing';
  grade?: number;
  feedback?: string;
}

export interface ClassAnalytics {
  totalStudents: number;
  activeStudents: number;
  totalProjects: number;
  activeProjects: number;
  averagePivots: number;
  averageVersions: number;
  engagementScore: number;
  completionRates: Record<string, number>;
  stageDistribution: Record<ProjectStage, number>;
  lastWeekActivity: number;
  commonChallenges: string[];
}

// Legacy interface for backward compatibility
export interface ClassInfo {
  id: string;
  code: string;
  name: string;
  instructor: string;
  institution?: string; // Added for institution tracking
  semester: string;
  year?: number;
  students?: ClassStudent[]; // Added for backward compatibility
  isActive?: boolean;
  allowPublicProjects?: boolean;
  requireProjectSubmission?: boolean;
  maxProjectsPerStudent?: number;
  startDate?: string;
  endDate?: string;
  createdAt: string;
  currentAssignment?: {
    id: string;
    title: string;
    description: string;
    dueDate: string;
    requirements: string[];
  };
}

// Project Stages
export type ProjectStage = 
  | 'idea' 
  | 'research' 
  | 'planning' 
  | 'building' 
  | 'testing' 
  | 'launching' 
  | 'scaling';

// User/Session Types
export interface UserSession {
  projectCode?: string;
  classCode?: string;
  lastAccessed: string;
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  autosave: boolean;
  notifications: boolean;
}
