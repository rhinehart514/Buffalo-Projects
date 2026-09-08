import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { nextStepsRequest } from "./client";
import { useNextSteps } from "./useNextSteps";

const auth = vi.hoisted(() => ({ user: { uid: "first" }, loading: true }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof auth) => unknown) => selector(auth),
}));
vi.mock("./client", () => ({ nextStepsRequest: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { uid: "first" };
  auth.loading = true;
});
it("waits for Firebase authentication before loading account saves", async () => {
  vi.mocked(nextStepsRequest).mockResolvedValue({
    intention: { text: "Find work", projectId: null },
    items: [],
  });
  const { result, rerender } = renderHook(() => useNextSteps());
  expect(nextStepsRequest).not.toHaveBeenCalled();
  auth.loading = false;
  rerender();
  await waitFor(() =>
    expect(result.current.data.intention.text).toBe("Find work"),
  );
});
it("does not expose one account’s direction while a different account loads", async () => {
  auth.loading = false;
  vi.mocked(nextStepsRequest).mockResolvedValueOnce({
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
