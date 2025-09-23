import { Workspace, ClassWorkspace } from '../types';
import { authService } from './firebaseAuth';
import { firebaseDatabase } from './firebaseDatabase';
import { logger } from '../utils/logger';
import StorageService from './storageService';

export interface MigrationResult {
  success: boolean;
  migratedWorkspaces: number;
  errors: string[];
  skippedWorkspaces: string[];
  details: {
    totalFound: number;
    successful: string[];
    failed: { code: string; error: string }[];
  };
}

export interface LocalStorageData {
  workspaces: Workspace[];
  recentProjects: string[];
  userProfile?: any;
  classes?: ClassWorkspace[];
}

class MigrationService {
  private static instance: MigrationService;

  private constructor() {}

  static getInstance(): MigrationService {
    if (!MigrationService.instance) {
      MigrationService.instance = new MigrationService();
    }
    return MigrationService.instance;
  }

  // Check if user has localStorage data to migrate
  hasLocalStorageData(): boolean {
    try {
      const workspaces = StorageService.getItem<Workspace[]>('workspaces', []) || [];
      return workspaces.length > 0;
    } catch (error) {
      logger.error('Error checking localStorage data:', error);
      return false;
    }
  }

  // Get all localStorage data for preview
  getLocalStorageData(): LocalStorageData {
    try {
      return {
        workspaces: StorageService.getItem<Workspace[]>('workspaces', []) || [],
        recentProjects: StorageService.getItem<string[]>('recent_projects', []) || [],
        userProfile: StorageService.getItem('user_profile', null),
        classes: StorageService.getItem<ClassWorkspace[]>('classes', []) || []
      };
    } catch (error) {
      logger.error('Error getting localStorage data:', error);
      return {
        workspaces: [],
        recentProjects: [],
        userProfile: null,
        classes: []
      };
    }
  }

  // Migrate all localStorage data to Firebase
  async migrateToFirebase(): Promise<MigrationResult> {
    if (!authService.isAuthenticated()) {
      throw new Error('User must be authenticated to migrate data');
    }

    const result: MigrationResult = {
      success: false,
      migratedWorkspaces: 0,
      errors: [],
      skippedWorkspaces: [],
      details: {
        totalFound: 0,
        successful: [],
        failed: []
      }
    };

    try {
      const localData = this.getLocalStorageData();
      result.details.totalFound = localData.workspaces.length;

      if (localData.workspaces.length === 0) {
        result.success = true;
        return result;
      }

      // Migrate workspaces one by one
      for (const workspace of localData.workspaces) {
        try {
          await this.migrateWorkspace(workspace);
          result.details.successful.push(workspace.code);
          result.migratedWorkspaces++;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          logger.error(`Error migrating workspace ${workspace.code}:`, error);

          result.errors.push(`${workspace.code}: ${errorMessage}`);
          result.details.failed.push({
            code: workspace.code,
            error: errorMessage
          });

          // Check if it's a code conflict
          if (errorMessage.includes('already exists') || errorMessage.includes('unique')) {
            result.skippedWorkspaces.push(workspace.code);
          }
        }
      }

      // Migration is successful if we migrated some workspaces and don't have critical errors
      result.success = result.migratedWorkspaces > 0 || result.details.totalFound === 0;

      // If successful, clean up localStorage (but keep a backup)
      if (result.success && result.migratedWorkspaces > 0) {
        await this.createLocalStorageBackup(localData);
        this.clearLocalStorage();
      }

      return result;
    } catch (error) {
      logger.error('Migration error:', error);
      result.errors.push(`Migration failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return result;
    }
  }

  // Migrate a single workspace
  private async migrateWorkspace(localWorkspace: Workspace): Promise<void> {
    try {
      // Check if workspace with this code already exists
      const existingWorkspace = await firebaseDatabase.getWorkspace(localWorkspace.code);
      if (existingWorkspace) {
        throw new Error(`Workspace with code ${localWorkspace.code} already exists`);
      }

      // Generate new code if needed (in case of conflicts)
      let workspaceCode = localWorkspace.code;
      let attempts = 0;

      while (!(await firebaseDatabase.isWorkspaceCodeUnique(workspaceCode)) && attempts < 5) {
        workspaceCode = await firebaseDatabase.generateUniqueWorkspaceCode();
        attempts++;
      }

      if (attempts >= 5) {
        throw new Error('Unable to generate unique workspace code');
      }

      // Prepare workspace data for Firebase
      const workspaceData = {
        projectName: localWorkspace.projectName,
        description: localWorkspace.description,
        category: localWorkspace.category,
        classCode: localWorkspace.classCode
      };

      // Create the workspace in Firebase
      const newWorkspace = await firebaseDatabase.createWorkspace(workspaceData);

      // Update with all the local data
      const updateData: Partial<Workspace> = {
        // Canvas data
        bmcData: localWorkspace.bmcData,
        leanCanvasData: localWorkspace.leanCanvasData,
        mvpPlan: localWorkspace.mvpPlan,
        projectDescription: localWorkspace.projectDescription,

        // Content arrays
        journal: localWorkspace.journal || [],
        versions: localWorkspace.versions || [],
        pivots: localWorkspace.pivots || [],
        chatMessages: localWorkspace.chatMessages || [],
        contextNotes: localWorkspace.contextNotes || [],

        // Settings
        isPublic: localWorkspace.isPublic,
        publicLink: localWorkspace.publicLink,

        // Analytics (will be added by Firebase as needed)
      };

      // Handle documents separately (they may need special migration)
      if (localWorkspace.documents && localWorkspace.documents.length > 0) {
        updateData.documents = await this.migrateDocuments(localWorkspace.documents, newWorkspace.code);
      }

      // Update the workspace with migrated data
      await firebaseDatabase.updateWorkspace(newWorkspace.code, updateData);

      logger.info(`Successfully migrated workspace: ${localWorkspace.code} -> ${newWorkspace.code}`);
    } catch (error) {
      logger.error(`Error migrating workspace ${localWorkspace.code}:`, error);
      throw error;
    }
  }

  // Migrate documents (convert localStorage references to Firebase Storage)
  private async migrateDocuments(
    localDocuments: any[],
    _workspaceCode: string
  ): Promise<any[]> {
    const migratedDocuments = [];

    for (const doc of localDocuments) {
      try {
        // For iframe embeds, no file migration needed
        if (doc.type === 'iframe_embed') {
          migratedDocuments.push(doc);
          continue;
        }

        // For other documents, we'll need to handle them specially
        // For now, we'll preserve the metadata but mark them as needing re-upload
        const migratedDoc = {
          ...doc,
          migrationNote: 'Document metadata migrated from localStorage. File may need to be re-uploaded.',
          needsReupload: true
        };

        migratedDocuments.push(migratedDoc);
      } catch (error) {
        logger.warn(`Error migrating document ${doc.id}:`, error);
        // Skip documents that fail to migrate
      }
    }

    return migratedDocuments;
  }

  // Create a backup of localStorage data before clearing
  private async createLocalStorageBackup(data: LocalStorageData): Promise<void> {
    try {
      const backupData = {
        ...data,
        backupCreatedAt: new Date().toISOString(),
        migratedBy: authService.getCurrentUser()?.uid
      };

      StorageService.setItem('migration_backup', backupData);
      logger.info('Created localStorage backup before migration');
    } catch (error) {
      logger.warn('Failed to create localStorage backup:', error);
      // Don't fail migration for backup errors
    }
  }

  // Clear localStorage after successful migration
  private clearLocalStorage(): void {
    try {
      // Clear workspace-related data
      StorageService.removeItem('workspaces');
      StorageService.removeItem('recent_projects');
      StorageService.removeItem('user_profile');
      StorageService.removeItem('classes');

      // Keep settings and preferences
      // Don't clear: theme, notifications, etc.

      logger.info('Cleared localStorage after successful migration');
    } catch (error) {
      logger.warn('Error clearing localStorage:', error);
      // Don't fail migration for cleanup errors
    }
  }

  // Check if migration is in progress
  isMigrationInProgress(): boolean {
    try {
      return StorageService.getItem<boolean>('migration_in_progress', false) ?? false;
    } catch {
      return false;
    }
  }

  // Set migration in progress flag
  setMigrationInProgress(inProgress: boolean): void {
    try {
      if (inProgress) {
        StorageService.setItem('migration_in_progress', true);
      } else {
        StorageService.removeItem('migration_in_progress');
      }
    } catch (error) {
      logger.warn('Error setting migration progress flag:', error);
    }
  }

  // Restore from backup (in case of migration issues)
  async restoreFromBackup(): Promise<boolean> {
    try {
      const backup = StorageService.getItem<(LocalStorageData & { backupCreatedAt: string }) | null>('migration_backup', null);

      if (!backup) {
        logger.warn('No migration backup found');
        return false;
      }

      // Restore the data
      StorageService.setItem('workspaces', backup.workspaces);
      StorageService.setItem('recent_projects', backup.recentProjects);
      if (backup.userProfile) {
        StorageService.setItem('user_profile', backup.userProfile);
      }
      if (backup.classes) {
        StorageService.setItem('classes', backup.classes);
      }

      logger.info('Restored localStorage from backup');
      return true;
    } catch (error) {
      logger.error('Error restoring from backup:', error);
      return false;
    }
  }

  // Get migration backup info
  getBackupInfo(): { exists: boolean; createdAt?: string; workspaceCount?: number } {
    try {
      const backup = StorageService.getItem<LocalStorageData & { backupCreatedAt: string }>('migration_backup', undefined);

      if (!backup) {
        return { exists: false };
      }

      return {
        exists: true,
        createdAt: backup.backupCreatedAt,
        workspaceCount: backup.workspaces.length
      };
    } catch {
      return { exists: false };
    }
  }

  // Clear migration backup
  clearBackup(): void {
    try {
      StorageService.removeItem('migration_backup');
      logger.info('Cleared migration backup');
    } catch (error) {
      logger.warn('Error clearing migration backup:', error);
    }
  }
}

// Export singleton instance
export const migrationService = MigrationService.getInstance();
export default migrationService;