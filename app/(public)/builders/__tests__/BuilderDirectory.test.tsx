import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock next/link
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock authStore
const mockAuthStore = { user: null };
vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => mockAuthStore,
}));

// Mock cohort constants
vi.mock("@/constants/cohort", () => ({
  COHORT_START_LABEL: "April 7",
}));

// Mock nuqs — use React.useState under the hood
vi.mock("nuqs", async () => {
  const React = await import("react");
  return {
    useQueryState: (_key: string, opts?: { defaultValue: string }) => {
      return React.useState(opts?.defaultValue ?? "");
    },
  };
});

// Mock auto-animate
vi.mock("@formkit/auto-animate/react", () => ({
  useAutoAnimate: () => [null],
}));

import { BuilderDirectory } from "../BuilderDirectory";
import type { Track, BuilderMode } from "@/types/accelerator";

interface PublicBuilder {
  handle: string;
  name: string;
  projectTitle: string;
  track: Track;
  tags: string[];
  avatarUrl: string | null;
  mode: BuilderMode;
  lastActiveAt: Date | string | null;
}

function makeBuilder(overrides: Partial<PublicBuilder> = {}): PublicBuilder {
  return {
    handle: "jane",
    name: "Jane Doe",
    projectTitle: "Cool Startup",
    track: "builder",
    tags: ["react", "saas"],
    avatarUrl: null,
    mode: "cohort",
    lastActiveAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("BuilderDirectory", () => {
  beforeEach(() => {
    mockAuthStore.user = null;
  });

  // ─── Basic Rendering ─────────────────────────────────────────────

  it("renders builder cards with names and projects", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({
            handle: "jane",
            name: "Jane Doe",
            projectTitle: "Cool Startup",
          }),
          makeBuilder({
            handle: "bob",
            name: "Bob Smith",
            projectTitle: "API Tool",
          }),
        ]}
      />,
    );

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("Cool Startup")).toBeInTheDocument();
    expect(screen.getByText("Bob Smith")).toBeInTheDocument();
    expect(screen.getByText("API Tool")).toBeInTheDocument();
  });

  it("shows builder count in heading", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a" }),
          makeBuilder({ handle: "b" }),
        ]}
      />,
    );

    expect(screen.getByText(/2 builders/)).toBeInTheDocument();
  });

  it("shows singular builder count", () => {
    render(<BuilderDirectory initialBuilders={[makeBuilder()]} />);

    expect(screen.getByText(/1 builder(?!s)/)).toBeInTheDocument();
  });

  it("renders avatar initial when no avatarUrl", () => {
    render(
      <BuilderDirectory initialBuilders={[makeBuilder({ name: "Jane" })]} />,
    );

    expect(screen.getByText("J")).toBeInTheDocument();
  });

  it("renders avatar image when avatarUrl provided", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({
            avatarUrl: "https://example.com/avatar.jpg",
            name: "Jane",
          }),
        ]}
      />,
    );

    const img = screen.getByAltText("Jane");
    expect(img).toHaveAttribute("src", "https://example.com/avatar.jpg");
  });

  it("renders track badge (Startup for builder, Operator for operator)", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", track: "builder" }),
          makeBuilder({ handle: "b", track: "operator" }),
        ]}
      />,
    );

    // Filter buttons also say "Startup"/"Operator", so we expect multiple
    const startups = screen.getAllByText("Startup");
    expect(startups.length).toBeGreaterThanOrEqual(2); // filter button + card badge
    const operators = screen.getAllByText("Operator");
    expect(operators.length).toBeGreaterThanOrEqual(2);
  });

  it("renders tags on builder cards (max 3)", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ tags: ["react", "node", "python", "extra"] }),
        ]}
      />,
    );

    expect(screen.getByText("react")).toBeInTheDocument();
    expect(screen.getByText("node")).toBeInTheDocument();
    expect(screen.getByText("python")).toBeInTheDocument();
    // Fourth tag should not be shown
    expect(screen.queryByText("extra")).not.toBeInTheDocument();
  });

  it("links builder cards to project page", () => {
    render(
      <BuilderDirectory initialBuilders={[makeBuilder({ handle: "jane" })]} />,
    );

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/b/jane");
  });

  // ─── Search Filtering ───────────────────────────────────────────

  it("filters builders by name", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "jane", name: "Jane Doe" }),
          makeBuilder({ handle: "bob", name: "Bob Smith" }),
        ]}
      />,
    );

    const input = screen.getByPlaceholderText(
      "Search by name, project, or tag...",
    );
    fireEvent.change(input, { target: { value: "jane" } });

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.queryByText("Bob Smith")).not.toBeInTheDocument();
  });

  it("filters builders by project title", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", projectTitle: "SaaS Tool" }),
          makeBuilder({ handle: "b", projectTitle: "Mobile App" }),
        ]}
      />,
    );

    const input = screen.getByPlaceholderText(
      "Search by name, project, or tag...",
    );
    fireEvent.change(input, { target: { value: "mobile" } });

    expect(screen.getByText("Mobile App")).toBeInTheDocument();
    expect(screen.queryByText("SaaS Tool")).not.toBeInTheDocument();
  });

  it("filters builders by tags", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", name: "Dev A", tags: ["react"] }),
          makeBuilder({ handle: "b", name: "Dev B", tags: ["python"] }),
        ]}
      />,
    );

    const input = screen.getByPlaceholderText(
      "Search by name, project, or tag...",
    );
    fireEvent.change(input, { target: { value: "python" } });

    expect(screen.getByText("Dev B")).toBeInTheDocument();
    expect(screen.queryByText("Dev A")).not.toBeInTheDocument();
  });

  // ─── Track Filter Buttons ───────────────────────────────────────

  it("renders track filter buttons (All, Startup, Operator)", () => {
    render(<BuilderDirectory initialBuilders={[makeBuilder()]} />);

    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Startup" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Operator" }),
    ).toBeInTheDocument();
  });

  it("filters by track when Startup button clicked", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", name: "Builder A", track: "builder" }),
          makeBuilder({ handle: "b", name: "Operator B", track: "operator" }),
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Startup" }));

    expect(screen.getByText("Builder A")).toBeInTheDocument();
    expect(screen.queryByText("Operator B")).not.toBeInTheDocument();
  });

  it("filters by track when Operator button clicked", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", name: "Builder A", track: "builder" }),
          makeBuilder({ handle: "b", name: "Operator B", track: "operator" }),
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Operator" }));

    expect(screen.queryByText("Builder A")).not.toBeInTheDocument();
    expect(screen.getByText("Operator B")).toBeInTheDocument();
  });

  it("shows all builders when All filter clicked after filtering", () => {
    render(
      <BuilderDirectory
        initialBuilders={[
          makeBuilder({ handle: "a", name: "Builder A", track: "builder" }),
          makeBuilder({ handle: "b", name: "Operator B", track: "operator" }),
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Startup" }));
    fireEvent.click(screen.getByRole("button", { name: "All" }));

    expect(screen.getByText("Builder A")).toBeInTheDocument();
    expect(screen.getByText("Operator B")).toBeInTheDocument();
  });

  // ─── Empty State ────────────────────────────────────────────────

  it("shows pre-launch teaser when no builders exist (unauthenticated)", () => {
    render(<BuilderDirectory initialBuilders={[]} />);

    expect(
      screen.getByText("Every builder gets a project page"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Get early access/ }),
    ).toBeInTheDocument();
  });

  it("shows empty state when no builders exist (authenticated)", () => {
    mockAuthStore.user = { uid: "u1" } as any;
    render(<BuilderDirectory initialBuilders={[]} />);

    expect(
      screen.getByText("Project pages are coming soon."),
    ).toBeInTheDocument();
  });

  it("shows no-match empty state when search has no results", () => {
    render(
      <BuilderDirectory
        initialBuilders={[makeBuilder({ name: "Jane Doe" })]}
      />,
    );

    const input = screen.getByPlaceholderText(
      "Search by name, project, or tag...",
    );
    fireEvent.change(input, { target: { value: "zzzznonexistent" } });

    expect(
      screen.getByText("No builders match your search."),
    ).toBeInTheDocument();
  });

  // ─── No project title fallback ──────────────────────────────────

  it("shows 'No project yet' when projectTitle is empty", () => {
    render(
      <BuilderDirectory
        initialBuilders={[makeBuilder({ projectTitle: "" })]}
      />,
    );

    expect(screen.getByText("No project yet")).toBeInTheDocument();
  });
});
