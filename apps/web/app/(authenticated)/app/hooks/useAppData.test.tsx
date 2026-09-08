import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authState: {
    user: { uid: "viewer-1" },
    loading: false,
    setBuilderHandle: vi.fn(),
    setBuilderMode: vi.fn(),
  },
  getIdToken: vi.fn(async () => "session-token"),
}));

vi.mock("@/stores/authStore", () => {
  const useAuthStore = Object.assign(
    (selector: (state: typeof mocks.authState) => unknown) =>
      selector(mocks.authState),
    { getState: () => mocks.authState },
  );
  return { useAuthStore };
});

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: { getIdToken: mocks.getIdToken },
  }),
}));

import { useAppData } from "./useAppData";

function response(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  };
}

describe("useAppData Project reads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the authorized Project-specific history for the single editor", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === "/api/builder") {
        return response({
          builder: {
            uid: "viewer-1",
            name: "Viewer",
            email: "viewer@example.com",
            privacy: "private",
          },
        });
      }
      if (url === "/api/builder/projects") {
        return response({ projects: [] });
      }
      return response({ entries: [] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result, unmount } = renderHook(() =>
      useAppData("shared/project 1"),
    );

    await waitFor(() => expect(result.current.viewState).toBe("ready"));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/builder/work-entries?projectId=shared%2Fproject%201&limit=100",
      expect.objectContaining({
        headers: { Authorization: "Bearer session-token" },
      }),
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/builder/work-entries?limit=50",
      expect.anything(),
    );
    unmount();
  });
  it("exposes project read failures while keeping the profile available", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) =>
        url === "/api/builder/projects"
          ? { ok: false, status: 500 }
          : response(
              url === "/api/builder"
                ? { builder: { uid: "viewer-1", name: "Viewer" } }
                : { entries: [] },
            ),
      ),
    );
    const { result, unmount } = renderHook(() => useAppData());
    await waitFor(() => expect(result.current.viewState).toBe("ready"));
    expect(result.current.projectsError).toBe(true);
    unmount();
  });
});
