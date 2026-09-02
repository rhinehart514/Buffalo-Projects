import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/admin",
  setBuilderHandle: vi.fn(),
  user: {
    uid: "builder-1",
    email: "jordan@example.com",
    displayName: "Jordan",
    photoURL: null,
    emailVerified: true,
  },
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@/lib/getIdToken", () => ({
  getIdToken: vi.fn(async () => "sidebar-token"),
}));

vi.mock("@/stores/authStore", () => {
  const authState = {
    user: mocks.user,
    signOut: mocks.signOut,
    setBuilderHandle: mocks.setBuilderHandle,
  };
  return {
    useAuthStore: Object.assign(
      <T,>(selector: (state: typeof authState) => T): T => selector(authState),
      { getState: () => authState },
    ),
  };
});

import { AuthenticatedNavigation } from "./sidebar-dock";

describe("AuthenticatedNavigation", () => {
  beforeEach(() => {
    mocks.setBuilderHandle.mockClear();
  });

  it("shares one Builder and Projects read across desktop and mobile navigation", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = input.toString();
      if (url === "/api/builder") {
        return Promise.resolve(
          Response.json({
            builder: {
              uid: "builder-1",
              handle: "jordan",
              name: "Jordan",
              email: "jordan@example.com",
            },
          }),
        );
      }
      if (url === "/api/builder/projects") {
        return Promise.resolve(
          Response.json({
            projects: [
              {
                id: "project-1",
                title: "Neighborhood tools",
                privacy: "private",
                lastActiveAt: "2026-08-30T12:00:00.000Z",
              },
            ],
          }),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthenticatedNavigation />);

    expect(await screen.findByText("Neighborhood tools")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenCalledWith("/api/builder", {
      headers: { Authorization: "Bearer sidebar-token" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/builder/projects", {
      headers: { Authorization: "Bearer sidebar-token" },
    });
  });
});
