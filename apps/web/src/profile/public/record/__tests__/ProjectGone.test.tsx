import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ProjectGone } from "../ProjectGone";

import type { User } from "@/domain/authUser";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

const ada: User = {
  uid: "u1",
  email: "ada@example.test",
  displayName: "Ada",
  photoURL: null,
  emailVerified: true,
};

afterEach(() => {
  act(() => useAuthStore.setState({ user: null, initialized: false }));
});

function view() {
  return render(
    <NextRouterFrame pathname="/b/ada/p1">
      <ProjectGone />
    </NextRouterFrame>,
  );
}

describe("ProjectGone", () => {
  it("points a signed-in reader back to Your projects, never the map", () => {
    act(() => useAuthStore.setState({ user: ada, initialized: true }));
    view();
    expect(
      screen.getByRole("heading", { name: "This project isn’t here." }),
    ).toBeVisible();
    const back = screen.getAllByRole("link", { name: "Your projects" });
    expect(back.length).toBeGreaterThan(0);
    for (const link of back) {
      expect(link).toHaveAttribute("href", "/projects");
    }
    expect(screen.queryByRole("link", { name: /map/iu })).toBeNull();
  });

  it("asks someone who just signed out to sign in and come back here", () => {
    act(() => useAuthStore.setState({ user: null, initialized: true }));
    view();
    expect(
      screen.getByRole("heading", { name: "Sign in to open this project." }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Fb%2Fada%2Fp1",
    );
  });
});
