import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as FramerMotion from "framer-motion";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { JoinScreen } from "../screen";
import { metadata } from "../page";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
  query: "start=account",
}));

const authMocks = vi.hoisted(() => ({ signUp: vi.fn() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigationMocks.query),
  useRouter: () => ({ push: navigationMocks.push }),
}));

vi.mock("next/link", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  return {
    default: ({
      href,
      children,
      ...props
    }: ReactTypes.AnchorHTMLAttributes<HTMLAnchorElement> & {
      href: string;
    }) => (
      <a href={href} {...props}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  return {
    useAuthStore: <T,>(selector: (state: Record<string, unknown>) => T) => {
      const [error, setError] = React.useState<string | null>(null);
      return selector({
        user: null,
        loading: false,
        initialized: true,
        signUp: authMocks.signUp,
        error,
        clearError: () => setError(null),
      });
    },
  };
});

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: { getIdToken: vi.fn(async () => "test-token") },
  }),
}));

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("framer-motion");
  return { ...actual, useReducedMotion: () => true };
});

function buildFetch() {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input.toString();
    if (url.includes("/api/builder/handle-check")) {
      return Response.json({ available: true });
    }
    if (url.endsWith("/api/builder") && init?.method === "POST") {
      return Response.json(
        { builder: { handle: "mybuilder" } },
        { status: 201 },
      );
    }
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

describe("JoinScreen", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigationMocks.query = "start=account";
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = buildFetch();
  });

  it("composes one branded browser title", () => {
    expect(metadata.title).toEqual({
      absolute: "Account handoff • Buffalo Projects",
    });
  });

  it("keeps account handoffs independent from cohort interest", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/application/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Your name"), "Jamie Rivera");
    await user.type(screen.getByLabelText("Email"), "jamie@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");
    await user.clear(screen.getByLabelText("Your handle"));
    await user.type(screen.getByLabelText("Your handle"), "mybuilder");
    await waitFor(() =>
      expect(screen.getByText(/Available/)).toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(navigationMocks.push).toHaveBeenCalledWith("/app"),
    );
    expect(global.fetch).not.toHaveBeenCalledWith(
      "/api/cohort-apply",
      expect.anything(),
    );
  }, 30_000);

  it("honors a safe account-handoff destination", () => {
    navigationMocks.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/cohort/i)).not.toBeInTheDocument();
  });
});
