import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { useRememberedAuth } from "./SignedInWarmup";

import { useAuthStore } from "@/stores/authStore";

const initialize = vi.fn(() => Promise.resolve());

beforeEach(() => {
  initialize.mockClear();
});

it("starts auth at once for someone this browser remembers as signed in", () => {
  // SAFETY: the hook reads only who is remembered and whether auth settled.
  useAuthStore.setState({
    user: { uid: "ada" },
    initialized: false,
    initialize,
  } as never);

  renderHook(() => useRememberedAuth());

  expect(initialize).toHaveBeenCalledTimes(1);
});

it("starts nothing for a signed-out visitor", () => {
  useAuthStore.setState({ user: null, initialized: false, initialize });

  renderHook(() => useRememberedAuth());

  expect(initialize).not.toHaveBeenCalled();
});
