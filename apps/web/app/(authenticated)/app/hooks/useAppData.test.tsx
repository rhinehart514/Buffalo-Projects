import { act, renderHook, waitFor } from "@testing-library/react";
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
    const fetchMock = vi.fn(
      async (input: string | URL | Request, _init?: RequestInit) => {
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
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result, unmount } = renderHook(() =>
      useAppData("shared/project 1"),
    );

    await waitFor(() => expect(result.current.viewState).toBe("ready"));
    const entryRequest = fetchMock.mock.calls.find(([url]) =>
      String(url).startsWith("/api/builder/work-entries"),
    );
    expect(entryRequest?.[0]).toBe(
      "/api/builder/work-entries?projectId=shared%2Fproject%201&limit=100",
    );
    expect((entryRequest?.[1] as RequestInit).headers).toBeInstanceOf(Headers);
    expect(
      ((entryRequest?.[1] as RequestInit).headers as Headers).get(
        "Authorization",
      ),
    ).toBe("Bearer session-token");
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

  it("keeps the workspace visible when a background refresh fails", async () => {
    let fail = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (fail && url === "/api/builder") {
          return { ok: false, status: 503, json: async () => ({}) };
        }
        return response(
          url === "/api/builder"
            ? { builder: { uid: "viewer-1", name: "Viewer" } }
            : url === "/api/builder/projects"
              ? { projects: [] }
              : { entries: [] },
        );
      }),
    );
    const { result, unmount } = renderHook(() => useAppData());
    await waitFor(() => expect(result.current.viewState).toBe("ready"));
    fail = true;
    await act(async () => {
      await result.current.fetchData(true);
    });
    expect(result.current.viewState).toBe("ready");
    unmount();
  });
});
