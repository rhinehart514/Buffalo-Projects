import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as FramerMotion from "framer-motion";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { JoinScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: navigationMocks.push,
  }),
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
      email: "builder@example.com",
    },
  }),
}));

// framer-motion's useReducedMotion lazily wires a matchMedia "change" listener
// during render. Under React 19's concurrent renderer the discarded render pass
// re-runs that init and throws on jsdom's matchMedia, surfacing as a (recovered)
// unhandled error that fails the suite's exit code. Reduced-motion detection is
// browser behavior, not what these tests assert — stub it to a stable value.
// We force `true` so BeatBecome reveals all at once (no arrival timers) and the
// flow is deterministic under test.
vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("framer-motion");
  return { ...actual, useReducedMotion: () => true };
});

// jsdom's File has no Blob.text(); the bundle reader needs it.
if (typeof File.prototype.text !== "function") {
  Object.defineProperty(File.prototype, "text", {
    configurable: true,
    value(this: File) {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.readAsText(this);
      });
    },
  });
}

// A synthesis result the engine would return for the pasted repo. One project,
// built from the one raw item, with a true through-line — the happy path.
const SYNTHESIS_RESULT = {
  projects: [
    {
      id: "c-1", // matches the candidate id pattern below via override
      title: "Puck Tracker",
      description: "Shot tracking for club hockey.",
      sourceItemIds: ["__ITEM__"],
      evidenceTrack: "code",
      tags: ["hockey"],
      confidence: 0.9,
    },
  ],
  unmergedItemIds: [],
  identity: {
    register: 0.3,
    throughLine: "You build tools for the rink.",
    stats: [{ label: "shipped", value: "1 project" }],
    needsQuestion: false,
  },
};

// Build a fetch mock. `synthesis` toggles whether the engine is configured —
// when false it 503s and the flow falls back to the legacy by-hand save.
function buildFetch(opts: { synthesis: boolean }) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input.toString();
    if (url.includes("/api/builder/handle-check")) {
      return Response.json({ available: true });
    }
    if (url.includes("/api/artifacts/parse")) {
      return Response.json({
        artifact: {
          type: "github",
          title: "puck-tracker",
          description: "Shot tracking for club hockey.",
          sourceUrl: "https://github.com/builder/puck-tracker",
          enriched: true,
        },
      });
    }
    if (url.includes("/api/artifacts/synthesis/framing")) {
      return Response.json({ projectId: "c-1", framings: [] });
    }
    if (url.includes("/api/artifacts/synthesis")) {
      if (!opts.synthesis) {
        return Response.json(
          { error: "unavailable", code: "SYNTHESIS_UNAVAILABLE" },
          { status: 503 },
        );
      }
      // Rewrite the source item id to the real candidate id at call time so
      // sourceItemIds resolve to the dumped item.
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const itemId = body.items?.[0]?.id ?? "__ITEM__";
      return Response.json({
        ...SYNTHESIS_RESULT,
        projects: SYNTHESIS_RESULT.projects.map((p) => ({
          ...p,
          sourceItemIds: [itemId],
        })),
      });
    }
    if (url.includes("/api/builder/work-entries")) {
      return Response.json({ ok: true });
    }
    if (url.includes("/api/events/claim")) {
      return Response.json({ ok: true });
    }
    if (url.match(/\/api\/builder\/projects\/[^/]+$/)) {
      // PUT to a single project (curation/evidence tag).
      return Response.json({ ok: true });
    }
    if (url.includes("/api/builder/projects")) {
      return Response.json({ project: { id: "proj-2" } }, { status: 201 });
    }
    if (url.endsWith("/api/builder")) {
      if (init?.method === "POST") {
        return Response.json({ defaultProject: { id: "proj-1" } });
      }
      // Anonymous → no builder yet.
      return Response.json({ builder: null });
    }
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

describe("JoinScreen (paste-first synthesis session)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = buildFetch({ synthesis: true });
  });

  it("opens on INTENT — find your room before the record (cohort-first)", () => {
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Find your room" }),
    ).toBeInTheDocument();
    // Neither the record drop nor the account claim is shown yet.
    expect(
      screen.queryByRole("heading", { name: "Show what you've shipped." }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  }, 30_000);

  it("skips the room — a builder can go straight to their record", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    await user.click(
      screen.getByRole("button", { name: /just build my record/i }),
    );

    expect(
      await screen.findByRole("heading", { name: "Show what you've shipped." }),
    ).toBeInTheDocument();
  }, 30_000);

  it("parses a paste into the quiet record list", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    // Cohort-first flow leads with the room — skip it to reach the record.
    await user.click(
      screen.getByRole("button", { name: /just build my record/i }),
    );
    await screen.findByRole("heading", { name: "Show what you've shipped." });

    await user.type(
      screen.getByLabelText(/What you shipped/),
      "https://github.com/builder/puck-tracker",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));

    // The added item shows in the calm list (title as text, not an input).
    expect(await screen.findByText("puck-tracker")).toBeInTheDocument();
  }, 30_000);

  it("runs the BECOME read, then saves the curated record under the handle", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    // Cohort-first flow leads with the room — skip it to reach the record.
    await user.click(
      screen.getByRole("button", { name: /just build my record/i }),
    );
    await screen.findByRole("heading", { name: "Show what you've shipped." });

    await user.type(
      screen.getByLabelText(/What you shipped/),
      "https://github.com/builder/puck-tracker",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));
    await screen.findByText("puck-tracker");

    // Enter BECOME — synthesis fires on entry.
    await user.click(screen.getByRole("button", { name: "Build my record" }));

    // The through-line is the real synthesized line (no slider, no separate
    // reveal beat — it settles in on the one BECOME surface).
    expect(
      await screen.findByText("You build tools for the rink."),
    ).toBeInTheDocument();

    // Curation defaults to "all up front" — claim straight through.
    await user.click(
      await screen.findByRole("button", { name: "Claim your record" }),
    );

    // KEEP step — the claim carries the reveal forward: the through-line is the
    // heading (the thing being claimed is NAMED, not reduced to a count).
    expect(
      await screen.findByRole("heading", {
        name: "You build tools for the rink.",
      }),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your handle"), "mybuilder");
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Claim & save privately" }),
      ).toBeEnabled();
    });
    await user.click(
      screen.getByRole("button", { name: "Claim & save privately" }),
    );

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledWith(
        "builder@example.com",
        "Password1",
        {},
      );
    });

    // The featured project saves via POST /api/builder, carrying the chosen
    // title/description from the synthesized cluster.
    await waitFor(() => {
      const builderPost = (
        global.fetch as ReturnType<typeof vi.fn>
      ).mock.calls.find(
        ([requestUrl, init]) =>
          requestUrl.toString().endsWith("/api/builder") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(builderPost).toBeDefined();
      const body = String((builderPost![1] as RequestInit).body);
      expect(body).toContain('"handle":"mybuilder"');
      expect(body).toContain("Puck Tracker");
    });

    // The featured tier is tagged via a PUT carrying curation:"featured".
    await waitFor(() => {
      const tierPut = (
        global.fetch as ReturnType<typeof vi.fn>
      ).mock.calls.find(
        ([requestUrl, init]) =>
          /\/api\/builder\/projects\/[^/]+$/.test(requestUrl.toString()) &&
          (init as RequestInit | undefined)?.method === "PUT" &&
          String((init as RequestInit).body).includes('"curation":"featured"'),
      );
      expect(tierPut).toBeDefined();
    });

    await waitFor(() => {
      expect(navigationMocks.push).toHaveBeenCalledWith("/app/proj-1");
    });
  }, 40_000);

  it("falls back to the by-hand save when the synthesis engine is unavailable", async () => {
    global.fetch = buildFetch({ synthesis: false });
    const user = userEvent.setup();
    render(<JoinScreen />);

    // Cohort-first flow leads with the room — skip it to reach the record.
    await user.click(
      screen.getByRole("button", { name: /just build my record/i }),
    );
    await screen.findByRole("heading", { name: "Show what you've shipped." });

    await user.type(
      screen.getByLabelText(/What you shipped/),
      "https://github.com/builder/puck-tracker",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));
    await screen.findByText("puck-tracker");

    // Enter BECOME — synthesis 503s, so BECOME auto-bails to the claim step on
    // the by-hand path rather than stranding the builder in an empty theater.
    await user.click(screen.getByRole("button", { name: "Build my record" }));

    expect(
      await screen.findByRole("heading", { name: "Keep this record" }),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your handle"), "mybuilder");
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Claim & save privately" }),
      ).toBeEnabled();
    });
    await user.click(
      screen.getByRole("button", { name: "Claim & save privately" }),
    );

    // By-hand path: the lead candidate saves via POST /api/builder.
    await waitFor(() => {
      const builderPost = (
        global.fetch as ReturnType<typeof vi.fn>
      ).mock.calls.find(
        ([requestUrl, init]) =>
          requestUrl.toString().endsWith("/api/builder") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(builderPost).toBeDefined();
      const body = String((builderPost![1] as RequestInit).body);
      expect(body).toContain("puck-tracker");
    });

    await waitFor(() => {
      expect(navigationMocks.push).toHaveBeenCalledWith("/app/proj-1");
    });
  }, 40_000);
});
