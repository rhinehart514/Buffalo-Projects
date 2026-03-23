import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Group, GroupMember } from "@/types";

// Mock groupService before importing the store
vi.mock("@/services/groupService", () => ({
  groupService: {
    getGroups: vi.fn(),
    createGroup: vi.fn(),
    joinGroup: vi.fn(),
    leaveGroup: vi.fn(),
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

// Import after mocks
import { groupService } from "@/services/groupService";
import { useGroupStore } from "@/stores/groupStore";

const mockGroupService = vi.mocked(groupService);

const makeGroup = (overrides: Partial<Group> = {}): Group => ({
  id: "g1",
  code: "BUF-GRP-A1B2",
  name: "Test Group",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  members: [],
  allowPublicProjects: true,
  requireProjectSubmission: false,
  ...overrides,
});

const makeMember = (overrides: Partial<GroupMember> = {}): GroupMember => ({
  workspaceCode: "WS-001",
  projectName: "My Project",
  joinedAt: "2026-01-01T00:00:00.000Z",
  lastActivity: "2026-01-01T00:00:00.000Z",
  status: "active",
  ...overrides,
});

describe("groupStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset store
    useGroupStore.setState({
      groups: [],
      loading: false,
      error: null,
      pendingGroupCode: null,
    });
  });

  describe("initial state", () => {
    it("has empty groups", () => {
      expect(useGroupStore.getState().groups).toEqual([]);
    });

    it("is not loading", () => {
      expect(useGroupStore.getState().loading).toBe(false);
    });

    it("has no error", () => {
      expect(useGroupStore.getState().error).toBeNull();
    });

    it("has no pending group code", () => {
      expect(useGroupStore.getState().pendingGroupCode).toBeNull();
    });
  });

  describe("loadGroups", () => {
    it("sets loading to true then false", async () => {
      mockGroupService.getGroups.mockResolvedValue([]);

      const promise = useGroupStore.getState().loadGroups();
      expect(useGroupStore.getState().loading).toBe(true);

      await promise;
      expect(useGroupStore.getState().loading).toBe(false);
    });

    it("stores fetched groups", async () => {
      const groups = [
        makeGroup(),
        makeGroup({ id: "g2", code: "BUF-GRP-C3D4" }),
      ];
      mockGroupService.getGroups.mockResolvedValue(groups);

      await useGroupStore.getState().loadGroups();
      expect(useGroupStore.getState().groups).toEqual(groups);
    });

    it("sets error on failure", async () => {
      mockGroupService.getGroups.mockRejectedValue(new Error("Network error"));

      await useGroupStore.getState().loadGroups();
      expect(useGroupStore.getState().error).toBe(
        "Unable to load groups right now.",
      );
      expect(useGroupStore.getState().loading).toBe(false);
    });

    it("clears error before loading", async () => {
      useGroupStore.setState({ error: "old error" });
      mockGroupService.getGroups.mockResolvedValue([]);

      await useGroupStore.getState().loadGroups();
      expect(useGroupStore.getState().error).toBeNull();
    });
  });

  describe("createGroup", () => {
    it("adds created group to state", async () => {
      const group = makeGroup();
      mockGroupService.createGroup.mockResolvedValue(group);

      const result = await useGroupStore.getState().createGroup({
        name: "Test Group",
      });

      expect(result).toEqual(group);
      expect(useGroupStore.getState().groups).toContainEqual(group);
      expect(useGroupStore.getState().loading).toBe(false);
    });

    it("replaces existing group with same code", async () => {
      const existing = makeGroup({ name: "Old" });
      useGroupStore.setState({ groups: [existing] });

      const updated = makeGroup({ name: "Updated" });
      mockGroupService.createGroup.mockResolvedValue(updated);

      await useGroupStore.getState().createGroup({ name: "Updated" });
      expect(useGroupStore.getState().groups).toHaveLength(1);
      expect(useGroupStore.getState().groups[0].name).toBe("Updated");
    });

    it("sets error and re-throws on failure", async () => {
      mockGroupService.createGroup.mockRejectedValue(new Error("fail"));

      await expect(
        useGroupStore.getState().createGroup({ name: "Test" }),
      ).rejects.toThrow("fail");

      expect(useGroupStore.getState().error).toBe("Unable to create group.");
    });
  });

  describe("joinGroup", () => {
    it("adds updated group to state", async () => {
      const group = makeGroup({ members: [makeMember()] });
      mockGroupService.joinGroup.mockResolvedValue(group);

      const result = await useGroupStore
        .getState()
        .joinGroup("BUF-GRP-A1B2", makeMember());

      expect(result).toEqual(group);
      expect(useGroupStore.getState().groups).toContainEqual(group);
    });

    it("sorts groups by updatedAt descending", async () => {
      const older = makeGroup({
        id: "g-old",
        code: "BUF-GRP-OLD1",
        updatedAt: "2025-01-01T00:00:00.000Z",
      });
      useGroupStore.setState({ groups: [older] });

      const newer = makeGroup({
        id: "g-new",
        code: "BUF-GRP-NEW1",
        updatedAt: "2026-06-01T00:00:00.000Z",
      });
      mockGroupService.joinGroup.mockResolvedValue(newer);

      await useGroupStore.getState().joinGroup("BUF-GRP-NEW1", makeMember());
      const groups = useGroupStore.getState().groups;
      expect(groups[0].code).toBe("BUF-GRP-NEW1");
    });

    it("returns null on failure", async () => {
      mockGroupService.joinGroup.mockRejectedValue(new Error("fail"));

      const result = await useGroupStore
        .getState()
        .joinGroup("BUF-GRP-A1B2", makeMember());
      expect(result).toBeNull();
      expect(useGroupStore.getState().error).toBe("Unable to join group.");
    });

    it("handles null return from service", async () => {
      mockGroupService.joinGroup.mockResolvedValue(null);

      const result = await useGroupStore
        .getState()
        .joinGroup("BUF-GRP-A1B2", makeMember());
      expect(result).toBeNull();
      expect(useGroupStore.getState().loading).toBe(false);
    });
  });

  describe("leaveGroup", () => {
    it("updates group in state after leaving", async () => {
      const withMember = makeGroup({ members: [makeMember()] });
      useGroupStore.setState({ groups: [withMember] });

      const withoutMember = makeGroup({ members: [] });
      mockGroupService.leaveGroup.mockResolvedValue(withoutMember);

      const result = await useGroupStore
        .getState()
        .leaveGroup("BUF-GRP-A1B2", "WS-001");

      expect(result).toEqual(withoutMember);
      expect(useGroupStore.getState().groups[0].members).toEqual([]);
    });

    it("returns null on failure", async () => {
      mockGroupService.leaveGroup.mockRejectedValue(new Error("fail"));

      const result = await useGroupStore
        .getState()
        .leaveGroup("BUF-GRP-A1B2", "WS-001");
      expect(result).toBeNull();
      expect(useGroupStore.getState().error).toBe(
        "Unable to update group membership.",
      );
    });

    it("handles null return from service", async () => {
      mockGroupService.leaveGroup.mockResolvedValue(null);

      const result = await useGroupStore
        .getState()
        .leaveGroup("BUF-GRP-A1B2", "WS-001");
      expect(result).toBeNull();
      expect(useGroupStore.getState().loading).toBe(false);
    });
  });

  describe("setPendingGroupCode", () => {
    it("sets pending group code", () => {
      useGroupStore.getState().setPendingGroupCode("BUF-GRP-TEST");
      expect(useGroupStore.getState().pendingGroupCode).toBe("BUF-GRP-TEST");
    });

    it("clears pending group code with null", () => {
      useGroupStore.getState().setPendingGroupCode("BUF-GRP-TEST");
      useGroupStore.getState().setPendingGroupCode(null);
      expect(useGroupStore.getState().pendingGroupCode).toBeNull();
    });
  });

  describe("clearError", () => {
    it("clears the error", () => {
      useGroupStore.setState({ error: "some error" });
      useGroupStore.getState().clearError();
      expect(useGroupStore.getState().error).toBeNull();
    });
  });
});
