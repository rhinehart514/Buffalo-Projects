import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  increment,
  arrayUnion,
  Timestamp,
  DocumentSnapshot
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage, auth } from './firebase';
import { Workspace, JournalEntry, ContextNote, ProjectDocument } from '../types';
import { logger } from '../utils/logger';
import { nanoid } from 'nanoid';

export interface FirebaseWorkspace extends Omit<Workspace, 'createdAt' | 'lastModified'> {
  createdAt: Timestamp;
  lastModified: Timestamp;
  ownerId: string; // Firebase UID
  collaborators?: string[]; // Array of Firebase UIDs
}

export interface WorkspaceQuery {
  limit?: number;
  orderBy?: 'createdAt' | 'lastModified' | 'projectName';
  orderDirection?: 'asc' | 'desc';
  category?: string;
  stage?: string;
  isPublic?: boolean;
  ownerId?: string;
  classCode?: string;
  startAfter?: DocumentSnapshot;
}

class FirebaseDatabaseService {
  private static instance: FirebaseDatabaseService;

  private constructor() {}

  static getInstance(): FirebaseDatabaseService {
    if (!FirebaseDatabaseService.instance) {
      FirebaseDatabaseService.instance = new FirebaseDatabaseService();
    }
    return FirebaseDatabaseService.instance;
  }

  // Generate unique workspace code
  generateWorkspaceCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'BUF-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // Check if workspace code exists
  async isWorkspaceCodeUnique(code: string): Promise<boolean> {
    try {
      const workspaceDoc = await getDoc(doc(db, 'workspaces', code));
      return !workspaceDoc.exists();
    } catch (error) {
      logger.error('Error checking workspace code uniqueness:', error);
      return false;
    }
  }

  // Generate unique workspace code (with uniqueness check)
  async generateUniqueWorkspaceCode(): Promise<string> {
    let code = this.generateWorkspaceCode();
    let attempts = 0;

    while (!(await this.isWorkspaceCodeUnique(code)) && attempts < 10) {
      code = this.generateWorkspaceCode();
      attempts++;
    }

    if (attempts >= 10) {
      throw new Error('Unable to generate unique workspace code');
    }

    return code;
  }

  // Create new workspace
  async createWorkspace(workspaceData: {
    projectName: string;
    description?: string;
    category?: string;
    classCode?: string;
  }): Promise<Workspace> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated to create workspace');
    }

    try {
      const code = await this.generateUniqueWorkspaceCode();
      const now = serverTimestamp();

      const firebaseWorkspace: Partial<FirebaseWorkspace> = {
        code,
        ownerId: auth.currentUser.uid,
        projectName: workspaceData.projectName,
        description: workspaceData.description || '',
        category: workspaceData.category,
        classCode: workspaceData.classCode,
        createdAt: now as any,
        lastModified: now as any,
        isPublic: false,

        // Initialize empty canvas state
        bmcData: {
          keyPartners: '',
          keyActivities: '',
          keyResources: '',
          valuePropositions: '',
          customerRelationships: '',
          channels: '',
          customerSegments: '',
          costStructure: '',
          revenueStreams: ''
        },

        projectDescription: workspaceData.description || '',
        journal: [],
        versions: [],
        pivots: [],
        chatMessages: [],
        documents: [],
        contextNotes: [],

        // Analytics
        viewCount: 0,
        likeCount: 0,
        commentCount: 0
      };

      await setDoc(doc(db, 'workspaces', code), firebaseWorkspace);

      // Return the workspace with converted timestamps
      return this.convertFirebaseWorkspace({
        ...firebaseWorkspace,
        createdAt: Timestamp.now(),
        lastModified: Timestamp.now()
      } as FirebaseWorkspace);
    } catch (error) {
      logger.error('Error creating workspace:', error);
      throw error;
    }
  }

  // Get workspace by code
  async getWorkspace(code: string): Promise<Workspace | null> {
    try {
      const workspaceDoc = await getDoc(doc(db, 'workspaces', code));

      if (!workspaceDoc.exists()) {
        return null;
      }

      const data = workspaceDoc.data() as FirebaseWorkspace;

      // Check if user has access to this workspace
      if (!this.hasWorkspaceAccess(data)) {
        logger.warn('Access denied to workspace:', code);
        return null; // Return null instead of throwing to allow fallback
      }

      return this.convertFirebaseWorkspace(data);
    } catch (error) {
      logger.error('Error getting workspace:', error);
      // Return null to allow fallback to localStorage instead of throwing
      return null;
    }
  }

  // Save workspace (create or update)
  async saveWorkspace(workspace: Workspace): Promise<void> {
    try {
      // Skip Firebase save if no auth
      if (!auth.currentUser) {
        logger.debug('No authenticated user, skipping Firebase save');
        return;
      }

      // Clean workspace data to remove undefined values that Firebase doesn't accept
      const cleanWorkspace = this.cleanDataForFirebase(workspace);

      // Convert regular workspace to Firebase format
      const firebaseWorkspace: Partial<FirebaseWorkspace> = {
        ...cleanWorkspace,
        createdAt: Timestamp.fromDate(new Date(workspace.createdAt)),
        lastModified: Timestamp.fromDate(new Date(workspace.lastModified)),
        ownerId: auth.currentUser?.uid || 'anonymous'
      };

      await setDoc(doc(db, 'workspaces', workspace.code), firebaseWorkspace);
    } catch (error) {
      logger.error('Error saving workspace to Firebase:', error);
      // Don't throw - just log error to prevent blocking local saves
      // throw error;
    }
  }

  // Update workspace
  async updateWorkspace(code: string, updates: Partial<Workspace>): Promise<Workspace> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }

    try {
      // Check if user owns this workspace
      const workspaceDoc = await getDoc(doc(db, 'workspaces', code));
      if (!workspaceDoc.exists()) {
        throw new Error('Workspace not found');
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== auth.currentUser.uid) {
        throw new Error('Access denied - you do not own this workspace');
      }

      // Prepare updates with server timestamp
      const updateData = {
        ...updates,
        lastModified: serverTimestamp()
      };

      // Remove undefined values
      Object.keys(updateData).forEach(key => {
        if (updateData[key as keyof typeof updateData] === undefined) {
          delete updateData[key as keyof typeof updateData];
        }
      });

      await updateDoc(doc(db, 'workspaces', code), updateData);

      // Return updated workspace
      return await this.getWorkspace(code) as Workspace;
    } catch (error) {
      logger.error('Error updating workspace:', error);
      throw error;
    }
  }

  // Delete workspace
  async deleteWorkspace(code: string): Promise<void> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }

    try {
      // Check ownership
      const workspaceDoc = await getDoc(doc(db, 'workspaces', code));
      if (!workspaceDoc.exists()) {
        throw new Error('Workspace not found');
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== auth.currentUser.uid) {
        throw new Error('Access denied - you do not own this workspace');
      }

      // Delete associated documents from storage
      if (workspace.documents && workspace.documents.length > 0) {
        const deletePromises = workspace.documents.map(async (doc) => {
          if (doc.type !== 'iframe_embed') {
            try {
              const storageRef = ref(storage, `documents/${code}/${doc.id}`);
              await deleteObject(storageRef);
            } catch (error) {
              logger.warn('Error deleting document from storage:', error);
            }
          }
        });
        await Promise.all(deletePromises);
      }

      // Delete workspace document
      await deleteDoc(doc(db, 'workspaces', code));
    } catch (error) {
      logger.error('Error deleting workspace:', error);
      throw error;
    }
  }

  // Query workspaces
  async queryWorkspaces(queryOptions: WorkspaceQuery = {}): Promise<{
    workspaces: Workspace[];
    lastDoc?: DocumentSnapshot;
    hasMore: boolean;
  }> {
    try {
      const {
        limit: queryLimit = 20,
        orderBy: orderField = 'lastModified',
        orderDirection = 'desc',
        category,
        stage,
        isPublic,
        ownerId,
        classCode,
        startAfter: startAfterDoc
      } = queryOptions;

      let q = query(collection(db, 'workspaces'));

      // Add filters
      if (category) {
        q = query(q, where('category', '==', category));
      }
      if (stage) {
        q = query(q, where('stage', '==', stage));
      }
      if (isPublic !== undefined) {
        q = query(q, where('isPublic', '==', isPublic));
      }
      if (ownerId) {
        q = query(q, where('ownerId', '==', ownerId));
      }
      if (classCode) {
        q = query(q, where('classCode', '==', classCode));
      }

      // Add ordering
      q = query(q, orderBy(orderField, orderDirection));

      // Add pagination
      if (startAfterDoc) {
        q = query(q, startAfter(startAfterDoc));
      }
      q = query(q, limit(queryLimit + 1)); // Fetch one extra to check if there are more

      const querySnapshot = await getDocs(q);
      const docs = querySnapshot.docs;

      const hasMore = docs.length > queryLimit;
      const workspaceDocs = hasMore ? docs.slice(0, -1) : docs;

      const workspaces = workspaceDocs
        .map(doc => doc.data() as FirebaseWorkspace)
        .filter(workspace => this.hasWorkspaceAccess(workspace))
        .map(workspace => this.convertFirebaseWorkspace(workspace));

      const lastDoc = workspaceDocs.length > 0 ? workspaceDocs[workspaceDocs.length - 1] : undefined;

      return {
        workspaces,
        lastDoc,
        hasMore
      };
    } catch (error) {
      logger.error('Error querying workspaces:', error);
      throw error;
    }
  }

  // Get user's workspaces
  async getUserWorkspaces(userId?: string): Promise<Workspace[]> {
    const targetUserId = userId || auth.currentUser?.uid;
    if (!targetUserId) {
      throw new Error('User ID required');
    }

    const result = await this.queryWorkspaces({
      ownerId: targetUserId,
      orderBy: 'lastModified',
      orderDirection: 'desc'
    });

    return result.workspaces;
  }

  // Get public workspaces
  async getPublicWorkspaces(limit = 20): Promise<Workspace[]> {
    const result = await this.queryWorkspaces({
      isPublic: true,
      limit,
      orderBy: 'lastModified',
      orderDirection: 'desc'
    });

    return result.workspaces;
  }

  // Upload document
  async uploadDocument(
    workspaceCode: string,
    file: File,
    metadata?: { title?: string; category?: string }
  ): Promise<ProjectDocument> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }

    try {
      // Verify workspace ownership
      const workspace = await this.getWorkspace(workspaceCode);
      if (!workspace) {
        throw new Error('Workspace not found');
      }

      const documentId = nanoid();
      const fileName = `${documentId}_${file.name}`;
      const storageRef = ref(storage, `documents/${workspaceCode}/${fileName}`);

      // Upload file
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      const document: ProjectDocument = {
        id: documentId,
        name: metadata?.title || file.name,
        type: this.getFileType(file.name),
        size: file.size,
        uploadedAt: new Date().toISOString(),
        content: '', // Will be populated by background processing
        contentPreview: '',
        summary: '',
        tags: [],
        // Store the download URL for Firebase Storage
        storagePath: downloadURL
      };

      // Update workspace with new document
      await updateDoc(doc(db, 'workspaces', workspaceCode), {
        documents: arrayUnion(document),
        lastModified: serverTimestamp()
      });

      return document;
    } catch (error) {
      logger.error('Error uploading document:', error);
      throw error;
    }
  }

  // Add journal entry
  async addJournalEntry(
    workspaceCode: string,
    entry: Omit<JournalEntry, 'id' | 'timestamp'>
  ): Promise<JournalEntry> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }

    try {
      const journalEntry: JournalEntry = {
        id: nanoid(),
        timestamp: new Date().toISOString(),
        ...entry
      };

      await updateDoc(doc(db, 'workspaces', workspaceCode), {
        journal: arrayUnion(journalEntry),
        lastModified: serverTimestamp()
      });

      return journalEntry;
    } catch (error) {
      logger.error('Error adding journal entry:', error);
      throw error;
    }
  }

  // Add context note
  async addContextNote(
    workspaceCode: string,
    note: Omit<ContextNote, 'id' | 'createdAt'>
  ): Promise<ContextNote> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }

    try {
      const contextNote: ContextNote = {
        id: nanoid(),
        createdAt: new Date().toISOString(),
        ...note
      };

      await updateDoc(doc(db, 'workspaces', workspaceCode), {
        contextNotes: arrayUnion(contextNote),
        lastModified: serverTimestamp()
      });

      return contextNote;
    } catch (error) {
      logger.error('Error adding context note:', error);
      throw error;
    }
  }

  // Subscribe to workspace changes (real-time)
  subscribeToWorkspace(
    code: string,
    callback: (workspace: Workspace | null) => void
  ): () => void {
    const unsubscribe = onSnapshot(
      doc(db, 'workspaces', code),
      (doc) => {
        if (doc.exists()) {
          const data = doc.data() as FirebaseWorkspace;
          if (this.hasWorkspaceAccess(data)) {
            callback(this.convertFirebaseWorkspace(data));
          } else {
            callback(null);
          }
        } else {
          callback(null);
        }
      },
      (error) => {
        logger.error('Error in workspace subscription:', error);
        callback(null);
      }
    );

    return unsubscribe;
  }

  // Increment workspace view count
  async incrementViewCount(code: string): Promise<void> {
    try {
      await updateDoc(doc(db, 'workspaces', code), {
        viewCount: increment(1),
        lastViewedAt: serverTimestamp()
      });
    } catch (error) {
      logger.error('Error incrementing view count:', error);
      // Don't throw - this is non-critical
    }
  }

  // Helper methods
  private hasWorkspaceAccess(workspace: FirebaseWorkspace): boolean {
    if (!auth.currentUser) {
      return workspace.isPublic || false;
    }

    return Boolean(
      workspace.ownerId === auth.currentUser.uid ||
      workspace.isPublic ||
      (workspace.collaborators && workspace.collaborators.includes(auth.currentUser.uid))
    );
  }

  // Clean data for Firebase (remove undefined values)
  private cleanDataForFirebase(obj: any): any {
    if (obj === undefined || obj === null) {return null;}
    if (typeof obj !== 'object') {return obj;}
    if (obj instanceof Date) {return obj;}
    if (obj instanceof Timestamp) {return obj;}
    if (Array.isArray(obj)) {
      return obj.map(item => this.cleanDataForFirebase(item)).filter(item => item !== undefined);
    }

    const cleaned: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = this.cleanDataForFirebase(value);
      }
    }
    return cleaned;
  }

  private convertFirebaseWorkspace(firebaseWorkspace: FirebaseWorkspace): Workspace {
    return {
      ...firebaseWorkspace,
      createdAt: firebaseWorkspace.createdAt.toDate().toISOString(),
      lastModified: firebaseWorkspace.lastModified.toDate().toISOString()
    };
  }

  private getFileType(filename: string): 'pdf' | 'txt' | 'md' | 'doc' | 'iframe_embed' {
    const extension = filename.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return 'pdf';
      case 'txt':
        return 'txt';
      case 'md':
        return 'md';
      case 'doc':
      case 'docx':
        return 'doc';
      default:
        return 'txt';
    }
  }
}

// Export singleton instance
export const firebaseDatabase = FirebaseDatabaseService.getInstance();
export default firebaseDatabase;