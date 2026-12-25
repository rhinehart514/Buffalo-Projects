import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { HandOffSheet } from "./HandOffSheet";
import { WaitingOn } from "./WaitingOn";

import type { User } from "@/domain/authUser";
import type { HandoffsRead } from "@/profile/ownerData";
import type { WaitingOnItem, WaitingOnRead } from "@/projectRecord/waitingOn";
import { useAuthStore } from "@/stores/authStore";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const signedIn = useAuthStore.getState();

beforeEach(() => {
  useAuthStore.setState({
    // SAFETY: the sheet reads only the uid.
    user: { uid: "ana" } as User,
    initialized: true,
  });
});
afterEach(() => {
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

const handoff: WaitingOnItem = {
  kind: "handoff",
  title: "Fix the login bug",
  url: "https://buffaloprojects.com/h/h1",
  why: "handed off",
  at: "2026-12-17T12:00:00.000Z",
  note: null,
};

const read = (over: Partial<WaitingOnRead> = {}): WaitingOnRead => ({
  groups: [
    {
      who: { kind: "person", name: "Bo", note: null },
      items: [handoff],
      more: 0,
    },
  ],
  notes: [],
  repos: [],
  ...over,
});

it("adds nothing when handoffs are all there is", () => {
  const { container } = render(<WaitingOn read={read()} now={NOW} />);
  expect(container).toBeEmptyDOMElement();
});

it("shows who has what, across handoffs and GitHub, and what it can't show", () => {
  const { groups } = read();
  render(
    <WaitingOn
      now={NOW}
      read={read({
        groups: [
          ...groups,
          {
            who: { kind: "github", name: "@cy", note: "on GitHub" },
            items: [
              {
                ...handoff,
                kind: "pull",
                title: "#7 Fix it",
                url: "https://github.com/kiln/app/pull/7",
                why: "asked to review, kiln/app",
              },
            ],
            more: 2,
          },
        ],
        notes: [
          "kiln/app is private, and our GitHub App may not see its issues.",
        ],
      })}
    />,
  );
  expect(screen.getByText("Fix the login bug")).toHaveAttribute(
    "href",
    "/h/h1",
  );
  expect(screen.getByText("#7 Fix it")).toHaveAttribute(
    "href",
    "https://github.com/kiln/app/pull/7",
  );
  expect(
    screen.getByText("asked to review, kiln/app · opened 3 days ago"),
  ).toBeInTheDocument();
  expect(screen.getByText("2 more")).toBeInTheDocument();
  expect(screen.getByText(/may not see its issues/u)).toBeInTheDocument();
});

it("hands off on an issue's number, with GitHub's own page to open one", async () => {
  const sent: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ handoff: { id: "h1", ask: "x" } });
    }),
  );
  const user = userEvent.setup();
  const held: HandoffsRead = {
    handoffs: [],
    canHandTo: [
      {
        to: { kind: "person", id: "bo" },
        name: "Bo",
        role: "owner",
        you: false,
        closed: { total: 0, byEvidence: 0, words: null },
      },
    ],
    closers: [],
    people: {},
    waitingOn: read({
      repos: [
        {
          sourceId: "s1",
          label: "kiln/app",
          repo: "kiln/app",
          issues: true,
          pulls: true,
          newIssue: "https://github.com/kiln/app/issues/new",
        },
      ],
    }),
  };
  // The sheet opens inside the profile's own screen.
  render(
    <div data-instrument="">
      <HandOffSheet
        projectId="p1"
        read={held}
        onClose={() => undefined}
        onMade={() => undefined}
      />
    </div>,
  );
  await user.click(screen.getByRole("radio", { name: /Bo/u }));
  await user.type(screen.getAllByRole("textbox")[0]!, "Fix login");
  expect(
    screen.getByRole("link", { name: "Open a new issue on GitHub" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/kiln/app/issues/new?title=Fix+login",
  );
  const submit = screen.getByRole("button", { name: /^Hand off/u });
  expect(submit).toBeDisabled();
  await user.type(screen.getByLabelText("The issue’s number"), "#12");
  await user.click(submit);
  await waitFor(() =>
    expect(sent).toMatchObject([
      { doneWhen: { kind: "issue", sourceId: "s1", number: 12 } },
    ]),
  );
});
