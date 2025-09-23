import { Workspace, CanvasState, Version, JournalEntry, ChatMessage, ContextNote, ProjectDocument } from '../types';
import { ClassService } from './classService';
import WorkflowService from './workflowService';
import { CommunityService, ProjectStats } from './communityService';
import { validateProjectCode as validateCode, sanitizeInput } from '../utils/validation';
import { logger } from '../utils/logger';
import StorageService from './storageService';
import { firebaseDatabase } from './firebaseDatabase';
import { auth } from './firebase';

// Development-only logging
const logError = (message: string, error: any) => {
  logger.error(message, error);
};

// Storage keys - using legacy keys to maintain data compatibility
const WORKSPACES_STORAGE_KEY = 'buffalo-projects-workspaces';
const RECENT_PROJECTS_KEY = 'buffalo_recent_projects';
const USER_PROFILE_KEY = 'user_profile';
const WORKSPACE_BACKUP_KEY = 'workspace_backups';
// const _LAST_SYNC_KEY = 'last_firebase_sync';

// Sync configuration
const SYNC_INTERVAL_MS = 30000; // Sync every 30 seconds
// const _MAX_LOCAL_ONLY_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * ProjectService handles all workspace and project operations
 * including creation, persistence, synchronization, and Firebase integration
 * @class
 */
export class ProjectService {
  /**
   * Generates a unique project code in BUF-XXXX format
   * @returns {string} A unique project code
   * @example
   * const code = ProjectService.generateProjectCode(); // Returns: "BUF-A7K9"
   */
  static generateProjectCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'BUF-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    // Ensure uniqueness - use sync version to avoid async issues
    const existing = this.getWorkspaceSync(code);
    if (existing) {
      return this.generateProjectCode(); // Recursive retry
    }

    return code;
  }

  // Create new workspace - Firebase first
  static async createWorkspace(
    projectName: string,
    description: string = '',
    classCode?: string,
    category?: string
  ): Promise<Workspace> {
    // Sanitize inputs
    const sanitizedName = sanitizeInput(projectName);
    const sanitizedDescription = sanitizeInput(description);

    try {
      // Use Firebase to create workspace (handles authentication and unique code generation)
      const workspace = await firebaseDatabase.createWorkspace({
        projectName: sanitizedName,
        description: sanitizedDescription,
        classCode,
        category
      });

      // Cache in localStorage for offline access
      this.cacheWorkspaceLocally(workspace);

      // Associate with class if provided
      if (classCode) {
        ClassService.associateProjectWithClass(workspace.code, classCode);
      }

      logger.info(`Created workspace ${workspace.code} in Firebase`);
      return workspace;
    } catch (error) {
      // Fallback to localStorage if Firebase fails (offline mode)
      logger.warn('Firebase unavailable, creating workspace locally:', error);
      return this.createWorkspaceLocally(sanitizedName, sanitizedDescription, classCode, category);
    }
  }

  // Fallback method for offline workspace creation
  private static createWorkspaceLocally(
    projectName: string,
    description: string = '',
    classCode?: string,
    category?: string
  ): Workspace {
    const code = this.generateProjectCode();
    const now = new Date().toISOString();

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
      projectName,
      description,
      createdAt: now,
      lastModified: now,
      isPublic: false,
      classCode,
      category,
      bmcData: emptyCanvasState,
      projectDescription: description,
      journal: [],
      versions: [],
      pivots: [],
      chatMessages: [],
      documents: [],
      contextNotes: [],
    };

    // Save locally and mark for sync
    this.saveWorkspaceLocally(workspace);
    this.markForFirebaseSync(workspace.code);

    return workspace;
  }

  // Create workspace with context data from onboarding
  static async createWorkspaceWithContext(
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
  ): Promise<Workspace> {
    const workspace = await this.createWorkspace(projectName, description, classCode);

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
    await this.saveWorkspace(workspace);

    return workspace;
  }

  // Get workspace by code - Firebase first approach
  static async getWorkspace(code: string): Promise<Workspace | null> {
    try {
      // First, try Firebase with timeout (authoritative source)
      try {
        // Add timeout to Firebase call to prevent hanging
        const firebasePromise = firebaseDatabase.getWorkspace(code);
        const timeoutPromise = new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), 1000); // 1 second timeout - optimized for better UX
        });

        const workspace = await Promise.race([firebasePromise, timeoutPromise]);

        if (workspace) {
          // Cache locally for offline access
          this.cacheWorkspaceLocally(workspace);
          logger.debug(`Loaded workspace ${code} from Firebase`);
          return workspace;
        }
      } catch (firebaseError) {
        logger.debug('Firebase unavailable, trying local cache:', firebaseError);
      }

      // Fallback to local storage if Firebase is unavailable
      const workspaces = this.getAllWorkspaces();
      let workspace = workspaces.find(w => w.code === code);

      if (workspace) {
        logger.debug(`Loaded workspace ${code} from local cache`);
        // Mark for sync to Firebase when available
        this.markForFirebaseSync(code);
        return workspace;
      }

      // Try backup storage as last resort
      const backupData = StorageService.getItem<Record<string, Workspace>>(WORKSPACE_BACKUP_KEY);
      if (backupData && backupData[code]) {
        workspace = backupData[code];
        logger.info(`Recovered workspace ${code} from backup storage`);
        // Restore to main storage and mark for sync
        this.saveWorkspaceLocally(workspace);
        this.markForFirebaseSync(code);
        return workspace;
      }

      logger.warn(`Workspace ${code} not found`);
      return null;
    } catch (error) {
      logError('Error loading workspace:', error);
      return null;
    }
  }

  // Synchronous version for backward compatibility
  static getWorkspaceSync(code: string): Workspace | null {
    try {
      const workspaces = this.getAllWorkspaces();
      return workspaces.find(w => w.code === code) || null;
    } catch (error) {
      logError('Error loading workspace:', error);
      return null;
    }
  }

  // Save workspace with multiple fallback layers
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

      // Primary storage - direct localStorage for speed
      try {
        localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(workspaces));
        logger.debug(`Saved workspace ${workspace.code} to primary storage`);
      } catch (localStorageError) {
        logger.error('Primary storage failed:', localStorageError);
        // Try to clear some space and retry
        this.clearOldWorkspaces();
        localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(workspaces));
      }

      // Backup storage using StorageService with compression
      try {
        const backups = StorageService.getItem<Record<string, Workspace>>(WORKSPACE_BACKUP_KEY) || {};
        backups[workspace.code] = workspace;
        StorageService.setItem(WORKSPACE_BACKUP_KEY, backups, { compress: true });
        logger.debug(`Saved workspace ${workspace.code} to backup storage`);
      } catch (backupError) {
        logger.warn('Backup storage failed:', backupError);
      }

      // Async Firebase backup
      this.syncToFirebase(workspace).catch(err =>
        logger.error('Firebase backup failed:', err)
      );

    } catch (error) {
      logError('Error saving workspace:', error);
      // Try emergency fallback - save just this workspace
      try {
        StorageService.setItem(`emergency_${workspace.code}`, workspace);
        logger.info(`Emergency save successful for ${workspace.code}`);
      } catch (emergencyError) {
        logError('Emergency save also failed:', emergencyError);
        throw error; // Re-throw original error
      }
    }
  }

  // Get all workspaces
  static getAllWorkspaces(): Workspace[] {
    try {
      // Use direct localStorage access for legacy data compatibility
      const stored = localStorage.getItem(WORKSPACES_STORAGE_KEY);
      const workspaces = stored ? JSON.parse(stored) : [];
      if (!workspaces || !Array.isArray(workspaces)) {return [];}

      // Ensure all workspaces have required fields for backward compatibility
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
  static async updateWorkspace(
    code: string,
    updates: Partial<Workspace>
  ): Promise<Workspace | null> {
    const workspace = await this.getWorkspace(code);
    if (!workspace) {return null;}

    const updated = { ...workspace, ...updates };
    this.saveWorkspace(updated);
    return updated;
  }

  // Sync to Firebase
  private static async syncToFirebase(workspace: Workspace): Promise<void> {
    try {
      // Check if sync is needed
      const lastSync = StorageService.getItem<number>(`sync_${workspace.code}`);
      const now = Date.now();

      if (lastSync && (now - lastSync) < SYNC_INTERVAL_MS) {
        return; // Skip if synced recently
      }

      await firebaseDatabase.saveWorkspace(workspace);
      StorageService.setItem(`sync_${workspace.code}`, now);
      logger.debug(`Synced workspace ${workspace.code} to Firebase`);
    } catch (error) {
      // Silent fail - Firebase is backup, not primary
      logger.warn('Firebase sync failed:', error);
    }
  }

  // Clear old workspaces to free up space
  private static clearOldWorkspaces(): void {
    try {
      const workspaces = this.getAllWorkspaces();
      const now = Date.now();

      // Filter out workspaces not accessed in 30 days
      const recentWorkspaces = workspaces.filter(ws => {
        const lastModified = new Date(ws.lastModified).getTime();
        const age = now - lastModified;
        return age < 30 * 24 * 60 * 60 * 1000; // 30 days
      });

      if (recentWorkspaces.length < workspaces.length) {
        localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(recentWorkspaces));
        logger.info(`Cleared ${workspaces.length - recentWorkspaces.length} old workspaces`);
      }
    } catch (error) {
      logger.error('Failed to clear old workspaces:', error);
    }
  }

  // Restore from all available sources
  static async restoreAllWorkspaces(): Promise<number> {
    let restoredCount = 0;

    try {
      // Get user's workspaces from Firebase
      const firebaseWorkspaces = await firebaseDatabase.getUserWorkspaces();
      const localWorkspaces = this.getAllWorkspaces();
      const localCodes = new Set(localWorkspaces.map(w => w.code));

      for (const workspace of firebaseWorkspaces) {
        if (!localCodes.has(workspace.code)) {
          this.saveWorkspace(workspace);
          restoredCount++;
        }
      }

      if (restoredCount > 0) {
        logger.info(`Restored ${restoredCount} workspaces from Firebase`);
      }
    } catch (error) {
      logger.error('Failed to restore from Firebase:', error);
    }

    return restoredCount;
  }

  // Update BMC data and create version
  static updateBMCData(
    code: string, 
    newBMCData: CanvasState,
    createVersion: boolean = true
  ): Workspace | null {
    const workspace = this.getWorkspaceSync(code);
    if (!workspace) {return null;}

    const oldBMCData = { ...workspace.bmcData };
    workspace.bmcData = newBMCData;

    // Create version if requested
    if (createVersion) {
      this.createVersion(workspace, oldBMCData);
    }

    // Use sync version for immediate updates, async sync to Firebase
    this.saveWorkspaceLocally(workspace);
    this.markForFirebaseSync(workspace.code);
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
    const workspace = this.getWorkspaceSync(code);
    if (!workspace) {return null;}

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
    const workspace = this.getWorkspaceSync(code);
    if (!workspace) {return null;}

    workspace.chatMessages.push(message);
    this.saveWorkspace(workspace);
    return workspace;
  }

  // Toggle public status
  static togglePublic(code: string): Workspace | null {
    const workspace = this.getWorkspaceSync(code);
    if (!workspace) {return null;}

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
        if (!includePrivate && !workspace.isPublic) {return false;}
        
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
    const workspace = this.getWorkspaceSync(workspaceCode);
    if (!workspace) {return null;}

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
    const workspace = this.getWorkspaceSync(code);
    if (!workspace) {return null;}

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
      if (this.getWorkspaceSync(workspace.code)) {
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
      return StorageService.getItem<string[]>(RECENT_PROJECTS_KEY, []) || [];
    } catch {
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
      StorageService.setItem(RECENT_PROJECTS_KEY, updated);
    } catch (error) {
      logError('Error updating recent projects:', error);
    }
  }

  // Get user profile (optional, for managing multiple projects)
  static getUserProfile(): { name?: string; email?: string; projects?: string[] } | null {
    try {
      return StorageService.getItem(USER_PROFILE_KEY, null);
    } catch {
      return null;
    }
  }

  // Save user profile (optional feature)
  static saveUserProfile(profile: { name?: string; email?: string; projects?: string[] }): void {
    try {
      StorageService.setItem(USER_PROFILE_KEY, profile);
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
    const workspace = this.getWorkspaceSync(code);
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
  static async updateWorkspaceWithProgress(
    code: string,
    updates: Partial<Workspace>
  ): Promise<{ workspace: Workspace | null; progressUpdate: any }> {
    const workspace = await this.updateWorkspace(code, updates);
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

  // Create sample public projects for demo purposes
  static createSamplePublicProjects(): void {
    const existingPublic = this.getPublicProjects();
    if (existingPublic.length >= 3) {return;} // Already have enough sample projects

    const sampleProjects = [
      {
        projectName: 'Buffalo Food Truck Finder',
        description: 'AI-powered app that helps residents discover and track their favorite food trucks around Buffalo neighborhoods. Features real-time locations, menus, and social features for the foodie community.',
        bmcData: {
          keyPartners: 'Food truck owners, Local restaurants, Event organizers',
          keyActivities: 'App development, GPS tracking, Community building',
          keyResources: 'Mobile app platform, Location data, User community',
          valuePropositions: 'Real-time food truck discovery, Never miss your favorite vendors, Community-driven reviews',
          customerRelationships: 'Mobile app community, Push notifications, Social features',
          channels: 'iOS/Android app stores, Social media, Word of mouth',
          customerSegments: 'Food enthusiasts, Lunch workers, Festival goers',
          costStructure: 'Development costs, Server hosting, Marketing',
          revenueStreams: 'Freemium subscriptions, Vendor partnerships, Event promotions'
        },
        journal: [
          { id: 'j1', content: 'Started after struggling to find the best pierogi truck downtown. Buffalo has amazing food trucks but they\'re hard to track!', timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() },
          { id: 'j2', content: 'Interviewed 15 food truck owners - they want better customer engagement tools. This could help them too!', timestamp: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString() }
        ]
      },
      {
        projectName: 'WNY Clean Energy Marketplace',
        description: 'Platform connecting Western New York residents with local solar installers, energy auditors, and green technology providers. Simplifying the path to sustainable living.',
        bmcData: {
          keyPartners: 'Solar installers, Energy auditors, Local contractors, NYSERDA',
          keyActivities: 'Platform maintenance, Installer vetting, Customer education',
          keyResources: 'Web platform, Installer network, Customer data',
          valuePropositions: 'Trusted local installer network, Simplified green energy adoption, Cost savings',
          customerRelationships: 'Online platform, Customer support, Educational content',
          channels: 'Website, Local partnerships, Utility company referrals',
          customerSegments: 'Homeowners, Small businesses, Environmentally conscious consumers',
          costStructure: 'Platform development, Marketing, Customer acquisition',
          revenueStreams: 'Installer referral fees, Premium listings, Energy consultation services'
        },
        journal: [
          { id: 'j3', content: 'Buffalo has incredible potential for solar but residents don\'t know where to start. Need to make this process simple and trustworthy.', timestamp: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString() }
        ]
      },
      {
        projectName: 'Local Apprentice Network',
        description: 'Connecting Buffalo youth with skilled trade apprenticeships in construction, manufacturing, and technology. Building tomorrow\'s workforce today.',
        bmcData: {
          keyPartners: 'Local contractors, Trade unions, Manufacturing companies, High schools',
          keyActivities: 'Apprenticeship matching, Skills assessment, Career guidance',
          keyResources: 'Matching platform, Employer network, Student database',
          valuePropositions: 'Direct path to skilled careers, Local job opportunities, Hands-on learning',
          customerRelationships: 'Career counseling, Ongoing support, Alumni network',
          channels: 'High school partnerships, Community centers, Online platform',
          customerSegments: 'High school students, Career changers, Unemployed youth',
          costStructure: 'Platform development, Staff costs, Outreach programs',
          revenueStreams: 'Employer partnerships, Training programs, Government grants'
        },
        journal: [
          { id: 'j4', content: 'Buffalo needs skilled workers and our youth need opportunities. This could be the bridge between them.', timestamp: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() },
          { id: 'j5', content: 'Met with local unions - they\'re eager to participate. The demand for skilled workers is real.', timestamp: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString() }
        ]
      }
    ];

    sampleProjects.forEach(project => {
      const workspace = this.createWorkspaceLocally(project.projectName, project.description);
      workspace.bmcData = project.bmcData;
      workspace.journal = project.journal;
      workspace.isPublic = true;
      workspace.lastModified = new Date(Date.now() - Math.random() * 10 * 24 * 60 * 60 * 1000).toISOString();
      this.saveWorkspace(workspace);
    });
  }

  // Helper methods for Firebase-first architecture

  // Cache workspace locally for quick access (simple cache)
  private static cacheWorkspaceLocally(workspace: Workspace): void {
    try {
      const workspaces = this.getAllWorkspaces();
      const index = workspaces.findIndex(w => w.code === workspace.code);

      if (index >= 0) {
        workspaces[index] = workspace;
      } else {
        workspaces.push(workspace);
      }

      localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(workspaces));
      logger.debug(`Cached workspace ${workspace.code} locally`);
    } catch (error) {
      logger.warn('Failed to cache workspace locally:', error);
    }
  }

  // Save workspace locally with backup (full local save)
  private static saveWorkspaceLocally(workspace: Workspace): void {
    try {
      const workspaces = this.getAllWorkspaces();
      const index = workspaces.findIndex(w => w.code === workspace.code);

      if (index >= 0) {
        workspaces[index] = workspace;
      } else {
        workspaces.push(workspace);
      }

      // Primary storage - direct localStorage for speed
      try {
        localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(workspaces));
        logger.debug(`Saved workspace ${workspace.code} to local storage`);
      } catch (localStorageError) {
        logger.error('Local storage failed:', localStorageError);
        // Try to clear some space and retry
        this.clearOldWorkspaces();
        localStorage.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(workspaces));
      }

      // Backup storage using StorageService with compression
      try {
        const backups = StorageService.getItem<Record<string, Workspace>>(WORKSPACE_BACKUP_KEY) || {};
        backups[workspace.code] = workspace;
        StorageService.setItem(WORKSPACE_BACKUP_KEY, backups, { compress: true });
        logger.debug(`Saved workspace ${workspace.code} to backup storage`);
      } catch (backupError) {
        logger.warn('Backup storage failed:', backupError);
      }
    } catch (error) {
      logError('Error saving workspace locally:', error);
      throw error;
    }
  }

  // Mark workspace for sync to Firebase when available
  private static markForFirebaseSync(workspaceCode: string): void {
    try {
      const pendingSyncs = StorageService.getItem<string[]>('pending_firebase_syncs') || [];
      if (!pendingSyncs.includes(workspaceCode)) {
        pendingSyncs.push(workspaceCode);
        StorageService.setItem('pending_firebase_syncs', pendingSyncs);
        logger.debug(`Marked workspace ${workspaceCode} for Firebase sync`);
      }
    } catch (error) {
      logger.warn('Failed to mark workspace for sync:', error);
    }
  }

  // Process pending Firebase syncs (called when auth state changes)
  static async processPendingFirebaseSyncs(): Promise<void> {
    if (!auth.currentUser) {return;}

    try {
      const pendingSyncs = StorageService.getItem<string[]>('pending_firebase_syncs') || [];
      if (pendingSyncs.length === 0) {return;}

      logger.info(`Processing ${pendingSyncs.length} pending Firebase syncs`);
      const successfulSyncs: string[] = [];

      for (const workspaceCode of pendingSyncs) {
        try {
          const workspace = this.getWorkspaceSync(workspaceCode);
          if (workspace) {
            await firebaseDatabase.saveWorkspace(workspace);
            successfulSyncs.push(workspaceCode);
            logger.debug(`Synced workspace ${workspaceCode} to Firebase`);
          }
        } catch (error) {
          logger.warn(`Failed to sync workspace ${workspaceCode}:`, error);
        }
      }

      // Remove successfully synced workspaces from pending list
      const remainingSyncs = pendingSyncs.filter(code => !successfulSyncs.includes(code));
      StorageService.setItem('pending_firebase_syncs', remainingSyncs);

      if (successfulSyncs.length > 0) {
        logger.info(`Successfully synced ${successfulSyncs.length} workspaces to Firebase`);
      }
    } catch (error) {
      logger.error('Error processing pending Firebase syncs:', error);
    }
  }

  // Get user's workspaces from Firebase
  static async getUserWorkspacesFromFirebase(): Promise<Workspace[]> {
    if (!auth.currentUser) {return [];}

    try {
      return await firebaseDatabase.getUserWorkspaces();
    } catch (error) {
      logger.error('Failed to get user workspaces from Firebase:', error);
      return [];
    }
  }

  // Get public workspaces from Firebase
  static async getPublicWorkspacesFromFirebase(limit = 20): Promise<Workspace[]> {
    try {
      return await firebaseDatabase.getPublicWorkspaces(limit);
    } catch (error) {
      logger.error('Failed to get public workspaces from Firebase:', error);
      return [];
    }
  }
}