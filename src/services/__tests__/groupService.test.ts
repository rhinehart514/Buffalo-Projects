import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Group, GroupMember } from "@/types";

// Mock firebase module
vi.mock("@/services/firebase", () => ({
  auth: { currentUser: { uid: "test-user-id" } },
  db: { type: "firestore" },
  isFirebaseConfigured: true,
}));

// Mock localGroupService
vi.mock("@/services/localGroupService", () => {
  const groups = new Map<string, Group>();
  return {
    localGroupService: {
      createGroup: vi.fn((input: any) => {
        const group: Group = {
          id: "local-id",
          code: "BUF-GRP-TEST",
          name: input.name,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          members: [],
          allowPublicProjects: true,
          requireProjectSubmission: false,
          ...(input.ownerId ? { ownerId: input.ownerId } : {}),
        };
        groups.set(group.code, group);
        return group;
      }),
      getGroups: vi.fn(() => Array.from(groups.values())),
      getGroup: vi.fn((code: string) => groups.get(code) ?? null),
      saveGroup: vi.fn((group: Group) => groups.set(group.code, group)),
      addMember: vi.fn((code: string, member: GroupMember) => {
        const group = groups.get(code);
        if (!group) {
          return null;
        }
        const updated = { ...group, members: [...group.members, member] };
        groups.set(code, updated);
        return updated;
      }),
      removeMember: vi.fn((code: string, workspaceCode: string) => {
        const group = groups.get(code);
        if (!group) {
          return null;
        }
        const updated = {
          ...group,
          members: group.members.filter(
            (m) => m.workspaceCode !== workspaceCode,
          ),
        };
        groups.set(code, updated);
        return updated;
      }),
      _reset: () => groups.clear(),
    },
  };
});

vi.mock("@/utils/logger", () => ({
  logger: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

// firebase/firestore is already mocked via setup file
import {
  mockGetDoc,
  mockGetDocs,
  mockSetDoc,
  mockUpdateDoc,
} from "@/test/setup/firebase-mocks";
import { groupService } from "@/services/groupService";
import { localGroupService } from "@/services/localGroupService";

const makeMember = (overrides: Partial<GroupMember> = {}): GroupMember => ({
  workspaceCode: "WS-001",
  projectName: "My Project",
  joinedAt: "2026-01-01T00:00:00.000Z",
  lastActivity: "2026-01-01T00:00:00.000Z",
  status: "active",
  ...overrides,
});

describe("GroupService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset localGroupService state
    (localGroupService as any)._reset?.();
  });

  describe("createGroup", () => {
    it("creates group via localGroupService", async () => {
      const group = await groupService.createGroup({ name: "Test Class" });

      expect(group.name).toBe("Test Class");
      expect(group.code).toBeTruthy();
      expect(localGroupService.createGroup).toHaveBeenCalled();
    });

    it("persists to Firestore", async () => {
      await groupService.createGroup({ name: "Test" });

      expect(mockSetDoc).toHaveBeenCalled();
    });

    it("includes ownerId from auth", async () => {
      const group = await groupService.createGroup({ name: "Test" });

      expect(localGroupService.createGroup).toHaveBeenCalledWith(
        expect.objectContaining({ ownerId: "test-user-id" }),
      );
    });

    it("returns group even if Firestore write fails", async () => {
      mockSetDoc.mockRejectedValueOnce(new Error("Firestore down"));

      const group = await groupService.createGroup({ name: "Test" });
      expect(group).toBeDefined();
      expect(group.name).toBe("Test");
    });
  });

  describe("getGroups", () => {
    it("returns groups from Firestore when available", async () => {
      const now = new Date();
      mockGetDocs.mockResolvedValueOnce({
        docs: [
          {
            id: "g1",
            data: () => ({
              id: "g1",
              code: "BUF-GRP-0001",
              name: "Group One",
              members: [],
              assignments: [],
              createdAt: { toDate: () => now },
              updatedAt: { toDate: () => now },
            }),
          },
        ],
        empty: false,
        size: 1,
      });

      const groups = await groupService.getGroups();

      expect(groups).toHaveLength(1);
      expect(groups[0].name).toBe("Group One");
    });

    it("falls back to local groups on Firestore error", async () => {
      mockGetDocs.mockRejectedValueOnce(new Error("Network error"));

      // Pre-populate local
      (localGroupService.getGroups as any).mockReturnValue([
        {
          id: "local-1",
          code: "BUF-GRP-LOC1",
          name: "Local Group",
          members: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);

      const groups = await groupService.getGroups();
      expect(groups[0].name).toBe("Local Group");
    });

    it("caches remote groups locally", async () => {
      const now = new Date();
      mockGetDocs.mockResolvedValueOnce({
        docs: [
          {
            id: "g1",
            data: () => ({
              name: "Remote Group",
              members: [],
              createdAt: { toDate: () => now },
              updatedAt: { toDate: () => now },
            }),
          },
        ],
        empty: false,
        size: 1,
      });

      await groupService.getGroups();
      expect(localGroupService.saveGroup).toHaveBeenCalled();
    });
  });

  describe("joinGroup", () => {
    it("adds member locally and updates Firestore", async () => {
      const member = makeMember();
      (localGroupService.addMember as any).mockReturnValue({
        id: "g1",
        code: "BUF-GRP-JOIN",
        name: "Join Group",
        members: [member],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Default mockGetDoc returns exists: () => true, which is fine
      const result = await groupService.joinGroup("BUF-GRP-JOIN", member);

      expect(result).toBeDefined();
      expect(result!.members).toContainEqual(member);
      expect(localGroupService.addMember).toHaveBeenCalledWith(
        "BUF-GRP-JOIN",
        member,
      );
    });

    it("warns when group not found in Firestore", async () => {
      const member = makeMember();
      (localGroupService.addMember as any).mockReturnValue({
        id: "g1",
        code: "BUF-GRP-MISS",
        name: "Missing",
        members: [member],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      mockGetDoc.mockResolvedValueOnce({
        exists: () => false,
        data: () => undefined,
        id: "BUF-GRP-MISS",
      });

      const result = await groupService.joinGroup("BUF-GRP-MISS", member);
      expect(result).toBeDefined();
      // updateDoc should NOT be called since group doesn't exist
      expect(mockUpdateDoc).not.toHaveBeenCalled();
    });
  });

  describe("leaveGroup", () => {
    it("removes member locally and from Firestore", async () => {
      (localGroupService.removeMember as any).mockReturnValue({
        id: "g1",
        code: "BUF-GRP-LEAVE",
        name: "Leave Group",
        members: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      mockGetDoc.mockResolvedValueOnce({
        exists: () => true,
        data: () => ({
          members: [makeMember()],
        }),
        id: "BUF-GRP-LEAVE",
      });

      const result = await groupService.leaveGroup("BUF-GRP-LEAVE", "WS-001");

      expect(result).toBeDefined();
      expect(result!.members).toEqual([]);
      expect(mockUpdateDoc).toHaveBeenCalled();
    });

    it("handles Firestore error gracefully", async () => {
      (localGroupService.removeMember as any).mockReturnValue({
        id: "g1",
        code: "BUF-GRP-ERR",
        name: "Error Group",
        members: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      mockGetDoc.mockRejectedValueOnce(new Error("Firestore error"));

      const result = await groupService.leaveGroup("BUF-GRP-ERR", "WS-001");
      // Should still return local result
      expect(result).toBeDefined();
    });
  });

  describe("getGroup", () => {
    it("returns group from Firestore", async () => {
      const now = new Date();
      mockGetDoc.mockResolvedValueOnce({
        exists: () => true,
        data: () => ({
          id: "g1",
          code: "BUF-GRP-GET1",
          name: "Fetched Group",
          members: [],
          assignments: [],
          createdAt: { toDate: () => now },
          updatedAt: { toDate: () => now },
        }),
        id: "BUF-GRP-GET1",
      });

      const result = await groupService.getGroup("BUF-GRP-GET1");
      expect(result).toBeDefined();
      expect(result!.name).toBe("Fetched Group");
    });

    it("returns null when group not found", async () => {
      mockGetDoc.mockResolvedValueOnce({
        exists: () => false,
        data: () => undefined,
        id: "MISSING",
      });

      const result = await groupService.getGroup("MISSING");
      expect(result).toBeNull();
    });

    it("falls back to local on Firestore error", async () => {
      mockGetDoc.mockRejectedValueOnce(new Error("error"));

      (localGroupService.getGroup as any).mockReturnValue({
        id: "local",
        code: "BUF-GRP-LOC2",
        name: "Local Fallback",
        members: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      const result = await groupService.getGroup("BUF-GRP-LOC2");
      expect(result).toBeDefined();
      expect(result!.name).toBe("Local Fallback");
    });
  });

  describe("getGroupProjects", () => {
    it("returns workspaces matching classCode", async () => {
      mockGetDocs.mockResolvedValueOnce({
        docs: [
          {
            id: "ws-1",
            data: () => ({
              name: "Project One",
              classCode: "BUF-GRP-PROJ",
              createdAt: "2026-01-01",
            }),
          },
        ],
        empty: false,
        size: 1,
      });

      const projects = await groupService.getGroupProjects("BUF-GRP-PROJ");
      expect(projects).toHaveLength(1);
      expect(projects[0].code).toBe("ws-1");
    });

    it("returns empty array on error", async () => {
      mockGetDocs.mockRejectedValueOnce(new Error("error"));

      const projects = await groupService.getGroupProjects("BUF-GRP-ERR");
      expect(projects).toEqual([]);
    });
  });
});
