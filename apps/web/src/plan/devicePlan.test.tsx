import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  changeDevicePlan,
  devicePlan,
  forgetDevicePlan,
  keepAnswer,
  useDevicePlan,
} from "./devicePlan";

const KEY = "buffalo-projects:first-sale:v1";
const answer = {
  key: "step:tax",
  title: "Tax",
  organization: "State",
  askedOn: "2026-12-01",
  said: null,
  answeredOn: null,
  note: null,
};

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps what they said, and tells the page", () => {
  const { result } = renderHook(() => useDevicePlan());
  act(() => {
    expect(changeDevicePlan({ product: "sauce", answers: [answer] })).toBe(
      true,
    );
  });
  expect(result.current).toMatchObject({ product: "sauce" });
  expect(devicePlan().answers).toEqual([answer]);
  act(forgetDevicePlan);
  expect(result.current).toMatchObject({ product: null, answers: [] });
});

it("holds one answer for each thing asked about, the newest", () => {
  const yes = { ...answer, said: "yes" as const };
  expect(keepAnswer([answer], yes)).toEqual([yes]);
});

it("holds a change for this visit when the browser won’t keep it", () => {
  changeDevicePlan({ product: "crafts" });
  const before = window.localStorage.getItem(KEY);
  vi.spyOn(window, "localStorage", "get").mockReturnValue({
    ...window.localStorage,
    getItem: () => before,
    setItem: () => {
      throw new Error("full");
    },
  });
  expect(changeDevicePlan({ product: "sauce" })).toBe(false);
  expect(devicePlan().product).toBe("sauce");
});

it("starts over from something it can’t read", () => {
  window.localStorage.setItem(KEY, '{"a":1}');
  expect(devicePlan()).toMatchObject({ product: null, answers: [] });
});
