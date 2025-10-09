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
  type FieldValue
} from 'firebase/firestore';
import type { DocumentSnapshot } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { nanoid } from 'nanoid';

import type { Workspace, JournalEntry, ContextNote, ProjectDocument } from '../types';
import { logger } from '../utils/logger';

import { db, storage, auth } from './firebase';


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

  private constructor() {
    return;
  }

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
      const firestore = db;
      if (!firestore) {
        logger.warn('Firestore not initialized; treating workspace code as unique');
        return true;
      }

      const workspaceDoc = await getDoc(doc(firestore, 'workspaces', code));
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
    const authInstance = auth;
    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated to create workspace');
    }

    try {
      const firestore = db;
      if (!firestore) {
        throw new Error('Firebase Firestore is not initialized');
      }

      const code = await this.generateUniqueWorkspaceCode();
      const now = serverTimestamp();

      const firebaseWorkspace: Partial<Omit<FirebaseWorkspace, 'createdAt' | 'lastModified'>> & {
        createdAt: FieldValue;
        lastModified: FieldValue;
      } = {
        code,
        ownerId: authInstance.currentUser.uid,
        projectName: workspaceData.projectName,
        description: workspaceData.description || '',
        ...(workspaceData.category ? { category: workspaceData.category } : {}),
        ...(workspaceData.classCode ? { classCode: workspaceData.classCode } : {}),
        createdAt: now,
        lastModified: now,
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

      await setDoc(doc(firestore, 'workspaces', code), firebaseWorkspace);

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
      const firestore = db;
      if (!firestore) {
        logger.warn('Firestore not initialized; returning null for workspace lookup');
        return null;
      }

      const workspaceDoc = await getDoc(doc(firestore, 'workspaces', code));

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
      const authInstance = auth;
      const firestore = db;

      // Skip Firebase save if no auth
      if (!authInstance || !authInstance.currentUser) {
        logger.debug('No authenticated user, skipping Firebase save');
        return;
      }

      if (!firestore) {
        logger.warn('Firestore not initialized; skipping workspace save');
        return;
      }

      // Clean workspace data to remove undefined values that Firebase doesn't accept
      const cleanWorkspace = this.cleanDataForFirebase(workspace);

      // Convert regular workspace to Firebase format
      const firebaseWorkspace: Partial<FirebaseWorkspace> = {
        ...cleanWorkspace,
        createdAt: Timestamp.fromDate(new Date(workspace.createdAt)),
        lastModified: Timestamp.fromDate(new Date(workspace.lastModified)),
        ownerId: authInstance.currentUser?.uid || 'anonymous'
      };

      await setDoc(doc(firestore, 'workspaces', workspace.code), firebaseWorkspace);
    } catch (error) {
      logger.error('Error saving workspace to Firebase:', error);
      // Don't throw - just log error to prevent blocking local saves
      // throw error;
    }
  }

  // Update workspace
  async updateWorkspace(code: string, updates: Partial<Workspace>): Promise<Workspace> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated');
    }

    if (!firestore) {
      throw new Error('Firebase Firestore is not initialized');
    }

    try {
      // Check if user owns this workspace
      const workspaceDoc = await getDoc(doc(firestore, 'workspaces', code));
      if (!workspaceDoc.exists()) {
        throw new Error('Workspace not found');
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== authInstance.currentUser.uid) {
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

      await updateDoc(doc(firestore, 'workspaces', code), updateData);

      // Return updated workspace
      const updatedWorkspace = await this.getWorkspace(code);
      if (!updatedWorkspace) {
        throw new Error('Workspace not found after update');
      }
      return updatedWorkspace;
    } catch (error) {
      logger.error('Error updating workspace:', error);
      throw error;
    }
  }

  // Delete workspace
  async deleteWorkspace(code: string): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated');
    }

    if (!firestore) {
      throw new Error('Firebase Firestore is not initialized');
    }

    try {
      // Check ownership
      const workspaceDoc = await getDoc(doc(firestore, 'workspaces', code));
      if (!workspaceDoc.exists()) {
        throw new Error('Workspace not found');
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== authInstance.currentUser.uid) {
        throw new Error('Access denied - you do not own this workspace');
      }

      // Delete associated documents from storage
      if (storageInstance && workspace.documents && workspace.documents.length > 0) {
        const deletePromises = workspace.documents.map(async (doc) => {
          if (doc.type !== 'iframe_embed') {
            try {
              const storageRef = ref(storageInstance, `documents/${code}/${doc.id}`);
              await deleteObject(storageRef);
            } catch (error) {
              logger.warn('Error deleting document from storage:', error);
            }
          }
        });
        await Promise.all(deletePromises);
      }

      // Delete workspace document
      await deleteDoc(doc(firestore, 'workspaces', code));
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
      const firestore = db;
      if (!firestore) {
        logger.warn('Firestore not initialized; returning empty workspace query result');
        return {
          workspaces: [],
          hasMore: false
        };
      }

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

      let q = query(collection(firestore, 'workspaces'));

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
        ...(lastDoc ? { lastDoc } : {}),
        hasMore
      };
    } catch (error) {
      logger.error('Error querying workspaces:', error);
      throw error;
    }
  }

  // Get user's workspaces
  async getUserWorkspaces(userId?: string): Promise<Workspace[]> {
    const currentAuth = auth;
    const targetUserId = userId || currentAuth?.currentUser?.uid;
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
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated');
    }

    if (!firestore) {
      throw new Error('Firebase Firestore is not initialized');
    }

    if (!storageInstance) {
      throw new Error('Firebase Storage is not initialized');
    }

    try {
      // Verify workspace ownership
      const workspace = await this.getWorkspace(workspaceCode);
      if (!workspace) {
        throw new Error('Workspace not found');
      }

      const documentId = nanoid();
      const fileName = `${documentId}_${file.name}`;
      const storageRef = ref(storageInstance, `documents/${workspaceCode}/${fileName}`);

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
      await updateDoc(doc(firestore, 'workspaces', workspaceCode), {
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
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated');
    }

    if (!firestore) {
      throw new Error('Firebase Firestore is not initialized');
    }

    try {
      const journalEntry: JournalEntry = {
        id: nanoid(),
        timestamp: new Date().toISOString(),
        ...entry
      };

      await updateDoc(doc(firestore, 'workspaces', workspaceCode), {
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
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error('User must be authenticated');
    }

    if (!firestore) {
      throw new Error('Firebase Firestore is not initialized');
    }

    try {
      const contextNote: ContextNote = {
        id: nanoid(),
        createdAt: new Date().toISOString(),
        ...note
      };

      await updateDoc(doc(firestore, 'workspaces', workspaceCode), {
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
    const firestore = db;
    if (!firestore) {
      logger.warn('Firestore not initialized; workspace subscription disabled');
      callback(null);
      return () => {
        return;
      };
    }

    const unsubscribe = onSnapshot(
      doc(firestore, 'workspaces', code),
      (docSnapshot) => {
        if (docSnapshot.exists()) {
          const data = docSnapshot.data() as FirebaseWorkspace;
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
      const firestore = db;
      if (!firestore) {
        logger.debug('Firestore not initialized; skipping view count increment');
        return;
      }

      await updateDoc(doc(firestore, 'workspaces', code), {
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
    const authInstance = auth;
    const currentUserId = authInstance?.currentUser?.uid;

    if (!currentUserId) {
      return workspace.isPublic || false;
    }

    return Boolean(
      workspace.ownerId === currentUserId ||
      workspace.isPublic ||
      (workspace.collaborators && workspace.collaborators.includes(currentUserId))
    );
  }

  // Clean data for Firebase (remove undefined values)
  private cleanDataForFirebase<T>(obj: T): T {
    if (obj === undefined || obj === null) {
      return obj;
    }

    if (typeof obj !== 'object') {
      return obj;
    }

    if (obj instanceof Date || obj instanceof Timestamp) {
      return obj;
    }

    if (Array.isArray(obj)) {
      const cleanedArray = obj
        .map(item => this.cleanDataForFirebase(item) as unknown)
        .filter((item): item is Exclude<typeof item, undefined> => item !== undefined);
      // The generic preserves the original array shape; casting is safe here after runtime filtering
       
      return cleanedArray as unknown as T;
    }

    const cleanedObject = Object.entries(obj as Record<string, unknown>).reduce<Record<string, unknown>>(
      (acc, [key, value]) => {
        if (value !== undefined) {
          acc[key] = this.cleanDataForFirebase(value);
        }
        return acc;
      },
      {}
    );

    return cleanedObject as unknown as T;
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
