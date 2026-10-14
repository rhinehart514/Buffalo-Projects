import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as FramerMotion from "motion/react";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { JoinScreen } from "../screen";
import { metadata } from "../page";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
  query: "start=account",
}));

interface SignedInUser {
  uid: string;
  email: string;
  displayName: string;
}

interface AuthMockState {
  signUp: ReturnType<typeof vi.fn>;
  user: SignedInUser | null;
}

const authMocks = vi.hoisted(() => {
  const state: AuthMockState = { signUp: vi.fn(), user: null };
  return state;
});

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
        user: authMocks.user,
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

vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("motion/react");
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

const putBodySchema = z.record(z.string(), z.unknown());

describe("JoinScreen", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigationMocks.query = "start=account";
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    authMocks.user = null;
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

  it("shows the password rule it enforces", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute(
      "placeholder",
      "8+ characters, mixed case, a number",
    );
    await user.type(password, "password");
    expect(screen.getByText("Contains uppercase letter")).toBeInTheDocument();
    expect(screen.getByText("Contains number")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeDisabled();
  });

  it("honors a safe account-handoff destination", () => {
    navigationMocks.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Create your account" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/cohort/i)).not.toBeInTheDocument();
  });

  describe("with an existing profile", () => {
    const signedInUser = {
      uid: "user-1",
      email: "jamie@example.com",
      displayName: "Jamie",
    };

    function existingProfileFetch() {
      return vi.fn<typeof fetch>(async (input, init) => {
        const url = input.toString();
        if (url.includes("/api/builder/handle-check")) {
          return Response.json({ available: true });
        }
        if (url.endsWith("/api/builder") && !init?.method) {
          return Response.json({
            builder: { name: "Jamie", handle: "jamie" },
          });
        }
        if (url.endsWith("/api/builder") && init?.method === "PUT") {
          const body = putBodySchema.parse(JSON.parse(String(init.body)));
          // Mirror the server contract: a handle change travels alone.
          if ("handle" in body && Object.keys(body).length > 1) {
            return Response.json(
              { error: "Handle and privacy transitions must be separate" },
              { status: 400 },
            );
          }
          return Response.json({ builder: { name: "Jamie", ...body } });
        }
        return Response.json({}, { status: 404 });
      });
    }

    function putBodies() {
      return vi
        .mocked(global.fetch)
        .mock.calls.filter(([, init]) => init?.method === "PUT")
        .map(([, init]) => putBodySchema.parse(JSON.parse(String(init?.body))));
    }

    beforeEach(() => {
      authMocks.user = signedInUser;
      global.fetch = existingProfileFetch();
    });

    it("saves a name change without resending the unchanged handle", async () => {
      const user = userEvent.setup();
      render(<JoinScreen />);

      const nameInput = await screen.findByLabelText("Your name");
      await waitFor(() => expect(nameInput).toHaveValue("Jamie"));
      await user.clear(nameInput);
      await user.type(nameInput, "Jamie Rivera");
      await user.click(screen.getByRole("button", { name: "Create profile" }));

      await waitFor(() =>
        expect(navigationMocks.push).toHaveBeenCalledWith("/app"),
      );
      expect(putBodies()).toEqual([{ name: "Jamie Rivera" }]);
      expect(global.fetch).not.toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({ method: "POST" }),
      );
    }, 30_000);

    it("sends a changed handle as its own transition before the name", async () => {
      const user = userEvent.setup();
      render(<JoinScreen />);

      const nameInput = await screen.findByLabelText("Your name");
      await waitFor(() => expect(nameInput).toHaveValue("Jamie"));
      await user.clear(nameInput);
      await user.type(nameInput, "Jamie Rivera");
      await user.clear(screen.getByLabelText("Your handle"));
      await user.type(screen.getByLabelText("Your handle"), "jamie-builds");
      await waitFor(() =>
        expect(screen.getByText(/Available/)).toBeInTheDocument(),
      );
      await user.click(screen.getByRole("button", { name: "Create profile" }));

      await waitFor(() =>
        expect(navigationMocks.push).toHaveBeenCalledWith("/app"),
      );
      expect(putBodies()).toEqual([
        { handle: "jamie-builds" },
        { name: "Jamie Rivera" },
      ]);
    }, 30_000);
  });
});
