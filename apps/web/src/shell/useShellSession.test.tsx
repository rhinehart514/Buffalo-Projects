import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useHomeHref } from "./useShellSession";

import type { User } from "@/domain/authUser";
import { useAuthStore } from "@/stores/authStore";

const ada: User = {
  uid: "u1",
  email: "ada@example.test",
  displayName: "Ada",
  photoURL: null,
  emailVerified: true,
};

afterEach(() => {
  act(() => useAuthStore.setState({ user: null }));
});

describe("the Buffalo Projects mark", () => {
  it("goes to the map for a visitor and to Your projects once signed in", () => {
    const visitor = renderHook(() => useHomeHref());
    expect(visitor.result.current).toBe("/");
    act(() => useAuthStore.setState({ user: ada }));
    const builder = renderHook(() => useHomeHref());
    expect(builder.result.current).toBe("/projects");
  });
});
