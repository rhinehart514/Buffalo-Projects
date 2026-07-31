import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as FramerMotion from "framer-motion";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { JoinScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
  query: "",
}));

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
}));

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
    useAuthStore: () => {
      const [error, setError] = React.useState<string | null>(null);
      return {
        user: null,
        loading: false,
        initialized: true,
        signUp: authMocks.signUp,
        error,
        clearError: () => setError(null),
      };
    },
  };
});

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      getIdToken: vi.fn(async () => "test-token"),
    },
  }),
}));

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("framer-motion");
  return { ...actual, useReducedMotion: () => true };
});

function buildFetch({ cohortOk = true }: { cohortOk?: boolean } = {}) {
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
    if (url.endsWith("/api/cohort-apply")) {
      return cohortOk
        ? Response.json({ success: true }, { status: 201 })
        : Response.json(
            { error: "Application service unavailable" },
            { status: 500 },
          );
    }
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

async function fillApplication(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    screen.getByLabelText("What are you building?"),
    "A neighborhood grant tool",
  );
  await user.type(
    screen.getByLabelText("What is blocking you right now?"),
    "Turning interviews into a prototype",
  );
  await user.type(
    screen.getByLabelText("What do you want to learn next?"),
    "Municipal procurement",
  );
  await user.type(
    screen.getByLabelText("What could you help someone else with?"),
    "Customer interviews",
  );
  await user.type(
    screen.getByLabelText("When can you reliably meet?"),
    "Tuesday evenings",
  );
  await user.type(screen.getByLabelText("Link"), "https://example.com/work");
  await user.type(
    screen.getByLabelText("Context"),
    "An early clickable prototype",
  );
  await user.click(screen.getByRole("button", { name: "Continue to contact" }));
}

async function fillAccount(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Your name"), "Jamie Rivera");
  await user.type(screen.getByLabelText("Email"), "jamie@example.com");
  await user.type(screen.getByLabelText("Password"), "Password1");
  await user.clear(screen.getByLabelText("Your handle"));
  await user.type(screen.getByLabelText("Your handle"), "mybuilder");
  await waitFor(() => {
    expect(screen.getByText(/Available/)).toBeInTheDocument();
  });
}

describe("JoinScreen", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: vi.fn(),
    });
    sessionStorage.clear();
    navigationMocks.query = "";
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = buildFetch();
  });

  it("opens on a cohort application without record synthesis", () => {
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", {
        name: "Tell us what would make the room useful.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("What are you building?")).toBeRequired();
    expect(
      screen.getByLabelText("What could you help someone else with?"),
    ).toBeRequired();
    expect(screen.queryByText(/build my record/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/synthes/i)).not.toBeInTheDocument();
  });

  it("creates a private account, then awaits the complete cohort application", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    await fillApplication(user);
    expect(
      await screen.findByRole("heading", {
        name: "Where should we reach you?",
      }),
    ).toBeInTheDocument();
    await fillAccount(user);
    await user.click(
      screen.getByRole("button", { name: "Submit application" }),
    );

    await waitFor(() => expect(authMocks.signUp).toHaveBeenCalled());
    await waitFor(() => {
      const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const builderCall = calls.find(
        ([url, init]) =>
          url.toString().endsWith("/api/builder") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(builderCall).toBeDefined();
      expect(
        JSON.parse(String((builderCall![1] as RequestInit).body)),
      ).toMatchObject({
        name: "Jamie Rivera",
        handle: "mybuilder",
        skipDefaultProject: true,
      });

      const cohortCall = calls.find(([url]) =>
        url.toString().endsWith("/api/cohort-apply"),
      );
      expect(cohortCall).toBeDefined();
      expect(
        JSON.parse(String((cohortCall![1] as RequestInit).body)),
      ).toMatchObject({
        signals: {
          currentBuild: "A neighborhood grant tool",
          stuckOn: "Turning interviews into a prototype",
          wantToLearnNext: "Municipal procurement",
          canHelpWith: "Customer interviews",
          skillLevel: "some",
        },
        application: {
          availability: "Tuesday evenings",
          artifactUrl: "https://example.com/work",
          artifactDescription: "An early clickable prototype",
        },
      });
    });
    expect(navigationMocks.push).toHaveBeenCalledWith("/app");
  }, 30_000);

  it("does not navigate when the application write fails", async () => {
    global.fetch = buildFetch({ cohortOk: false });
    const user = userEvent.setup();
    render(<JoinScreen />);

    await fillApplication(user);
    await fillAccount(user);
    await user.click(
      screen.getByRole("button", { name: "Submit application" }),
    );

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/cohort-apply",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(navigationMocks.push).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Submit application" }),
    ).toBeEnabled();
  }, 30_000);

  it("keeps the legacy account-only door without creating an application", async () => {
    navigationMocks.query = "start=account&redirect=%2Finvite%2Fabc";
    const user = userEvent.setup();
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    await fillAccount(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(navigationMocks.push).toHaveBeenCalledWith("/invite/abc");
    });
    const cohortCall = (
      global.fetch as ReturnType<typeof vi.fn>
    ).mock.calls.find(([url]) => url.toString().endsWith("/api/cohort-apply"));
    expect(cohortCall).toBeUndefined();
  }, 30_000);

  it("treats a safe legacy redirect as an account handoff", () => {
    navigationMocks.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Tell us what would make the room useful."),
    ).not.toBeInTheDocument();
  });
});
