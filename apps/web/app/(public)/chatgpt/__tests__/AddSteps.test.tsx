import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AddSteps } from "../AddSteps";

import type { User } from "@/domain/authUser";
import { useAuthStore } from "@/stores/authStore";

const person = { uid: "ana", email: "ana@example.com" } as User;

afterEach(() => useAuthStore.setState({ user: null }));

describe("AddSteps", () => {
  it("gives a visitor the public address and points builders to theirs", () => {
    useAuthStore.setState({ user: null, initialized: true });
    render(<AddSteps />);

    expect(screen.getByText("https://buffaloprojects.com/mcp")).toBeVisible();
    expect(screen.getByText(/Leave authentication off/u)).toBeVisible();
    expect(screen.getByText(/Have projects here\?/u)).toBeVisible();
  });

  it("gives a signed-in builder the address that reaches their projects", () => {
    useAuthStore.setState({ user: person, initialized: true });
    render(<AddSteps />);

    expect(
      screen.getByText("https://buffaloprojects.com/api/agent/mcp"),
    ).toBeVisible();
    expect(screen.queryByText("https://buffaloprojects.com/mcp")).toBeNull();
    expect(
      screen.getByText(
        "Choose sign in when ChatGPT asks, and say yes on Buffalo Projects.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/Leave authentication off/u)).toBeNull();
  });
});
