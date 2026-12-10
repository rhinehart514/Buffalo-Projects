import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useShellPlaces } from "./useShellPlaces";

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

const builders = (places: { key: string; href: string; label: string }[]) =>
  places.find((place) => place.key === "builders");

describe("the shell's places", () => {
  it("send a visitor to the Builders door", () => {
    const { result } = renderHook(() => useShellPlaces());
    expect(builders(result.current)).toMatchObject({
      href: "/builders",
      label: "Builders",
    });
  });

  it("send a signed-in builder to their own projects, never back out to the door", () => {
    act(() => useAuthStore.setState({ user: ada }));
    const { result } = renderHook(() => useShellPlaces());
    expect(builders(result.current)).toMatchObject({
      href: "/projects",
      label: "Your projects",
    });
  });
});
