import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { loadNextStepsRequest } from "./client";
import { useNextSteps } from "./useNextSteps";

import { forgetOwnerReads } from "@/profile/ownerReads";

const auth = vi.hoisted(() => ({ user: { uid: "first" }, loading: true }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof auth) => unknown) => selector(auth),
}));
vi.mock("./client", () => ({ loadNextStepsRequest: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  forgetOwnerReads();
  auth.user = { uid: "first" };
  auth.loading = true;
});
it("waits for Firebase authentication before loading account saves", async () => {
  vi.mocked(loadNextStepsRequest).mockResolvedValue({
    intention: { text: "Find work", projectId: null },
    items: [],
  });
  const { result, rerender } = renderHook(() => useNextSteps());
  expect(loadNextStepsRequest).not.toHaveBeenCalled();
  auth.loading = false;
  rerender();
  await waitFor(() =>
    expect(result.current.data.intention.text).toBe("Find work"),
  );
});
it("does not expose one account’s direction while a different account loads", async () => {
  auth.loading = false;
  vi.mocked(loadNextStepsRequest).mockResolvedValueOnce({
    intention: { text: "Private direction", projectId: null },
    items: [],
  });
  const { result, rerender } = renderHook(() => useNextSteps());
  await waitFor(() =>
    expect(result.current.data.intention.text).toBe("Private direction"),
  );
  auth.user = { uid: "second" };
  auth.loading = true;
  rerender();
  expect(result.current.data.intention.text).toBe("");
});

it("does not expose the previous account after the next account load fails", async () => {
  auth.loading = false;
  vi.mocked(loadNextStepsRequest)
    .mockResolvedValueOnce({
      intention: { text: "First account direction", projectId: null },
      items: [
        {
          id: "event:first",
          kind: "event",
          title: "Private saved event",
          organization: "Host",
          summary: "Saved by the first account",
          location: "Buffalo",
          facts: [],
          href: "/events?item=event%3Afirst",
          savedAt: "2026-09-10T12:00:00.000Z",
          projectId: null,
          note: "First account note",
        },
      ],
    })
    .mockRejectedValueOnce(new Error("Unavailable"));
  const { result, rerender } = renderHook(() => useNextSteps());
  await waitFor(() =>
    expect(result.current.data.intention.text).toBe("First account direction"),
  );

  auth.user = { uid: "second" };
  rerender();

  await waitFor(() =>
    expect(result.current.error).toBe("Could not load what you saved."),
  );
  expect(result.current.loading).toBe(false);
  expect(result.current.data).toEqual({
    intention: { text: "", projectId: null },
    items: [],
  });
});
