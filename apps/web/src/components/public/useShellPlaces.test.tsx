import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useHomeHref, useShellPlaces } from "./useShellPlaces";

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

const projects = (places: { key: string; href: string; label: string }[]) =>
  places.find((place) => place.key === "projects");

describe("the shell's places", () => {
  it("send a visitor to Projects, the same canvas a builder works from", () => {
    const { result } = renderHook(() => useShellPlaces());
    expect(projects(result.current)).toMatchObject({
      href: "/projects",
      label: "Projects",
    });
  });

  it("call it Your projects once a builder is signed in", () => {
    act(() => useAuthStore.setState({ user: ada }));
    const { result } = renderHook(() => useShellPlaces());
    expect(projects(result.current)).toMatchObject({
      href: "/projects",
      label: "Your projects",
    });
  });

  it("take the mark home to the map for a visitor and to Your projects once signed in", () => {
    const visitor = renderHook(() => useHomeHref());
    expect(visitor.result.current).toBe("/");
    act(() => useAuthStore.setState({ user: ada }));
    const builder = renderHook(() => useHomeHref());
    expect(builder.result.current).toBe("/projects");
  });
});
