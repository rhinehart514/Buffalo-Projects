import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import React from "react";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  state: { user: { uid: "u1" } } as any,
  createWorkspace: vi.fn().mockResolvedValue({ code: "ws-1" }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => "/projects",
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (sel: any) => (sel ? sel(mocks.state) : mocks.state),
}));
vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: (sel: any) =>
    sel
      ? sel({ createWorkspace: mocks.createWorkspace })
      : { createWorkspace: mocks.createWorkspace },
}));
vi.mock("@/services/firebase", () => ({ isFirebaseConfigured: true }));
const notifHook = vi.hoisted(() => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
}));
vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => notifHook,
}));

import { PlatformNavNext } from "./PlatformNavNext";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PlatformNavNext quick create", () => {
  it("Create button routes to /workspace/new", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PlatformNavNext />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /new project/i }));
    expect(mocks.push).toHaveBeenCalledWith("/workspace/new");
  });
});
