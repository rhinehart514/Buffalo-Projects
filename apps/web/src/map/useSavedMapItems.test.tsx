import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useSavedMapItems } from "./useSavedMapItems";

vi.mock("@/stores/authStore", () => ({
  useAuthStore: (select: (s: { user: null }) => unknown) =>
    select({ user: null }),
}));
vi.mock("@/next-steps/useNextSteps", () => ({
  useNextSteps: () => ({ data: { items: [] }, loading: false, error: "" }),
}));

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it("retains a save for the visit when storage rejects the write", async () => {
  const { result } = renderHook(() => useSavedMapItems());
  vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
    throw new DOMException("Storage unavailable", "QuotaExceededError");
  });
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("session");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("removed");
  });
  expect(result.current.saved.size).toBe(0);
});

it("recovers from corrupt stored data without losing a new save", async () => {
  window.localStorage.setItem("buffalo-projects:public-map:saved:v1", "broken");
  const { result } = renderHook(() => useSavedMapItems());
  await act(async () => {
    expect(await result.current.toggle("event:1")).toBe("saved");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
});
