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
  arrayUnion,
  Timestamp,
  type FieldValue,
  getCountFromServer,
  runTransaction,
} from "firebase/firestore";
import type { DocumentSnapshot } from "firebase/firestore";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { nanoid } from "nanoid";

import type {
  Workspace,
  JournalEntry,
  ContextNote,
  ProjectDocument,
  ProjectDocumentKind,
  User,
  ProjectCategory,
} from "../types";
import { isOfflineFirebaseError } from "../utils/firebaseErrors";
import { logger } from "../utils/logger";
import { createSlug, withRandomSuffix } from "../utils/slugGenerator";

import { failureNotificationService } from "./failureNotificationService";
import { db, storage, auth } from "./firebase";
import { userDataService } from "./userDataService";
import { workspaceMetricsService } from "./workspaceMetricsService";

export { mediaUploadService } from "./mediaUploadService";
export { userDataService } from "./userDataService";
export { workspaceMetricsService } from "./workspaceMetricsService";

export interface FirebaseWorkspace
  extends Omit<Workspace, "createdAt" | "lastModified"> {
  createdAt: Timestamp;
  lastModified: Timestamp;
  ownerId: string; // Firebase UID
  collaborators?: string[]; // Array of Firebase UIDs
}

export interface WorkspaceQuery {
  limit?: number;
  orderBy?: "createdAt" | "lastModified" | "projectName" | "publishedAt";
  orderDirection?: "asc" | "desc";
  category?: ProjectCategory;
  stage?: string;
  isPublic?: boolean;
  ownerId?: string;
  classCode?: string;
  startAfter?: DocumentSnapshot;
  tagsAny?: string[];
  location?: "buffalo" | "remote";
  buffaloAffiliated?: boolean;
}

export interface CreateProjectInput {
  projectName: string;
  description?: string;
  stage?: Workspace["stage"];
  tags?: string[];
  location?: Workspace["location"];
  category?: ProjectCategory;
  classCode?: string;
  buffaloAffiliated?: boolean;
  /**
   * @deprecated projectType is no longer used. All projects are unified.
   * This parameter is kept for backwards compatibility and will be ignored.
   */
  projectType?: "showcase" | "workspace";
  oneLiner?: string;
  publicLink?: string;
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

  generateWorkspaceCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "BUF-";
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  async isWorkspaceCodeUnique(code: string): Promise<boolean> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.warn(
          "Firestore not initialized; treating workspace code as unique",
        );
        return true;
      }

      const workspaceDoc = await getDoc(doc(firestore, "workspaces", code));
      return !workspaceDoc.exists();
    } catch (error) {
      logger.error("Error checking workspace code uniqueness:", error);
      return false;
    }
  }

  async generateUniqueWorkspaceCode(): Promise<string> {
    let code = this.generateWorkspaceCode();
    let attempts = 0;

    while (!(await this.isWorkspaceCodeUnique(code)) && attempts < 10) {
      code = this.generateWorkspaceCode();
      attempts++;
    }

    if (attempts >= 10) {
      throw new Error("Unable to generate unique workspace code");
    }

    return code;
  }

  async createProject(projectData: CreateProjectInput): Promise<Workspace> {
    const authInstance = auth;
    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated to create project");
    }

    try {
      const firestore = db;
      if (!firestore) {
        throw new Error("Firebase Firestore is not initialized");
      }

      const projectRef = doc(collection(firestore, "workspaces"));
      const projectId = projectRef.id;
      const now = serverTimestamp();

      const firebaseWorkspace: Partial<
        Omit<FirebaseWorkspace, "createdAt" | "lastModified">
      > & {
        createdAt: FieldValue;
        lastModified: FieldValue;
      } = {
        code: projectId,
        ownerId: authInstance.currentUser.uid,
        userId: authInstance.currentUser.uid,
        projectName: projectData.projectName,
        description: projectData.description || "",
        projectDescription: projectData.description || "",
        ...(projectData.stage ? { stage: projectData.stage } : {}),
        tags: projectData.tags ?? [],
        ...(projectData.location ? { location: projectData.location } : {}),
        ...(projectData.category ? { category: projectData.category } : {}),
        ...(projectData.classCode ? { classCode: projectData.classCode } : {}),
        ...(projectData.projectType
          ? { projectType: projectData.projectType }
          : {}),
        ...(projectData.oneLiner ? { oneLiner: projectData.oneLiner } : {}),
        ...(projectData.publicLink
          ? { publicLink: projectData.publicLink }
          : {}),
        buffaloAffiliated: projectData.buffaloAffiliated ?? false,
        createdAt: now,
        lastModified: now,
        isPublic: false,
        bmcData: {
          keyPartners: "",
          keyActivities: "",
          keyResources: "",
          valuePropositions: "",
          customerRelationships: "",
          channels: "",
          customerSegments: "",
          costStructure: "",
          revenueStreams: "",
        },
        journal: [],
        versions: [],
        pivots: [],
        chatMessages: [],
        documents: [],
        evidenceLinks: {},
        contextNotes: [],

        views: 0,
        appreciations: 0,
        commentCount: 0,
      };

      try {
        const userDocRef = doc(
          firestore,
          "users",
          authInstance.currentUser.uid,
        );
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data() as {
            displayName?: string;
            firstName?: string;
            lastName?: string;
          };
          const creatorName =
            userData.displayName ||
            (userData.firstName && userData.lastName
              ? `${userData.firstName} ${userData.lastName}`
              : null);
          if (creatorName) {
            firebaseWorkspace.creator = creatorName;
          }
        }
      } catch (error) {
        // Don't fail workspace creation if user profile fetch fails
        logger.warn(
          "Could not fetch user profile for creator attribution:",
          error,
        );
      }

      await setDoc(projectRef, firebaseWorkspace);

      return this.convertFirebaseWorkspace({
        ...firebaseWorkspace,
        createdAt: Timestamp.now(),
        lastModified: Timestamp.now(),
      } as FirebaseWorkspace);
    } catch (error) {
      logger.error("Error creating project:", error);
      throw error;
    }
  }

  async createWorkspace(workspaceData: {
    projectName: string;
    description?: string;
    category?: ProjectCategory;
    classCode?: string;
    stage?: Workspace["stage"];
    tags?: string[];
    location?: Workspace["location"];
    buffaloAffiliated?: boolean;
    projectType?: "showcase" | "workspace";
    oneLiner?: string;
    publicLink?: string;
  }): Promise<Workspace> {
    return this.createProject({
      projectName: workspaceData.projectName,
      ...(workspaceData.description
        ? { description: workspaceData.description }
        : {}),
      ...(workspaceData.category ? { category: workspaceData.category } : {}),
      ...(workspaceData.classCode
        ? { classCode: workspaceData.classCode }
        : {}),
      ...(workspaceData.stage ? { stage: workspaceData.stage } : {}),
      ...(workspaceData.tags ? { tags: workspaceData.tags } : {}),
      ...(workspaceData.location ? { location: workspaceData.location } : {}),
      ...(workspaceData.buffaloAffiliated !== undefined
        ? { buffaloAffiliated: workspaceData.buffaloAffiliated }
        : {}),
      ...(workspaceData.projectType
        ? { projectType: workspaceData.projectType }
        : {}),
      ...(workspaceData.oneLiner ? { oneLiner: workspaceData.oneLiner } : {}),
      ...(workspaceData.publicLink
        ? { publicLink: workspaceData.publicLink }
        : {}),
    });
  }

  async getWorkspace(code: string): Promise<Workspace | null> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.warn(
          "Firestore not initialized; returning null for workspace lookup",
        );
        return null;
      }

      const workspaceDoc = await getDoc(doc(firestore, "workspaces", code));

      if (!workspaceDoc.exists()) {
        return null;
      }

      const data = workspaceDoc.data() as FirebaseWorkspace;

      if (!this.hasWorkspaceAccess(data)) {
        return null;
      }

      return this.convertFirebaseWorkspace(data);
    } catch (error) {
      if (isOfflineFirebaseError(error)) {
        logger.warn("Firestore offline; returning null for workspace lookup");
        return null;
      }
      logger.error("Error getting workspace:", error);
      return null;
    }
  }

  async getPublicWorkspaceBySlug(slug: string): Promise<Workspace | null> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.warn(
          "Firestore not initialized; returning null for public workspace lookup",
        );
        return null;
      }

      const q = query(
        collection(firestore, "workspaces"),
        where("slug", "==", slug),
        where("isPublic", "==", true),
        limit(1),
      );

      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        return null;
      }

      const docSnapshot = snapshot.docs[0]!;
      const data = docSnapshot.data() as FirebaseWorkspace;
      return this.convertFirebaseWorkspace(data);
    } catch (error) {
      if (isOfflineFirebaseError(error)) {
        logger.warn("Firestore offline; returning null for slug lookup");
        return null;
      }
      logger.error("Error fetching public workspace by slug:", error);
      return null;
    }
  }

  async saveWorkspace(workspace: Workspace): Promise<void> {
    try {
      const authInstance = auth;
      const firestore = db;

      if (!authInstance || !authInstance.currentUser) {
        return;
      }

      if (!firestore) {
        return;
      }

      const cleanWorkspace = this.cleanDataForFirebase(workspace);

      const firebaseWorkspace: Partial<FirebaseWorkspace> = {
        ...cleanWorkspace,
        createdAt: Timestamp.fromDate(new Date(workspace.createdAt)),
        lastModified: Timestamp.fromDate(new Date(workspace.lastModified)),
        ownerId: authInstance.currentUser?.uid || "anonymous",
      };

      await setDoc(
        doc(firestore, "workspaces", workspace.code),
        firebaseWorkspace,
      );
    } catch (error) {
      logger.error("Error saving workspace to Firebase:", error);
    }
  }

  async updateWorkspace(
    code: string,
    updates: Partial<Workspace>,
  ): Promise<Workspace> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const workspaceDoc = await getDoc(doc(firestore, "workspaces", code));
      if (!workspaceDoc.exists()) {
        throw new Error("Workspace not found");
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== authInstance.currentUser.uid) {
        throw new Error("Access denied - you do not own this workspace");
      }

      const updateData = {
        ...updates,
        lastModified: serverTimestamp(),
      };

      Object.keys(updateData).forEach((key) => {
        if (updateData[key as keyof typeof updateData] === undefined) {
          delete updateData[key as keyof typeof updateData];
        }
      });

      await updateDoc(doc(firestore, "workspaces", code), updateData);

      const updatedWorkspace = await this.getWorkspace(code);
      if (!updatedWorkspace) {
        throw new Error("Workspace not found after update");
      }
      return updatedWorkspace;
    } catch (error) {
      logger.error("Error updating workspace:", error);
      throw error;
    }
  }

  async deleteWorkspace(code: string): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const workspaceDoc = await getDoc(doc(firestore, "workspaces", code));
      if (!workspaceDoc.exists()) {
        throw new Error("Workspace not found");
      }

      const workspace = workspaceDoc.data() as FirebaseWorkspace;
      if (workspace.ownerId !== authInstance.currentUser.uid) {
        throw new Error("Access denied - you do not own this workspace");
      }

      if (
        storageInstance &&
        workspace.documents &&
        workspace.documents.length > 0
      ) {
        const deletePromises = workspace.documents.map(async (doc) => {
          if (doc.type !== "iframe_embed") {
            try {
              const storageRef = ref(
                storageInstance,
                `documents/${code}/${doc.id}`,
              );
              await deleteObject(storageRef);
            } catch (error) {
              logger.warn("Error deleting document from storage:", error);
            }
          }
        });
        await Promise.all(deletePromises);
      }

      await deleteDoc(doc(firestore, "workspaces", code));
    } catch (error) {
      logger.error("Error deleting workspace:", error);
      throw error;
    }
  }

  async publishWorkspace(code: string): Promise<Workspace> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated to publish workspace");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const workspaceRef = doc(firestore, "workspaces", code);
      const workspaceSnap = await getDoc(workspaceRef);

      if (!workspaceSnap.exists()) {
        throw new Error("Workspace not found");
      }

      const data = workspaceSnap.data() as FirebaseWorkspace & {
        publishedAt?: Timestamp | null;
        slug?: string;
      };

      if (data.ownerId !== authInstance.currentUser.uid) {
        throw new Error("Access denied - you do not own this workspace");
      }

      const previousSlug = data.slug ?? null;
      const slug =
        previousSlug ||
        withRandomSuffix(createSlug(data.projectName) || "project");

      await updateDoc(workspaceRef, {
        isPublic: true,
        slug,
        publishedAt: serverTimestamp(),
        lastModified: serverTimestamp(),
      });

      const updatedWorkspace = await this.getWorkspace(code);
      if (!updatedWorkspace) {
        throw new Error("Workspace not found after publish");
      }

      return updatedWorkspace;
    } catch (error) {
      logger.error("Error publishing workspace:", error);

      // Report failure to notification service
      failureNotificationService.reportFailure(error, {
        operation: "Publish project",
        category: "publish",
        message: "Failed to publish project",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode: code },
      });

      throw error;
    }
  }

  async unpublishWorkspace(code: string): Promise<Workspace> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated to unpublish workspace");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      await runTransaction(firestore, async (transaction) => {
        const workspaceRef = doc(firestore, "workspaces", code);
        const workspaceDoc = await transaction.get(workspaceRef);

        if (!workspaceDoc.exists()) {
          throw new Error("Workspace not found");
        }

        const data = workspaceDoc.data() as FirebaseWorkspace & {
          slug?: string;
        };
        if (data.ownerId !== authInstance.currentUser!.uid) {
          throw new Error("Access denied - you do not own this workspace");
        }

        const slug = data.slug;

        transaction.update(workspaceRef, {
          isPublic: false,
          publishedAt: null,
          lastModified: serverTimestamp(),
        });

        return { slug };
      });

      const updatedWorkspace = await this.getWorkspace(code);
      if (!updatedWorkspace) {
        throw new Error("Workspace not found after unpublish");
      }

      return updatedWorkspace;
    } catch (error) {
      logger.error("Error unpublishing workspace:", error);

      // Report failure to notification service
      failureNotificationService.reportFailure(error, {
        operation: "Unpublish project",
        category: "publish",
        message: "Failed to unpublish project",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode: code },
      });

      throw error;
    }
  }

  async queryWorkspaces(queryOptions: WorkspaceQuery = {}): Promise<{
    workspaces: Workspace[];
    lastDoc?: DocumentSnapshot;
    hasMore: boolean;
  }> {
    try {
      const firestore = db;
      if (!firestore) {
        logger.warn(
          "Firestore not initialized; returning empty workspace query result",
        );
        return {
          workspaces: [],
          hasMore: false,
        };
      }

      const {
        limit: queryLimit = 20,
        orderBy: orderField = "lastModified",
        orderDirection = "desc",
        category,
        stage,
        isPublic,
        ownerId,
        classCode,
        startAfter: startAfterDoc,
        tagsAny,
        location,
        buffaloAffiliated,
      } = queryOptions;

      let q = query(collection(firestore, "workspaces"));

      if (category) {
        q = query(q, where("category", "==", category));
      }
      if (stage) {
        q = query(q, where("stage", "==", stage));
      }
      if (isPublic !== undefined) {
        q = query(q, where("isPublic", "==", isPublic));
      }
      if (ownerId) {
        q = query(q, where("ownerId", "==", ownerId));
      }
      if (classCode) {
        q = query(q, where("classCode", "==", classCode));
      }
      if (location) {
        q = query(q, where("location", "==", location));
      }
      if (buffaloAffiliated !== undefined) {
        q = query(q, where("buffaloAffiliated", "==", buffaloAffiliated));
      }
      if (tagsAny && tagsAny.length > 0) {
        const uniqueTags = Array.from(new Set(tagsAny)).slice(0, 10);
        if (uniqueTags.length > 0) {
          q = query(q, where("tags", "array-contains-any", uniqueTags));
        }
      }

      q = query(q, orderBy(orderField, orderDirection));

      if (startAfterDoc) {
        q = query(q, startAfter(startAfterDoc));
      }
      q = query(q, limit(queryLimit + 1)); // Fetch one extra to check if there are more

      const querySnapshot = await getDocs(q);
      const docs = querySnapshot.docs;

      const hasMore = docs.length > queryLimit;
      const workspaceDocs = hasMore ? docs.slice(0, -1) : docs;

      const workspaces = workspaceDocs
        .map((doc) => doc.data() as FirebaseWorkspace)
        .filter((workspace) => this.hasWorkspaceAccess(workspace))
        .map((workspace) => this.convertFirebaseWorkspace(workspace));

      const lastDoc =
        workspaceDocs.length > 0
          ? workspaceDocs[workspaceDocs.length - 1]
          : undefined;

      return {
        workspaces,
        ...(lastDoc ? { lastDoc } : {}),
        hasMore,
      };
    } catch (error) {
      if (isOfflineFirebaseError(error)) {
        logger.warn(
          "Firestore offline; returning empty workspace query result",
        );
        return {
          workspaces: [],
          hasMore: false,
        };
      }
      logger.error("Error querying workspaces:", error);
      throw error;
    }
  }

  async getUserWorkspaces(userId?: string): Promise<Workspace[]> {
    const currentAuth = auth;
    const targetUserId = userId || currentAuth?.currentUser?.uid;
    if (!targetUserId) {
      throw new Error("User ID required");
    }

    const result = await this.queryWorkspaces({
      ownerId: targetUserId,
      orderBy: "lastModified",
      orderDirection: "desc",
    });

    return result.workspaces;
  }

  /** @deprecated Use userDataService.getShortlistedProjects() directly */
  async getShortlistedProjects(userId?: string): Promise<string[]> {
    return userDataService.getShortlistedProjects(userId);
  }

  /** @deprecated Use userDataService.addProjectToShortlist() directly */
  async addProjectToShortlist(
    projectCode: string,
    userId?: string,
  ): Promise<void> {
    return userDataService.addProjectToShortlist(projectCode, userId);
  }

  /** @deprecated Use userDataService.removeProjectFromShortlist() directly */
  async removeProjectFromShortlist(
    projectCode: string,
    userId?: string,
  ): Promise<void> {
    return userDataService.removeProjectFromShortlist(projectCode, userId);
  }

  async getPublicWorkspaces(
    options:
      | number
      | (Omit<WorkspaceQuery, "isPublic" | "tagsAny"> & {
          tags?: string[];
        }) = 20,
  ): Promise<Workspace[]> {
    const normalized =
      typeof options === "number" ? { limit: options } : options;

    const { tags, ...rest } = normalized as Omit<
      WorkspaceQuery,
      "isPublic" | "tagsAny"
    > & {
      tags?: string[];
    };

    const queryOptions: WorkspaceQuery = {
      isPublic: true,
      ...(typeof rest.limit === "number" ? { limit: rest.limit } : {}),
      ...(rest.orderBy ? { orderBy: rest.orderBy } : {}),
      ...(rest.orderDirection ? { orderDirection: rest.orderDirection } : {}),
      ...(rest.category ? { category: rest.category } : {}),
      ...(rest.stage ? { stage: rest.stage } : {}),
      ...(rest.ownerId ? { ownerId: rest.ownerId } : {}),
      ...(rest.classCode ? { classCode: rest.classCode } : {}),
      ...(rest.startAfter ? { startAfter: rest.startAfter } : {}),
      ...(Array.isArray(tags) && tags.length > 0 ? { tagsAny: tags } : {}),
    };

    const result = await this.queryWorkspaces(queryOptions);

    return result.workspaces;
  }

  async getPublicProjects(
    options: {
      limit?: number;
      orderBy?: WorkspaceQuery["orderBy"];
      direction?: WorkspaceQuery["orderDirection"];
      stage?: Workspace["stage"];
      tags?: string[];
      cursor?: DocumentSnapshot;
    } = {},
  ): Promise<{
    projects: Workspace[];
    hasMore?: boolean;
    cursor?: DocumentSnapshot;
  }> {
    const { direction, cursor, ...rest } = options;
    const page = await this.getPublicWorkspacesPage({
      ...rest,
      ...(direction ? { orderDirection: direction } : {}),
      ...(cursor ? { startAfter: cursor } : {}),
    });
    return {
      projects: page.workspaces,
      hasMore: page.hasMore,
      ...(page.cursor ? { cursor: page.cursor } : {}),
    };
  }

  async getPublicWorkspacesPage(
    options: {
      limit?: number;
      stage?: Workspace["stage"];
      orderBy?: WorkspaceQuery["orderBy"];
      orderDirection?: WorkspaceQuery["orderDirection"];
      startAfter?: DocumentSnapshot;
      tags?: string[];
      category?: ProjectCategory;
      location?: "buffalo" | "remote";
      buffaloAffiliated?: boolean;
    } = {},
  ): Promise<{
    workspaces: Workspace[];
    hasMore: boolean;
    cursor?: DocumentSnapshot;
  }> {
    const queryOptions: WorkspaceQuery = {
      isPublic: true,
      ...(typeof options.limit === "number" ? { limit: options.limit } : {}),
      ...(options.orderBy ? { orderBy: options.orderBy } : {}),
      ...(options.orderDirection
        ? { orderDirection: options.orderDirection }
        : {}),
      ...(options.stage ? { stage: options.stage } : {}),
      ...(options.category ? { category: options.category } : {}),
      ...(options.location ? { location: options.location } : {}),
      ...(options.buffaloAffiliated !== undefined
        ? { buffaloAffiliated: options.buffaloAffiliated }
        : {}),
      ...(options.startAfter ? { startAfter: options.startAfter } : {}),
      ...(Array.isArray(options.tags) && options.tags.length > 0
        ? { tagsAny: options.tags }
        : {}),
    };

    const { workspaces, hasMore, lastDoc } =
      await this.queryWorkspaces(queryOptions);

    return {
      workspaces,
      hasMore,
      ...(lastDoc ? { cursor: lastDoc } : {}),
    };
  }

  async getPublicWorkspaceStageCounts(
    stages: Array<Exclude<Workspace["stage"], undefined>>,
  ): Promise<Partial<Record<Exclude<Workspace["stage"], undefined>, number>>> {
    const firestore = db;
    const uniqueStages = Array.from(new Set(stages));

    if (!firestore || uniqueStages.length === 0) {
      return uniqueStages.reduce<
        Partial<Record<Exclude<Workspace["stage"], undefined>, number>>
      >((acc, stage) => {
        acc[stage] = 0;
        return acc;
      }, {});
    }

    const results = await Promise.all(
      uniqueStages.map(async (stage) => {
        try {
          const stageQuery = query(
            collection(firestore, "workspaces"),
            where("isPublic", "==", true),
            where("stage", "==", stage),
          );
          const snapshot = await getCountFromServer(stageQuery);
          return [stage, snapshot.data().count] as const;
        } catch (error) {
          logger.warn("Unable to fetch stage count", { stage, error });
          return [stage, 0] as const;
        }
      }),
    );

    return results.reduce<
      Partial<Record<Exclude<Workspace["stage"], undefined>, number>>
    >((acc, [stage, count]) => {
      acc[stage] = count;
      return acc;
    }, {});
  }

  async getPublicCreators(
    options: {
      limit?: number;
      buffaloConnection?: string;
    } = {},
  ): Promise<User[]> {
    const firestore = db;
    if (!firestore) {
      logger.warn("Firestore not initialized; returning empty creators list");
      return [];
    }

    try {
      // First, get all public workspaces to find unique owner IDs
      const publicWorkspaces = await this.getPublicWorkspaces({
        limit: 1000, // Get more to find unique owners
        orderBy: "publishedAt",
        orderDirection: "desc",
      });

      const ownerIds = Array.from(
        new Set(publicWorkspaces.map((w) => w.ownerId).filter(Boolean)),
      );

      if (ownerIds.length === 0) {
        return [];
      }

      const users: User[] = [];
      const batchSize = 30;

      for (let i = 0; i < ownerIds.length; i += batchSize) {
        const batch = ownerIds.slice(i, i + batchSize);
        const usersQuery = query(
          collection(firestore, "users"),
          where("__name__", "in", batch),
        );

        const snapshot = await getDocs(usersQuery);
        snapshot.forEach((doc) => {
          const userData = doc.data() as User;
          if (
            !options.buffaloConnection ||
            userData.buffaloConnection === options.buffaloConnection
          ) {
            users.push({ ...userData, uid: doc.id });
          }
        });
      }

      const limitedUsers = options.limit
        ? users.slice(0, options.limit)
        : users;

      return limitedUsers;
    } catch (error) {
      logger.error("Error fetching public creators", { error });
      return [];
    }
  }

  async uploadDocument(
    workspaceCode: string,
    file: File,
    options: {
      title?: string;
      category?: string;
      onProgress?: (progress: number) => void;
    } = {},
  ): Promise<ProjectDocument> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    if (!storageInstance) {
      throw new Error("Firebase Storage is not initialized");
    }

    try {
      const workspace = await this.getWorkspace(workspaceCode);
      if (!workspace) {
        throw new Error("Workspace not found");
      }

      const documentId = nanoid();
      const fileName = `${documentId}_${file.name}`;
      const storageRef = ref(
        storageInstance,
        `evidence/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
      );

      const uploadTask = uploadBytesResumable(storageRef, file);

      const snapshot = await new Promise<
        ReturnType<typeof uploadBytesResumable>["snapshot"]
      >((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (taskSnapshot) => {
            if (options.onProgress && taskSnapshot.totalBytes > 0) {
              const progress = Math.round(
                (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) * 100,
              );
              options.onProgress(progress);
            }
          },
          (error) => reject(error),
          () => resolve(uploadTask.snapshot),
        );
      });

      const downloadURL = await getDownloadURL(snapshot.ref);

      const docType = this.getFileType(file.name, file.type);
      const previewUrl = docType === "image" ? downloadURL : undefined;

      const document: ProjectDocument = {
        id: documentId,
        name: options.title || file.name,
        type: docType,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        ...(previewUrl ? { previewUrl } : {}),
        storagePath: downloadURL,
        storageFullPath: snapshot.ref.fullPath,
      };

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        documents: arrayUnion(document),
        lastModified: serverTimestamp(),
      });

      return document;
    } catch (error) {
      logger.error("Error uploading document:", error);

      // Report failure to notification service
      failureNotificationService.reportFailure(error, {
        operation: "Upload document",
        category: "upload",
        message: "Failed to upload document",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
      });

      throw error;
    }
  }

  async deleteDocument(
    workspaceCode: string,
    document: ProjectDocument,
  ): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      if (storageInstance && document.storageFullPath) {
        try {
          const storageRef = ref(storageInstance, document.storageFullPath);
          await deleteObject(storageRef);
        } catch (storageError) {
          logger.warn("Failed to remove document from storage", storageError);
        }
      }

      const workspaceRef = doc(firestore, "workspaces", workspaceCode);
      const workspaceSnapshot = await getDoc(workspaceRef);
      if (!workspaceSnapshot.exists()) {
        return;
      }

      const workspaceData = workspaceSnapshot.data() as FirebaseWorkspace;
      const documents = (workspaceData.documents ?? []).filter(
        (entry) => entry.id !== document.id,
      );

      await updateDoc(workspaceRef, {
        documents,
        lastModified: serverTimestamp(),
      });
    } catch (error) {
      logger.error("Error deleting document:", error);

      // Report failure to notification service
      failureNotificationService.reportFailure(error, {
        operation: "Delete document",
        category: "delete",
        message: "Failed to delete document",
        isTransient: false,
        recovery: "retry",
        metadata: {
          workspaceCode,
          documentId: document.id,
          documentName: document.name,
        },
      });

      throw error;
    }
  }

  async uploadCoverImage(
    workspaceCode: string,
    file: File,
    options: {
      onProgress?: (progress: number) => void;
    } = {},
  ): Promise<string> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    if (!storageInstance) {
      throw new Error("Firebase Storage is not initialized");
    }

    if (!file.type.startsWith("image/")) {
      throw new Error("File must be an image");
    }

    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error("Image must be smaller than 5MB");
    }

    try {
      const workspace = await Promise.race([
        this.getWorkspace(workspaceCode),
        new Promise<null>((_, reject) =>
          setTimeout(
            () => reject(new Error("Workspace verification timeout")),
            10000,
          ),
        ),
      ]);

      if (!workspace) {
        throw new Error("Workspace not found");
      }

      const imageId = nanoid();
      const fileName = `cover_${imageId}_${file.name}`;
      const storageRef = ref(
        storageInstance,
        `covers/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
      );

      const uploadTask = uploadBytesResumable(storageRef, file);

      if (options.onProgress) {
        options.onProgress(0);
      }

      const snapshot = await Promise.race([
        new Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]>(
          (resolve, reject) => {
            uploadTask.on(
              "state_changed",
              (taskSnapshot) => {
                if (options.onProgress && taskSnapshot.totalBytes > 0) {
                  const progress = Math.round(
                    (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) *
                      100,
                  );
                  options.onProgress(progress);
                }
              },
              (error) => reject(error),
              () => resolve(uploadTask.snapshot),
            );
          },
        ),
        new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error("Upload timeout - please check your connection"),
              ),
            60000,
          ),
        ),
      ]);

      const downloadURL = await getDownloadURL(snapshot.ref);

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.coverImage": downloadURL,
        lastModified: serverTimestamp(),
      });

      return downloadURL;
    } catch (error) {
      logger.error("Error uploading cover image:", error);

      failureNotificationService.reportFailure(error, {
        operation: "Upload cover image",
        category: "upload",
        message: "Failed to upload cover image",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
      });

      throw error;
    }
  }

  async deleteCoverImage(workspaceCode: string): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const workspace = await this.getWorkspace(workspaceCode);
      if (!workspace?.assets?.coverImage) {
        return; // No cover image to delete
      }

      if (storageInstance) {
        try {
          const url = new URL(workspace.assets.coverImage);
          const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
          if (pathMatch) {
            const storagePath = decodeURIComponent(pathMatch[1] ?? "");
            const storageRef = ref(storageInstance, storagePath);
            await deleteObject(storageRef);
          }
        } catch (storageError) {
          logger.warn(
            "Failed to remove cover image from storage",
            storageError,
          );
        }
      }

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.coverImage": null,
        lastModified: serverTimestamp(),
      });
    } catch (error) {
      logger.error("Error deleting cover image:", error);

      failureNotificationService.reportFailure(error, {
        operation: "Delete cover image",
        category: "delete",
        message: "Failed to delete cover image",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode },
      });

      throw error;
    }
  }

  async uploadProjectImage(
    workspaceCode: string,
    file: File,
    options: {
      onProgress?: (progress: number) => void;
    } = {},
  ): Promise<string> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    if (!storageInstance) {
      throw new Error("Firebase Storage is not initialized");
    }

    if (!file.type.startsWith("image/")) {
      throw new Error("File must be an image");
    }

    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error("Image must be smaller than 5MB");
    }

    try {
      const workspace = await Promise.race([
        this.getWorkspace(workspaceCode),
        new Promise<null>((_, reject) =>
          setTimeout(
            () => reject(new Error("Workspace verification timeout")),
            10000,
          ),
        ),
      ]);

      if (!workspace) {
        throw new Error("Workspace not found");
      }

      const currentImages = workspace.assets?.screenshots || [];
      if (currentImages.length >= 10) {
        throw new Error("Maximum 10 images allowed");
      }

      const imageId = nanoid();
      const fileName = `image_${imageId}_${file.name}`;
      const storageRef = ref(
        storageInstance,
        `project-images/${authInstance.currentUser.uid}/${workspaceCode}/${fileName}`,
      );

      const uploadTask = uploadBytesResumable(storageRef, file);

      if (options.onProgress) {
        options.onProgress(0);
      }

      const snapshot = await Promise.race([
        new Promise<ReturnType<typeof uploadBytesResumable>["snapshot"]>(
          (resolve, reject) => {
            uploadTask.on(
              "state_changed",
              (taskSnapshot) => {
                if (options.onProgress && taskSnapshot.totalBytes > 0) {
                  const progress = Math.round(
                    (taskSnapshot.bytesTransferred / taskSnapshot.totalBytes) *
                      100,
                  );
                  options.onProgress(progress);
                }
              },
              (error) => reject(error),
              () => resolve(uploadTask.snapshot),
            );
          },
        ),
        new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error("Upload timeout - please check your connection"),
              ),
            60000,
          ),
        ),
      ]);

      const downloadURL = await getDownloadURL(snapshot.ref);

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.screenshots": [...currentImages, downloadURL],
        lastModified: serverTimestamp(),
      });

      return downloadURL;
    } catch (error) {
      logger.error("Error uploading project image:", error);

      failureNotificationService.reportFailure(error, {
        operation: "Upload project image",
        category: "upload",
        message: "Failed to upload project image",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode, fileName: file.name, fileSize: file.size },
      });

      throw error;
    }
  }

  async deleteProjectImage(
    workspaceCode: string,
    imageUrl: string,
  ): Promise<void> {
    const authInstance = auth;
    const firestore = db;
    const storageInstance = storage;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const workspace = await this.getWorkspace(workspaceCode);
      if (!workspace?.assets?.screenshots) {
        return; // No images to delete
      }

      if (storageInstance) {
        try {
          const url = new URL(imageUrl);
          const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
          if (pathMatch) {
            const storagePath = decodeURIComponent(pathMatch[1] ?? "");
            const storageRef = ref(storageInstance, storagePath);
            await deleteObject(storageRef);
          }
        } catch (storageError) {
          logger.warn(
            "Failed to remove project image from storage",
            storageError,
          );
        }
      }

      const updatedImages = workspace.assets.screenshots.filter(
        (url) => url !== imageUrl,
      );
      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        "assets.screenshots": updatedImages,
        lastModified: serverTimestamp(),
      });
    } catch (error) {
      logger.error("Error deleting project image:", error);

      failureNotificationService.reportFailure(error, {
        operation: "Delete project image",
        category: "delete",
        message: "Failed to delete project image",
        isTransient: false,
        recovery: "retry",
        metadata: { workspaceCode, imageUrl },
      });

      throw error;
    }
  }

  async addJournalEntry(
    workspaceCode: string,
    entry: Omit<JournalEntry, "id" | "timestamp">,
  ): Promise<JournalEntry> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const journalEntry: JournalEntry = {
        id: nanoid(),
        timestamp: new Date().toISOString(),
        ...entry,
      };

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        journal: arrayUnion(journalEntry),
        lastModified: serverTimestamp(),
      });

      return journalEntry;
    } catch (error) {
      logger.error("Error adding journal entry:", error);
      throw error;
    }
  }

  async addContextNote(
    workspaceCode: string,
    note: Omit<ContextNote, "id" | "createdAt">,
  ): Promise<ContextNote> {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      throw new Error("User must be authenticated");
    }

    if (!firestore) {
      throw new Error("Firebase Firestore is not initialized");
    }

    try {
      const contextNote: ContextNote = {
        id: nanoid(),
        createdAt: new Date().toISOString(),
        ...note,
      };

      await updateDoc(doc(firestore, "workspaces", workspaceCode), {
        contextNotes: arrayUnion(contextNote),
        lastModified: serverTimestamp(),
      });

      return contextNote;
    } catch (error) {
      logger.error("Error adding context note:", error);
      throw error;
    }
  }

  subscribeToWorkspace(
    code: string,
    callback: (workspace: Workspace | null) => void,
  ): () => void {
    const firestore = db;
    if (!firestore) {
      logger.warn("Firestore not initialized; workspace subscription disabled");
      callback(null);
      return () => {
        return;
      };
    }

    const unsubscribe = onSnapshot(
      doc(firestore, "workspaces", code),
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
        logger.error("Error in workspace subscription:", error);
        callback(null);
      },
    );

    return unsubscribe;
  }

  /** @deprecated Use workspaceMetricsService.incrementViewCount() directly */
  async incrementViewCount(code: string): Promise<void> {
    return workspaceMetricsService.incrementViewCount(code);
  }

  /** @deprecated Use workspaceMetricsService.incrementAppreciation() directly */
  async incrementAppreciation(code: string): Promise<number> {
    return workspaceMetricsService.incrementAppreciation(code);
  }

  /** @deprecated Use workspaceMetricsService.adjustCommentCount() directly */
  async adjustCommentCount(code: string, delta: number): Promise<void> {
    return workspaceMetricsService.adjustCommentCount(code, delta);
  }

  /** @deprecated Use userDataService.deleteUserData() directly */
  async deleteUserData(userId: string): Promise<void> {
    return userDataService.deleteUserData(userId);
  }

  private hasWorkspaceAccess(workspace: FirebaseWorkspace): boolean {
    const authInstance = auth;
    const currentUserId = authInstance?.currentUser?.uid;

    if (!currentUserId) {
      return workspace.isPublic || false;
    }

    return Boolean(
      workspace.ownerId === currentUserId ||
        workspace.isPublic ||
        (workspace.collaborators &&
          workspace.collaborators.includes(currentUserId)),
    );
  }

  private cleanDataForFirebase<T>(obj: T): T {
    if (obj === undefined || obj === null) {
      return obj;
    }

    if (typeof obj !== "object") {
      return obj;
    }

    if (obj instanceof Date || obj instanceof Timestamp) {
      return obj;
    }

    if (Array.isArray(obj)) {
      const cleanedArray = obj
        .map((item) => this.cleanDataForFirebase(item) as unknown)
        .filter(
          (item): item is Exclude<typeof item, undefined> => item !== undefined,
        );
      // The generic preserves the original array shape; casting is safe here after runtime filtering

      return cleanedArray as unknown as T;
    }

    const cleanedObject = Object.entries(obj as Record<string, unknown>).reduce<
      Record<string, unknown>
    >((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = this.cleanDataForFirebase(value);
      }
      return acc;
    }, {});

    return cleanedObject as unknown as T;
  }

  private convertFirebaseWorkspace(
    firebaseWorkspace: FirebaseWorkspace,
  ): Workspace {
    const cloned: Workspace = {
      ...firebaseWorkspace,
      createdAt: firebaseWorkspace.createdAt.toDate().toISOString(),
      lastModified: firebaseWorkspace.lastModified.toDate().toISOString(),
    } as unknown as Workspace;

    const publishedAtValue = (
      firebaseWorkspace as unknown as {
        publishedAt?: Timestamp | number | string | null;
      }
    ).publishedAt;
    if (publishedAtValue instanceof Timestamp) {
      cloned.publishedAt = publishedAtValue.toMillis();
    } else if (typeof publishedAtValue === "number") {
      cloned.publishedAt = publishedAtValue;
    } else if (typeof publishedAtValue === "string") {
      cloned.publishedAt = new Date(publishedAtValue).getTime();
    } else {
      delete (cloned as Partial<Workspace>).publishedAt;
    }

    return cloned;
  }

  private getFileType(
    filename: string,
    mimeType?: string,
  ): ProjectDocumentKind {
    const normalizedMime = mimeType?.toLowerCase();
    if (normalizedMime) {
      if (normalizedMime.startsWith("image/")) {
        return "image";
      }
      if (normalizedMime.startsWith("video/")) {
        return "video";
      }
      if (normalizedMime === "application/pdf") {
        return "pdf";
      }
    }

    const extension = filename.split(".").pop()?.toLowerCase();
    switch (extension) {
      case "pdf":
        return "pdf";
      case "jpg":
      case "jpeg":
      case "png":
      case "gif":
      case "webp":
        return "image";
      case "mp4":
      case "webm":
        return "video";
      case "md":
        return "md";
      case "doc":
      case "docx":
        return "doc";
      case "txt":
        return "txt";
      default:
        return "txt";
    }
  }
}

export const firebaseDatabase = FirebaseDatabaseService.getInstance();
