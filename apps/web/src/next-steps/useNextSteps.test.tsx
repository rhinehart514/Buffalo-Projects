import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { loadNextStepsRequest } from "./client";
import type { NextStepsData } from "./contracts";
import { useNextSteps } from "./useNextSteps";

import { forgetOwnerReads } from "@/stores/ownerReads";

const auth = vi.hoisted(() => ({ user: { uid: "first" }, loading: true }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof auth) => unknown) => selector(auth),
}));
vi.mock("./client", () => ({ loadNextStepsRequest: vi.fn() }));
const saved = (title: string): NextStepsData => ({
  items: [
    {
      id: "event:first",
      kind: "event",
      title,
      organization: "Host",
      summary: "Saved by the first account",
      location: "Buffalo",
      facts: [],
      href: "/events?item=event%3Afirst",
      savedAt: "2026-09-10T12:00:00.000Z",
    },
  ],
});
beforeEach(() => {
  vi.clearAllMocks();
  forgetOwnerReads();
  auth.user = { uid: "first" };
  auth.loading = true;
});
it("waits for Firebase authentication before loading account saves", async () => {
  vi.mocked(loadNextStepsRequest).mockResolvedValue(saved("Open night"));
  const { result, rerender } = renderHook(() => useNextSteps());
  expect(loadNextStepsRequest).not.toHaveBeenCalled();
  auth.loading = false;
  rerender();
  await waitFor(() =>
    expect(result.current.data.items[0]?.title).toBe("Open night"),
  );
});
it("does not expose one account’s saves while a different account loads", async () => {
  auth.loading = false;
  vi.mocked(loadNextStepsRequest).mockResolvedValueOnce(saved("Private night"));
  const { result, rerender } = renderHook(() => useNextSteps());
  await waitFor(() =>
    expect(result.current.data.items[0]?.title).toBe("Private night"),
  );
  auth.user = { uid: "second" };
  auth.loading = true;
  rerender();
  expect(result.current.data.items).toEqual([]);
});

it("does not expose the previous account after the next account load fails", async () => {
  auth.loading = false;
  vi.mocked(loadNextStepsRequest)
    .mockResolvedValueOnce(saved("Private saved event"))
    .mockRejectedValueOnce(new Error("Unavailable"));
  const { result, rerender } = renderHook(() => useNextSteps());
  await waitFor(() =>
    expect(result.current.data.items[0]?.title).toBe("Private saved event"),
  );

  auth.user = { uid: "second" };
  rerender();

  await waitFor(() =>
    expect(result.current.error).toBe("Could not load what you saved."),
  );
  expect(result.current.loading).toBe(false);
  expect(result.current.data).toEqual({ items: [] });
});
