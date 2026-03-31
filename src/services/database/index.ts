/**
 * Database service barrel — re-exports all domain modules.
 *
 * The `firebaseDatabase` object preserves the original singleton interface
 * so that existing consumers (e.g. `firebaseDatabase.getWorkspace(...)`)
 * continue to work without changes.
 */

// ── Re-export service delegations that the original file forwarded ──
export { mediaUploadService } from "../mediaUploadService";
export { userDataService } from "../userDataService";
export { workspaceMetricsService } from "../workspaceMetricsService";

// ── Re-export types ──
export type {
  FirebaseWorkspace,
  WorkspaceQuery,
  CreateProjectInput,
} from "./workspaces";

// ── Re-export all domain functions ──
export {
  generateWorkspaceCode,
  isWorkspaceCodeUnique,
  generateUniqueWorkspaceCode,
  createProject,
  createWorkspace,
  getWorkspace,
  getPublicWorkspaceBySlug,
  saveWorkspace,
  updateWorkspace,
  deleteWorkspace,
  publishWorkspace,
  unpublishWorkspace,
  queryWorkspaces,
  getUserWorkspaces,
  getPublicWorkspaces,
  getPublicProjects,
  getPublicWorkspacesPage,
  getPublicWorkspaceStageCounts,
  subscribeToWorkspace,
} from "./workspaces";

export {
  uploadDocument,
  deleteDocument,
  uploadCoverImage,
  deleteCoverImage,
  uploadProjectImage,
  deleteProjectImage,
} from "./documents";

export { addJournalEntry, addContextNote } from "./journal";

export {
  getPublicCreators,
  getShortlistedProjects,
  addProjectToShortlist,
  removeProjectFromShortlist,
  deleteUserData,
} from "./builders";

export {
  incrementViewCount,
  incrementAppreciation,
  adjustCommentCount,
} from "./analytics";

// ── Singleton object for backwards compatibility ──
// Existing code uses `firebaseDatabase.methodName(...)` — this object
// maps every method so those call sites keep working.

import * as analytics from "./analytics";
import * as builders from "./builders";
import * as documents from "./documents";
import * as journal from "./journal";
import * as workspaces from "./workspaces";

export const firebaseDatabase = {
  // Workspace CRUD + queries
  generateWorkspaceCode: workspaces.generateWorkspaceCode,
  isWorkspaceCodeUnique: workspaces.isWorkspaceCodeUnique,
  generateUniqueWorkspaceCode: workspaces.generateUniqueWorkspaceCode,
  createProject: workspaces.createProject,
  createWorkspace: workspaces.createWorkspace,
  getWorkspace: workspaces.getWorkspace,
  getPublicWorkspaceBySlug: workspaces.getPublicWorkspaceBySlug,
  saveWorkspace: workspaces.saveWorkspace,
  updateWorkspace: workspaces.updateWorkspace,
  deleteWorkspace: workspaces.deleteWorkspace,
  publishWorkspace: workspaces.publishWorkspace,
  unpublishWorkspace: workspaces.unpublishWorkspace,
  queryWorkspaces: workspaces.queryWorkspaces,
  getUserWorkspaces: workspaces.getUserWorkspaces,
  getPublicWorkspaces: workspaces.getPublicWorkspaces,
  getPublicProjects: workspaces.getPublicProjects,
  getPublicWorkspacesPage: workspaces.getPublicWorkspacesPage,
  getPublicWorkspaceStageCounts: workspaces.getPublicWorkspaceStageCounts,
  subscribeToWorkspace: workspaces.subscribeToWorkspace,

  // Documents & images
  uploadDocument: documents.uploadDocument,
  deleteDocument: documents.deleteDocument,
  uploadCoverImage: documents.uploadCoverImage,
  deleteCoverImage: documents.deleteCoverImage,
  uploadProjectImage: documents.uploadProjectImage,
  deleteProjectImage: documents.deleteProjectImage,

  // Journal & notes
  addJournalEntry: journal.addJournalEntry,
  addContextNote: journal.addContextNote,

  // Builders / user data
  getPublicCreators: builders.getPublicCreators,
  getShortlistedProjects: builders.getShortlistedProjects,
  addProjectToShortlist: builders.addProjectToShortlist,
  removeProjectFromShortlist: builders.removeProjectFromShortlist,
  deleteUserData: builders.deleteUserData,

  // Analytics (deprecated)
  incrementViewCount: analytics.incrementViewCount,
  incrementAppreciation: analytics.incrementAppreciation,
  adjustCommentCount: analytics.adjustCommentCount,
} as const;
