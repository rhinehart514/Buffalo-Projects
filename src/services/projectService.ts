import { Workspace, CanvasState, Version, JournalEntry, ChatMessage, ContextNote, ProjectDocument } from '../types';
import { ClassService } from './classService';
import WorkflowService from './workflowService';
import { CommunityService, ProjectStats } from './communityService';
import { validateProjectCode as validateCode, sanitizeProjectCode, sanitizeInput } from '../utils/validation';

// Development-only logging
const logError = (message: string, error: any) => {
  if (process.env.NODE_ENV === 'development') {
    console.error(message, error);
  }
};

// Local Storage keys
const WORKSPACES_STORAGE_KEY = 'buffalo-projects-workspaces';
const RECENT_PROJECTS_KEY = 'buffalo-projects-recent';
const USER_PROFILE_KEY = 'buffalo-projects-profile';

export class ProjectService {
  // Generate unique project code in BUF-XXXX format
  static generateProjectCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'BUF-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    // Ensure uniqueness
    const existing = this.getWorkspace(code);
    if (existing) {
      return this.generateProjectCode(); // Recursive retry
    }
    
    return code;
  }

  // Create new workspace
  static createWorkspace(
    projectName: string, 
    description: string = '',
    classCode?: string
  ): Workspace {
    // Sanitize inputs
    const sanitizedName = sanitizeInput(projectName);
    const sanitizedDescription = sanitizeInput(description);
    
    const code = this.generateProjectCode();
    const now = new Date().toISOString();

    // Initialize empty canvas state
    const emptyCanvasState: CanvasState = {
      keyPartners: '',
      keyActivities: '',
      keyResources: '',
      valuePropositions: '',
      customerRelationships: '',
      channels: '',
      customerSegments: '',
      costStructure: '',
      revenueStreams: '',
    };

    const workspace: Workspace = {
      code,
      projectName: sanitizedName,
      description: sanitizedDescription,
      createdAt: now,
      lastModified: now,
      isPublic: false,
      classCode,
      bmcData: emptyCanvasState,
      projectDescription: sanitizedDescription,
      journal: [],
      versions: [],
      pivots: [],
      chatMessages: [],
      documents: [],
      contextNotes: [],
    };

    // Save workspace
    this.saveWorkspace(workspace);

    // Associate with class if provided
    if (classCode) {
      ClassService.associateProjectWithClass(code, classCode);
    }

    return workspace;
  }

  // Create workspace with context data from onboarding
  static createWorkspaceWithContext(
    projectName: string, 
    description: string = '',
    contextData: {
      documents: ProjectDocument[];
      contextNotes: ContextNote[];
      projectGoals: string;
      targetCustomer: string;
      keyAssumptions: string[];
    },
    classCode?: string
  ): Workspace {
    const workspace = this.createWorkspace(projectName, description, classCode);

    // Add context data
    workspace.documents = contextData.documents;
    workspace.contextNotes = [...contextData.contextNotes];

    // Create goals and customer context notes if not already included
    if (contextData.projectGoals && !contextData.contextNotes.some(note => note.category === 'strategy')) {
      workspace.contextNotes.push({
        id: 'goals_' + Date.now(),
        title: 'Project Goals',
        content: contextData.projectGoals,
        category: 'strategy',
        createdAt: new Date().toISOString(),
        tags: ['goals', 'objectives']
      });
    }

    if (contextData.targetCustomer && !contextData.contextNotes.some(note => note.category === 'customer')) {
      workspace.contextNotes.push({
        id: 'customer_' + Date.now(),
        title: 'Target Customer',
        content: contextData.targetCustomer,
        category: 'customer',
        createdAt: new Date().toISOString(),
        tags: ['customer-focused', 'segments']
      });
    }

    // Add assumptions as notes
    contextData.keyAssumptions.forEach((assumption, index) => {
      workspace.contextNotes.push({
        id: `assumption_${Date.now()}_${index}`,
        title: `Key Assumption ${index + 1}`,
        content: assumption,
        category: 'insight',
        createdAt: new Date().toISOString(),
        tags: ['assumptions', 'validation-needed']
      });
    });

    // Pre-populate relevant canvas sections based on context
    if (contextData.targetCustomer) {
      workspace.bmcData.customerSegments = contextData.targetCustomer;
    }

    // Save updated workspace
    this.saveWorkspace(workspace);

    return workspace;
  }

  // Get workspace by code
  static getWorkspace(code: string): Workspace | null {
    try {
      const workspaces = this.getAllWorkspaces();
      return workspaces.find(w => w.code === code) || null;
    } catch (error) {
      logError('Error loading workspace:', error);
      return null;
    }
  }

  // Save workspace with fallback protection
  static saveWorkspace(workspace: Workspace): void {
    try {
      const workspaces = this.getAllWorkspaces();
      const index = workspaces.findIndex(w => w.code === workspace.code);

      workspace.lastModified = new Date().toISOString();

      if (index >= 0) {
        workspaces[index] = workspace;
      } else {
        workspaces.push(workspace);
      }

      const dataString = JSON.stringify(workspaces);

      // Check if localStorage has enough space (5MB quota protection)
      if (dataString.length > 4.5 * 1024 * 1024) { // 4.5MB threshold
        logError('LocalStorage approaching quota limit', { size: dataString.length });
        // In production, could implement compression or selective deletion
      }

      localStorage.setItem(WORKSPACES_STORAGE_KEY, dataString);
    } catch (error) {
      // Specific handling for quota exceeded errors
      if (error instanceof DOMException && error.code === 22) {
        logError('LocalStorage quota exceeded', error);
        // Could implement cleanup or compression here
        alert('Storage limit reached. Please contact support or clear old projects.');
      } else {
        logError('Error saving workspace:', error);
      }
      throw error; // Re-throw to allow UI error handling
    }
  }

  // Get all workspaces
  static getAllWorkspaces(): Workspace[] {
    try {
      const stored = localStorage.getItem(WORKSPACES_STORAGE_KEY);
      if (!stored) return [];

      // Parse and ensure all workspaces have required fields for backward compatibility
      const workspaces = JSON.parse(stored);
      return workspaces.map((ws: any) => ({
        ...ws,
        // Ensure all required arrays exist (for backward compatibility)
        journal: ws.journal || [],
        versions: ws.versions || [],
        pivots: ws.pivots || [],
        chatMessages: ws.chatMessages || [],
        documents: ws.documents || [],
        contextNotes: ws.contextNotes || [],
        interviews: ws.interviews || [],
        // Ensure bmcData exists with default empty strings
        bmcData: ws.bmcData || {
          keyPartners: '',
          keyActivities: '',
          keyResources: '',
          valuePropositions: '',
          customerRelationships: '',
          channels: '',
          customerSegments: '',
          costStructure: '',
          revenueStreams: ''
        }
      }));
    } catch (error) {
      logError('Error loading workspaces:', error);
      return [];
    }
  }

  // Get project stats (upvotes, views, etc.)
  static getProjectStats(code: string): ProjectStats {
    return CommunityService.getProjectStats(code);
  }

  // Get public workspaces
  static getPublicWorkspaces(limit?: number): Workspace[] {
    try {
      const workspaces = this.getAllWorkspaces()
        .filter(w => w.isPublic)
        .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
      
      return limit ? workspaces.slice(0, limit) : workspaces;
    } catch (error) {
      logError('Error loading public workspaces:', error);
      return [];
    }
  }

  // Update workspace
  static updateWorkspace(
    code: string, 
    updates: Partial<Workspace>
  ): Workspace | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    const updated = { ...workspace, ...updates };
    this.saveWorkspace(updated);
    return updated;
  }

  // Update BMC data and create version
  static updateBMCData(
    code: string, 
    newBMCData: CanvasState,
    createVersion: boolean = true
  ): Workspace | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    const oldBMCData = { ...workspace.bmcData };
    workspace.bmcData = newBMCData;

    // Create version if requested
    if (createVersion) {
      this.createVersion(workspace, oldBMCData);
    }

    this.saveWorkspace(workspace);
    return workspace;
  }

  // Create version snapshot
  private static createVersion(workspace: Workspace, bmcData: CanvasState): void {
    const version: Version = {
      id: 'v_' + Date.now(),
      timestamp: new Date().toISOString(),
      bmcData,
      projectDescription: workspace.projectDescription,
      snapshot: 'Auto-saved version',
    };

    workspace.versions.push(version);
  }

  // Add journal entry
  static addJournalEntry(
    code: string,
    content: string,
    linkedVersion?: string
  ): Workspace | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    // Ensure journal array exists (for backward compatibility)
    if (!workspace.journal) {
      workspace.journal = [];
    }

    const entry: JournalEntry = {
      id: 'journal_' + Date.now(),
      timestamp: new Date().toISOString(),
      content,
      linkedVersion,
    };

    workspace.journal.push(entry);
    this.saveWorkspace(workspace);
    return workspace;
  }

  // Add chat message
  static addChatMessage(
    code: string,
    message: ChatMessage
  ): Workspace | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    workspace.chatMessages.push(message);
    this.saveWorkspace(workspace);
    return workspace;
  }

  // Toggle public status
  static togglePublic(code: string): Workspace | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    workspace.isPublic = !workspace.isPublic;
    this.saveWorkspace(workspace);
    return workspace;
  }

  // Delete workspace
  static deleteWorkspace(code: string): boolean {
    try {
      const workspaces = this.getAllWorkspaces();
      const filtered = workspaces.filter(w => w.code !== code);
      localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(filtered));
      return true;
    } catch (error) {
      logError('Error deleting workspace:', error);
      return false;
    }
  }

  // Search workspaces
  static searchWorkspaces(query: string, includePrivate: boolean = false): Workspace[] {
    try {
      const workspaces = this.getAllWorkspaces();
      const searchTerms = query.toLowerCase().split(' ');
      
      return workspaces.filter(workspace => {
        if (!includePrivate && !workspace.isPublic) return false;
        
        const searchableText = [
          workspace.projectName,
          workspace.description,
          workspace.code,
          workspace.category || '',
          Object.values(workspace.bmcData).join(' '),
        ].join(' ').toLowerCase();

        return searchTerms.every(term => searchableText.includes(term));
      });
    } catch (error) {
      logError('Error searching workspaces:', error);
      return [];
    }
  }

  // Get workspaces by class
  static getWorkspacesByClass(classCode: string): Workspace[] {
    try {
      return this.getAllWorkspaces().filter(w => w.classCode === classCode);
    } catch (error) {
      logError('Error loading class workspaces:', error);
      return [];
    }
  }

  // Validate project code format
  static validateProjectCode(code: string): boolean {
    return validateCode(code);
  }
  
  // Get public projects
  static getPublicProjects(): Workspace[] {
    const workspaces = this.getAllWorkspaces();
    return workspaces.filter(ws => ws.isPublic);
  }
  
  // Get workflow status (for MentorHub)
  static getWorkflowStatus(workspaceCode: string) {
    const workspace = this.getWorkspace(workspaceCode);
    if (!workspace) return null;
    
    return {
      hasBusinessModel: Object.values(workspace.bmcData).some(val => val.trim() !== ''),
      hasJournal: workspace.journal.length > 0,
      hasPivots: workspace.pivots.length > 0,
      hasDocuments: workspace.documents.length > 0,
      lastUpdated: workspace.lastModified
    };
  }

  // Export workspace data (for future backup/export features)
  static exportWorkspace(code: string): string | null {
    const workspace = this.getWorkspace(code);
    if (!workspace) return null;

    return JSON.stringify(workspace, null, 2);
  }

  // Import workspace data (for future backup/import features)
  static importWorkspace(data: string): Workspace | null {
    try {
      const workspace: Workspace = JSON.parse(data);
      
      // Validate required fields
      if (!workspace.code || !workspace.projectName) {
        throw new Error('Invalid workspace data');
      }

      // Generate new code if conflict exists
      if (this.getWorkspace(workspace.code)) {
        workspace.code = this.generateProjectCode();
      }

      this.saveWorkspace(workspace);
      return workspace;
    } catch (error) {
      logError('Error importing workspace:', error);
      return null;
    }
  }

  // Get recent workspaces (for user dashboard)
  static getRecentWorkspaces(limit: number = 5): Workspace[] {
    try {
      return this.getAllWorkspaces()
        .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
        .slice(0, limit);
    } catch (error) {
      logError('Error loading recent workspaces:', error);
      return [];
    }
  }

  // Get recent project codes for quick access
  static getRecentProjects(): string[] {
    try {
      const stored = localStorage.getItem(RECENT_PROJECTS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      return [];
    }
  }

  // Add project to recent list
  static addToRecentProjects(code: string): void {
    try {
      const recent = this.getRecentProjects();
      // Remove if already exists and add to front
      const filtered = recent.filter(c => c !== code);
      const updated = [code, ...filtered].slice(0, 5); // Keep max 5
      localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(updated));
    } catch (error) {
      logError('Error updating recent projects:', error);
    }
  }

  // Get user profile (optional, for managing multiple projects)
  static getUserProfile(): { name?: string; email?: string; projects?: string[] } | null {
    try {
      const stored = localStorage.getItem(USER_PROFILE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      return null;
    }
  }

  // Save user profile (optional feature)
  static saveUserProfile(profile: { name?: string; email?: string; projects?: string[] }): void {
    try {
      localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    } catch (error) {
      logError('Error saving user profile:', error);
    }
  }

  // Get workspace completion status and next recommended tool
  static getWorkspaceProgress(code: string): {
    workspace: Workspace | null;
    workflowStatus: any;
    recommendedTool: string | null;
    completionPercentage: number;
  } {
    const workspace = this.getWorkspace(code);
    if (!workspace) {
      return {
        workspace: null,
        workflowStatus: null,
        recommendedTool: null,
        completionPercentage: 0
      };
    }

    const workflowStatus = WorkflowService.getCurrentWorkflowStatus(workspace);
    const recommendedTool = WorkflowService.getNextRecommendedTool(workspace);

    return {
      workspace,
      workflowStatus,
      recommendedTool,
      completionPercentage: workflowStatus.overallProgress
    };
  }

  // Update workspace with workflow tracking
  static updateWorkspaceWithProgress(
    code: string,
    updates: Partial<Workspace>
  ): { workspace: Workspace | null; progressUpdate: any } {
    const workspace = this.updateWorkspace(code, updates);
    if (!workspace) {
      return { workspace: null, progressUpdate: null };
    }

    const progressUpdate = this.getWorkspaceProgress(code);
    
    return { workspace, progressUpdate };
  }

  // Check if workspace needs context setup
  static needsContextSetup(workspace: Workspace): boolean {
    const hasMinimalContext = 
      workspace.description.length > 20 ||
      workspace.contextNotes.length > 0 ||
      workspace.documents.length > 0 ||
      Object.values(workspace.bmcData).some(v => v.trim().length > 0);

    return !hasMinimalContext;
  }

  // Get recommended next action for workspace
  static getRecommendedNextAction(workspace: Workspace): {
    action: 'onboarding' | 'tool' | 'share' | 'complete';
    toolId?: string;
    message: string;
    priority: 'high' | 'medium' | 'low';
  } {
    // Check if needs onboarding
    if (this.needsContextSetup(workspace)) {
      return {
        action: 'onboarding',
        message: 'Complete project setup to get personalized AI suggestions',
        priority: 'high'
      };
    }

    // Get workflow recommendations
    const workflowStatus = WorkflowService.getCurrentWorkflowStatus(workspace);
    const nextTool = WorkflowService.getNextRecommendedTool(workspace);

    if (nextTool) {
      return {
        action: 'tool',
        toolId: nextTool,
        message: `Continue with ${this.formatToolName(nextTool)}`,
        priority: workflowStatus.overallProgress < 30 ? 'high' : 'medium'
      };
    }

    // Check if ready to share
    if (workflowStatus.overallProgress >= 70 && !workspace.isPublic) {
      return {
        action: 'share',
        message: 'Consider sharing your project with the Buffalo community',
        priority: 'low'
      };
    }

    return {
      action: 'complete',
      message: 'Great progress! Continue refining and iterating',
      priority: 'low'
    };
  }

  private static formatToolName(toolId: string): string {
    const toolNames = {
      'context-setup': 'Context Setup',
      'business-canvas': 'Business Model Canvas',
      'lean-canvas': 'Lean Canvas',
      'customer-interviews': 'Customer Interviews',
      'mvp-planner': 'MVP Planner',
      'journal': 'Project Journal',
      'documents': 'Documents',
      'context-notes': 'Context Notes'
    };
    return toolNames[toolId as keyof typeof toolNames] || toolId;
  }
}