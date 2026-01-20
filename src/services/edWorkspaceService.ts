/**
 * EdWorkspace Service
 *
 * Core service for educator workspaces (Jan 2026 Pivot).
 *
 * Key features:
 * - Educators create workspaces and get shareable codes
 * - Students join workspaces via code
 * - Educators see all student projects in their workspace
 * - Students optionally see peer projects (controlled by educator)
 *
 * Design decisions:
 * - Anyone can create a workspace
 * - Only .edu verified users can share workspace codes
 * - No grading/assignments - just observation and feedback
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  writeBatch,
} from "firebase/firestore";

import { educatorVerificationService } from "./educatorVerificationService";
import { db, requireFirestore } from "./firebase";

import type {
  EdWorkspace,
  WorkspaceParticipant,
  WorkspaceVisibility,
  User,
  Workspace,
} from "@/types";
import { logger } from "@/utils/logger";

const WORKSPACE_CODE_PREFIX = "BUF-WS";
const WORKSPACE_CODE_LENGTH = 4;

interface CreateWorkspaceInput {
  name: string;
  description?: string;
  semester?: string;
  studentVisibility?: WorkspaceVisibility;
}

interface JoinWorkspaceResult {
  success: boolean;
  error?: string;
  workspace?: EdWorkspace;
}

interface WorkspaceWithProjects extends EdWorkspace {
  projects: Workspace[];
}

class EdWorkspaceService {
  private static instance: EdWorkspaceService;

  private constructor() {
    return;
  }

  static getInstance(): EdWorkspaceService {
    if (!EdWorkspaceService.instance) {
      EdWorkspaceService.instance = new EdWorkspaceService();
    }
    return EdWorkspaceService.instance;
  }

  /**
   * Generate a unique workspace code (BUF-WS-XXXX)
   */
  private generateWorkspaceCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let suffix = "";
    for (let i = 0; i < WORKSPACE_CODE_LENGTH; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `${WORKSPACE_CODE_PREFIX}-${suffix}`;
  }

  /**
   * Create a new educator workspace
   */
  async createWorkspace(
    educatorId: string,
    input: CreateWorkspaceInput,
  ): Promise<EdWorkspace> {
    const firestore = requireFirestore();

    // Generate unique code
    let code = this.generateWorkspaceCode();
    let attempts = 0;
    const maxAttempts = 10;

    // Ensure code is unique
    while (attempts < maxAttempts) {
      const existing = await getDoc(doc(firestore, "edWorkspaces", code));
      if (!existing.exists()) {
        break;
      }
      code = this.generateWorkspaceCode();
      attempts++;
    }

    if (attempts >= maxAttempts) {
      throw new Error("Failed to generate unique workspace code");
    }

    // Check if educator can share codes
    const canShare =
      await educatorVerificationService.canShareWorkspaceCode(educatorId);

    // Get educator's institution
    const verification =
      await educatorVerificationService.getVerificationStatus(educatorId);

    const now = new Date().toISOString();

    const workspace: EdWorkspace = {
      id: code,
      code,
      name: input.name,
      description: input.description,
      educatorId,
      institution: verification?.institution,
      semester: input.semester,
      studentVisibility: input.studentVisibility ?? "private",
      participants: [],
      participantIds: [],
      canShareCode: canShare,
      createdAt: now,
      updatedAt: now,
    };

    // Save to Firestore
    await setDoc(doc(firestore, "edWorkspaces", code), {
      ...workspace,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update educator's user record
    await updateDoc(doc(firestore, "users", educatorId), {
      ownedWorkspaces: arrayUnion(code),
      updatedAt: serverTimestamp(),
    });

    logger.info("Created EdWorkspace", { code, educatorId });

    return workspace;
  }

  /**
   * Get a workspace by code
   */
  async getWorkspace(code: string): Promise<EdWorkspace | null> {
    if (!db) {
      return null;
    }

    try {
      const workspaceDoc = await getDoc(doc(db, "edWorkspaces", code));
      if (!workspaceDoc.exists()) {
        return null;
      }

      return workspaceDoc.data() as EdWorkspace;
    } catch (error) {
      logger.error("Failed to get workspace", error);
      return null;
    }
  }

  /**
   * Get workspace with all associated student projects
   */
  async getWorkspaceWithProjects(
    code: string,
  ): Promise<WorkspaceWithProjects | null> {
    const workspace = await this.getWorkspace(code);
    if (!workspace) {
      return null;
    }

    if (!db) {
      return { ...workspace, projects: [] };
    }

    try {
      // Get all projects associated with this workspace
      const projectsQuery = query(
        collection(db, "workspaces"),
        where("edWorkspaceCode", "==", code),
      );

      const projectsSnapshot = await getDocs(projectsQuery);
      const projects = projectsSnapshot.docs.map((d) => d.data() as Workspace);

      return { ...workspace, projects };
    } catch (error) {
      logger.error("Failed to get workspace projects", error);
      return { ...workspace, projects: [] };
    }
  }

  /**
   * List all workspaces owned by an educator
   */
  async listEducatorWorkspaces(educatorId: string): Promise<EdWorkspace[]> {
    if (!db) {
      return [];
    }

    try {
      const workspacesQuery = query(
        collection(db, "edWorkspaces"),
        where("educatorId", "==", educatorId),
      );

      const snapshot = await getDocs(workspacesQuery);
      return snapshot.docs.map((d) => d.data() as EdWorkspace);
    } catch (error) {
      logger.error("Failed to list educator workspaces", error);
      return [];
    }
  }

  /**
   * List all workspaces a user has joined as a student
   */
  async listEnrolledWorkspaces(userId: string): Promise<EdWorkspace[]> {
    if (!db) {
      return [];
    }

    try {
      const workspacesQuery = query(
        collection(db, "edWorkspaces"),
        where("participantIds", "array-contains", userId),
      );

      const snapshot = await getDocs(workspacesQuery);
      return snapshot.docs.map((d) => d.data() as EdWorkspace);
    } catch (error) {
      logger.error("Failed to list enrolled workspaces", error);
      return [];
    }
  }

  /**
   * Join a workspace with a code
   */
  async joinWorkspace(
    userId: string,
    user: Pick<User, "email" | "displayName">,
    workspaceCode: string,
    projectCode?: string,
  ): Promise<JoinWorkspaceResult> {
    const firestore = requireFirestore();

    // Normalize code
    const normalizedCode = workspaceCode.toUpperCase().trim();

    // Get the workspace
    const workspace = await this.getWorkspace(normalizedCode);
    if (!workspace) {
      return {
        success: false,
        error: "Workspace not found. Please check the code.",
      };
    }

    // Check if already a participant
    if (workspace.participantIds.includes(userId)) {
      return {
        success: false,
        error: "You are already a member of this workspace.",
      };
    }

    // Check if workspace can accept members
    if (!workspace.canShareCode) {
      return {
        success: false,
        error:
          "This workspace is not accepting new members. Contact the educator.",
      };
    }

    const now = new Date().toISOString();
    const participant: WorkspaceParticipant = {
      uid: userId,
      email: user.email ?? undefined,
      displayName: user.displayName ?? undefined,
      projectCode,
      joinedAt: now,
      status: "active",
    };

    // Update workspace
    await updateDoc(doc(firestore, "edWorkspaces", normalizedCode), {
      participants: arrayUnion(participant),
      participantIds: arrayUnion(userId),
      updatedAt: serverTimestamp(),
    });

    // Update user record
    await updateDoc(doc(firestore, "users", userId), {
      enrolledWorkspaces: arrayUnion(normalizedCode),
      updatedAt: serverTimestamp(),
    });

    // If project code provided, link the project to the workspace
    if (projectCode) {
      await this.linkProjectToWorkspace(projectCode, normalizedCode);
    }

    logger.info("User joined workspace", {
      userId,
      workspaceCode: normalizedCode,
    });

    // Return updated workspace
    const updatedWorkspace = await this.getWorkspace(normalizedCode);
    return { success: true, workspace: updatedWorkspace ?? undefined };
  }

  /**
   * Leave a workspace
   */
  async leaveWorkspace(
    userId: string,
    workspaceCode: string,
  ): Promise<boolean> {
    const firestore = requireFirestore();

    const workspace = await this.getWorkspace(workspaceCode);
    if (!workspace) {
      return false;
    }

    // Find the participant record
    const participant = workspace.participants.find((p) => p.uid === userId);
    if (!participant) {
      return false;
    }

    // Remove from workspace
    await updateDoc(doc(firestore, "edWorkspaces", workspaceCode), {
      participants: arrayRemove(participant),
      participantIds: arrayRemove(userId),
      updatedAt: serverTimestamp(),
    });

    // Remove from user record
    await updateDoc(doc(firestore, "users", userId), {
      enrolledWorkspaces: arrayRemove(workspaceCode),
      updatedAt: serverTimestamp(),
    });

    // Unlink project if there was one
    if (participant.projectCode) {
      await this.unlinkProjectFromWorkspace(participant.projectCode);
    }

    logger.info("User left workspace", { userId, workspaceCode });

    return true;
  }

  /**
   * Link a project to a workspace
   */
  async linkProjectToWorkspace(
    projectCode: string,
    workspaceCode: string,
  ): Promise<void> {
    const firestore = requireFirestore();

    await updateDoc(doc(firestore, "workspaces", projectCode), {
      edWorkspaceCode: workspaceCode,
      updatedAt: serverTimestamp(),
    });

    logger.debug("Linked project to workspace", { projectCode, workspaceCode });
  }

  /**
   * Unlink a project from its workspace
   */
  async unlinkProjectFromWorkspace(projectCode: string): Promise<void> {
    const firestore = requireFirestore();

    await updateDoc(doc(firestore, "workspaces", projectCode), {
      edWorkspaceCode: null,
      updatedAt: serverTimestamp(),
    });

    logger.debug("Unlinked project from workspace", { projectCode });
  }

  /**
   * Update workspace settings
   */
  async updateWorkspace(
    code: string,
    educatorId: string,
    updates: Partial<
      Pick<
        EdWorkspace,
        "name" | "description" | "semester" | "studentVisibility"
      >
    >,
  ): Promise<EdWorkspace | null> {
    const firestore = requireFirestore();

    const workspace = await this.getWorkspace(code);
    if (!workspace) {
      return null;
    }

    // Verify ownership
    if (workspace.educatorId !== educatorId) {
      throw new Error("Only the workspace owner can update settings");
    }

    await updateDoc(doc(firestore, "edWorkspaces", code), {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    return this.getWorkspace(code);
  }

  /**
   * Delete a workspace
   */
  async deleteWorkspace(code: string, educatorId: string): Promise<boolean> {
    const firestore = requireFirestore();

    const workspace = await this.getWorkspace(code);
    if (!workspace) {
      return false;
    }

    // Verify ownership
    if (workspace.educatorId !== educatorId) {
      throw new Error("Only the workspace owner can delete it");
    }

    const batch = writeBatch(firestore);

    // Unlink all projects
    for (const participant of workspace.participants) {
      if (participant.projectCode) {
        batch.update(doc(firestore, "workspaces", participant.projectCode), {
          edWorkspaceCode: null,
          updatedAt: serverTimestamp(),
        });
      }

      // Remove from participant's enrolledWorkspaces
      batch.update(doc(firestore, "users", participant.uid), {
        enrolledWorkspaces: arrayRemove(code),
        updatedAt: serverTimestamp(),
      });
    }

    // Remove from educator's ownedWorkspaces
    batch.update(doc(firestore, "users", educatorId), {
      ownedWorkspaces: arrayRemove(code),
      updatedAt: serverTimestamp(),
    });

    // Delete the workspace
    batch.delete(doc(firestore, "edWorkspaces", code));

    await batch.commit();

    logger.info("Deleted workspace", { code, educatorId });

    return true;
  }

  /**
   * Remove a participant from a workspace (educator action)
   */
  async removeParticipant(
    workspaceCode: string,
    educatorId: string,
    participantId: string,
  ): Promise<boolean> {
    const firestore = requireFirestore();

    const workspace = await this.getWorkspace(workspaceCode);
    if (!workspace) {
      return false;
    }

    // Verify ownership
    if (workspace.educatorId !== educatorId) {
      throw new Error("Only the workspace owner can remove participants");
    }

    const participant = workspace.participants.find(
      (p) => p.uid === participantId,
    );
    if (!participant) {
      return false;
    }

    // Update participant status to removed
    const updatedParticipant: WorkspaceParticipant = {
      ...participant,
      status: "removed",
    };

    // Remove from workspace
    await updateDoc(doc(firestore, "edWorkspaces", workspaceCode), {
      participants: arrayRemove(participant),
      participantIds: arrayRemove(participantId),
      updatedAt: serverTimestamp(),
    });

    // Add back with removed status (for record keeping)
    await updateDoc(doc(firestore, "edWorkspaces", workspaceCode), {
      participants: arrayUnion(updatedParticipant),
    });

    // Remove from user's enrolledWorkspaces
    await updateDoc(doc(firestore, "users", participantId), {
      enrolledWorkspaces: arrayRemove(workspaceCode),
      updatedAt: serverTimestamp(),
    });

    // Unlink project
    if (participant.projectCode) {
      await this.unlinkProjectFromWorkspace(participant.projectCode);
    }

    logger.info("Removed participant from workspace", {
      workspaceCode,
      participantId,
    });

    return true;
  }

  /**
   * Update participant's linked project
   */
  async updateParticipantProject(
    workspaceCode: string,
    userId: string,
    newProjectCode: string,
  ): Promise<void> {
    const firestore = requireFirestore();

    const workspace = await this.getWorkspace(workspaceCode);
    if (!workspace) {
      throw new Error("Workspace not found");
    }

    const participant = workspace.participants.find((p) => p.uid === userId);
    if (!participant) {
      throw new Error("User is not a participant");
    }

    // Unlink old project if exists
    if (participant.projectCode) {
      await this.unlinkProjectFromWorkspace(participant.projectCode);
    }

    // Update participant record
    const updatedParticipant: WorkspaceParticipant = {
      ...participant,
      projectCode: newProjectCode,
      lastActivity: new Date().toISOString(),
    };

    await updateDoc(doc(firestore, "edWorkspaces", workspaceCode), {
      participants: arrayRemove(participant),
    });

    await updateDoc(doc(firestore, "edWorkspaces", workspaceCode), {
      participants: arrayUnion(updatedParticipant),
      updatedAt: serverTimestamp(),
    });

    // Link new project
    await this.linkProjectToWorkspace(newProjectCode, workspaceCode);
  }

  /**
   * Check if a user is the owner of a workspace
   */
  async isWorkspaceOwner(
    workspaceCode: string,
    userId: string,
  ): Promise<boolean> {
    const workspace = await this.getWorkspace(workspaceCode);
    return workspace?.educatorId === userId;
  }

  /**
   * Check if a user is a participant in a workspace
   */
  async isWorkspaceParticipant(
    workspaceCode: string,
    userId: string,
  ): Promise<boolean> {
    const workspace = await this.getWorkspace(workspaceCode);
    return workspace?.participantIds.includes(userId) ?? false;
  }

  /**
   * Get workspace analytics summary
   */
  async getWorkspaceAnalytics(workspaceCode: string): Promise<{
    totalParticipants: number;
    activeParticipants: number;
    projectsWithCanvas: number;
    avgCanvasCompletion: number;
  } | null> {
    const workspaceWithProjects =
      await this.getWorkspaceWithProjects(workspaceCode);
    if (!workspaceWithProjects) {
      return null;
    }

    const { participants, projects } = workspaceWithProjects;

    const activeParticipants = participants.filter(
      (p) => p.status === "active",
    ).length;
    const projectsWithCanvas = projects.filter(
      (p) => p.bmcData && Object.keys(p.bmcData).length > 0,
    ).length;

    // Calculate average canvas completion
    let totalCompletion = 0;
    for (const project of projects) {
      if (project.bmcData) {
        const filledBlocks = Object.values(project.bmcData).filter(
          (v) => v && v.trim().length > 0,
        ).length;
        totalCompletion += (filledBlocks / 9) * 100;
      }
    }

    const avgCompletion =
      projects.length > 0 ? totalCompletion / projects.length : 0;

    return {
      totalParticipants: participants.length,
      activeParticipants,
      projectsWithCanvas,
      avgCanvasCompletion: Math.round(avgCompletion),
    };
  }
}

export const edWorkspaceService = EdWorkspaceService.getInstance();
