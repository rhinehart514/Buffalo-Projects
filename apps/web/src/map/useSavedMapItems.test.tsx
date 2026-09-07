import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useSavedMapItems } from "./useSavedMapItems";

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it("retains a save for the visit when storage rejects the write", () => {
  const { result } = renderHook(() => useSavedMapItems());
  vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
    throw new DOMException("Storage unavailable", "QuotaExceededError");
  });
  act(() => {
    expect(result.current.toggle("event:1")).toBe("session");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
  act(() => {
    expect(result.current.toggle("event:1")).toBe("removed");
  });
  expect(result.current.saved.size).toBe(0);
});

it("recovers from corrupt stored data without losing a new save", () => {
  window.localStorage.setItem("buffalo-projects:public-map:saved:v1", "broken");
  const { result } = renderHook(() => useSavedMapItems());
  act(() => {
    expect(result.current.toggle("event:1")).toBe("saved");
  });
  expect(result.current.saved.has("event:1")).toBe(true);
});
