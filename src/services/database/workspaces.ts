/**
 * Workspace CRUD operations — create, read, update, delete, query, publish.
 */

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
  Timestamp,
  type FieldValue,
  getCountFromServer,
  runTransaction,
} from "firebase/firestore";
import type { DocumentSnapshot } from "firebase/firestore";
import { ref, deleteObject } from "firebase/storage";

import type { Workspace, ProjectCategory } from "../../types";
import { createSlug, withRandomSuffix } from "../../utils/slugGenerator";

import { failureNotificationService } from "../failureNotificationService";
import { storage } from "../firebase";

import {
  type FirebaseWorkspace,
  hasWorkspaceAccess,
  cleanDataForFirebase,
  convertFirebaseWorkspace,
  isOfflineFirebaseError,
  logger,
  db,
  auth,
} from "./_helpers";

// ── Re-export types so consumers can import from the barrel ──

export type { FirebaseWorkspace };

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

// ── Workspace code generation ──

export function generateWorkspaceCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "BUF-";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function isWorkspaceCodeUnique(code: string): Promise<boolean> {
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

export async function generateUniqueWorkspaceCode(): Promise<string> {
  let code = generateWorkspaceCode();
  let attempts = 0;

  while (!(await isWorkspaceCodeUnique(code)) && attempts < 10) {
    code = generateWorkspaceCode();
    attempts++;
  }

  if (attempts >= 10) {
    throw new Error("Unable to generate unique workspace code");
  }

  return code;
}

// ── CRUD ──

export async function createProject(
  projectData: CreateProjectInput,
): Promise<Workspace> {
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
      ...(projectData.publicLink ? { publicLink: projectData.publicLink } : {}),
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
      const userDocRef = doc(firestore, "users", authInstance.currentUser.uid);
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

    return convertFirebaseWorkspace({
      ...firebaseWorkspace,
      createdAt: Timestamp.now(),
      lastModified: Timestamp.now(),
    } as FirebaseWorkspace);
  } catch (error) {
    logger.error("Error creating project:", error);
    throw error;
  }
}

export async function createWorkspace(workspaceData: {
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
  return createProject({
    projectName: workspaceData.projectName,
    ...(workspaceData.description
      ? { description: workspaceData.description }
      : {}),
    ...(workspaceData.category ? { category: workspaceData.category } : {}),
    ...(workspaceData.classCode ? { classCode: workspaceData.classCode } : {}),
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

export async function getWorkspace(code: string): Promise<Workspace | null> {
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

    if (!hasWorkspaceAccess(data)) {
      return null;
    }

    return convertFirebaseWorkspace(data);
  } catch (error) {
    if (isOfflineFirebaseError(error)) {
      logger.warn("Firestore offline; returning null for workspace lookup");
      return null;
    }
    logger.error("Error getting workspace:", error);
    return null;
  }
}

export async function getPublicWorkspaceBySlug(
  slug: string,
): Promise<Workspace | null> {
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
    return convertFirebaseWorkspace(data);
  } catch (error) {
    if (isOfflineFirebaseError(error)) {
      logger.warn("Firestore offline; returning null for slug lookup");
      return null;
    }
    logger.error("Error fetching public workspace by slug:", error);
    return null;
  }
}

export async function saveWorkspace(workspace: Workspace): Promise<void> {
  try {
    const authInstance = auth;
    const firestore = db;

    if (!authInstance || !authInstance.currentUser) {
      return;
    }

    if (!firestore) {
      return;
    }

    const cleanWorkspace = cleanDataForFirebase(workspace);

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

export async function updateWorkspace(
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

    const updatedWorkspace = await getWorkspace(code);
    if (!updatedWorkspace) {
      throw new Error("Workspace not found after update");
    }
    return updatedWorkspace;
  } catch (error) {
    logger.error("Error updating workspace:", error);
    throw error;
  }
}

export async function deleteWorkspace(code: string): Promise<void> {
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
      const deletePromises = workspace.documents.map(async (docEntry) => {
        if (docEntry.type !== "iframe_embed") {
          try {
            const storageRef = ref(
              storageInstance,
              `documents/${code}/${docEntry.id}`,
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

// ── Publish / Unpublish ──

export async function publishWorkspace(code: string): Promise<Workspace> {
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

    const updatedWorkspace = await getWorkspace(code);
    if (!updatedWorkspace) {
      throw new Error("Workspace not found after publish");
    }

    return updatedWorkspace;
  } catch (error) {
    logger.error("Error publishing workspace:", error);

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

export async function unpublishWorkspace(code: string): Promise<Workspace> {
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

    const updatedWorkspace = await getWorkspace(code);
    if (!updatedWorkspace) {
      throw new Error("Workspace not found after unpublish");
    }

    return updatedWorkspace;
  } catch (error) {
    logger.error("Error unpublishing workspace:", error);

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

// ── Queries ──

export async function queryWorkspaces(
  queryOptions: WorkspaceQuery = {},
): Promise<{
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
    q = query(q, limit(queryLimit + 1));

    const querySnapshot = await getDocs(q);
    const docs = querySnapshot.docs;

    const hasMore = docs.length > queryLimit;
    const workspaceDocs = hasMore ? docs.slice(0, -1) : docs;

    const workspaces = workspaceDocs
      .map((d) => d.data() as FirebaseWorkspace)
      .filter((workspace) => hasWorkspaceAccess(workspace))
      .map((workspace) => convertFirebaseWorkspace(workspace));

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
      logger.warn("Firestore offline; returning empty workspace query result");
      return {
        workspaces: [],
        hasMore: false,
      };
    }
    logger.error("Error querying workspaces:", error);
    throw error;
  }
}

export async function getUserWorkspaces(userId?: string): Promise<Workspace[]> {
  const currentAuth = auth;
  const targetUserId = userId || currentAuth?.currentUser?.uid;
  if (!targetUserId) {
    throw new Error("User ID required");
  }

  const result = await queryWorkspaces({
    ownerId: targetUserId,
    orderBy: "lastModified",
    orderDirection: "desc",
  });

  return result.workspaces;
}

export async function getPublicWorkspaces(
  options:
    | number
    | (Omit<WorkspaceQuery, "isPublic" | "tagsAny"> & {
        tags?: string[];
      }) = 20,
): Promise<Workspace[]> {
  const normalized = typeof options === "number" ? { limit: options } : options;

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

  const result = await queryWorkspaces(queryOptions);

  return result.workspaces;
}

export async function getPublicProjects(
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
  const page = await getPublicWorkspacesPage({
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

export async function getPublicWorkspacesPage(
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

  const { workspaces, hasMore, lastDoc } = await queryWorkspaces(queryOptions);

  return {
    workspaces,
    hasMore,
    ...(lastDoc ? { cursor: lastDoc } : {}),
  };
}

export async function getPublicWorkspaceStageCounts(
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

// ── Subscription ──

export function subscribeToWorkspace(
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
        if (hasWorkspaceAccess(data)) {
          callback(convertFirebaseWorkspace(data));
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
