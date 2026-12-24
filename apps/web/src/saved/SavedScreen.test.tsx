import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SavedScreen } from "./SavedScreen";

import type { SavedNow, SavedOpportunity } from "@/next-steps/contracts";
import { forgetOwnerReads } from "@/profile/ownerReads";
import type { WeekApi } from "@/profile/week/weekApi";
import { useAuthStore } from "@/stores/authStore";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";
import type { WeekView } from "@/week/contracts";

const NOW = Date.parse("2026-12-14T17:00:00.000Z");
const SINCE = "2026-12-11T15:00:00.000Z";

const source = (id: string, over: Partial<SavedNow> = {}): SavedNow => ({
  id,
  kind: "job",
  title: id,
  organization: "Acme",
  path: `/jobs/${id.replace("job:", "")}`,
  date: null,
  detail: null,
  facts: [],
  ...over,
});
const save = (
  id: string,
  over: Partial<SavedOpportunity> = {},
): SavedOpportunity => ({
  id,
  kind: "job",
  title: id,
  organization: "Acme",
  summary: "",
  location: "",
  facts: [],
  href: "/jobs",
  savedAt: "2026-12-10T12:00:00.000Z",
  projectId: null,
  note: "",
  now: source(id),
  ...over,
});

class Server {
  items: SavedOpportunity[] = [];
  device: SavedNow[] = [];
}
const server = new Server();

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  forgetOwnerReads();
  server.items = [];
  server.device = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      Response.json(
        String(input) === "/api/saved"
          ? { items: server.device }
          : { intention: { text: "", projectId: null }, items: server.items },
      ),
    ),
  );
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  vi.unstubAllGlobals();
});

const view = (): WeekView => ({
  since: SINCE,
  checkedAt: "2026-12-14T11:00:00.000Z",
  days: Array.from({ length: 84 }, (_, d) => (d > 80 ? 2 : 0)),
  searches: [
    {
      id: "kitchen",
      query: "kitchen jobs near 14222",
      rows: [
        {
          key: "organization:allentown\u001fsous",
          kind: "job",
          itemId: "organization:allentown",
          jobId: "sous",
          title: "Sous chef",
          organization: "Allentown Kitchen",
          details: ["Buffalo, NY", "$24/hr"],
          path: "/jobs/sous",
          firstSeenAt: "2026-12-13T11:00:00.000Z",
        },
        {
          key: "organization:allentown\u001fline",
          kind: "job",
          itemId: "organization:allentown",
          jobId: "line",
          title: "Line cook",
          organization: "Allentown Kitchen",
          details: ["Buffalo, NY"],
          path: "/jobs/line",
          firstSeenAt: "2026-12-05T11:00:00.000Z",
        },
      ],
    },
  ],
  savedChanges: [
    {
      id: "event:hiring-night",
      kind: "event",
      title: "Hiring night",
      organization: "Hosted by Northland",
      href: "/events/hiring-night",
      change: "changed",
      was: ["Tue 6 PM", "Northland"],
      now: ["Thu 6 PM", "Northland"],
    },
  ],
  applications: [
    {
      jobId: "desk",
      title: "Medical receptionist",
      employer: "Amherst Clinic",
      href: "/jobs/desk",
      openedAt: "2026-12-13T15:00:00.000Z",
      answer: "opened",
      answeredAt: null,
      mark: null,
      markedAt: null,
      posting: {
        state: "open",
        at: null,
        pay: null,
        source: "amherstclinic.example",
        checkedAt: "2026-12-14T11:00:00.000Z",
      },
    },
    {
      jobId: "cook",
      title: "Line cook",
      employer: "Hertel Diner",
      href: "/jobs/cook",
      openedAt: "2026-11-28T15:00:00.000Z",
      answer: "applied",
      answeredAt: "2026-11-28T16:00:00.000Z",
      mark: null,
      markedAt: null,
      posting: {
        state: "reposted",
        at: "2026-12-08T11:00:00.000Z",
        pay: "$18/hr",
        source: "hertel.example",
        checkedAt: "2026-12-14T11:00:00.000Z",
      },
    },
    {
      jobId: "front",
      title: "Front desk agent",
      employer: "Elmwood Hotel",
      href: "/jobs/front",
      openedAt: "2026-12-05T15:00:00.000Z",
      answer: "applied",
      answeredAt: "2026-12-05T16:00:00.000Z",
      mark: null,
      markedAt: null,
      posting: {
        state: "pay-posted",
        at: null,
        pay: "$17.50/hr",
        source: null,
        checkedAt: null,
      },
    },
  ],
  wants: [],
});

function fakeApi(read: () => WeekView = view): WeekApi {
  return {
    read: vi.fn(async () => read()),
    wants: vi.fn(async () => []),
    look: vi.fn(async () => SINCE),
    change: vi.fn(async () => undefined),
  };
}

function as(user: typeof mockUser | null) {
  mockAuth.currentUser = user;
  act(() => useAuthStore.setState({ user, initialized: true, loading: false }));
}

function signedIn(api: WeekApi) {
  as(mockUser);
  return render(<SavedScreen api={api} now={NOW} />);
}

it("lists what changed first, then the rest by the day it closes", async () => {
  server.items = [
    save("job:undated"),
    save("job:later", { now: source("job:later", { date: "2027-02-01" }) }),
    save("job:sooner", { now: source("job:sooner", { date: "2026-12-20" }) }),
    save("job:down", {
      title: "Night porter",
      now: null,
      missing: { state: "closed", at: null },
    }),
    save("job:raise", { changed: ["new pay"] }),
  ];
  signedIn(fakeApi());
  const changed = await screen.findByRole("region", {
    name: /Changed since you saved it/u,
  });
  expect(within(changed).getByText("New pay")).toBeVisible();
  // Taken down at its source: still listed, with nothing to open.
  expect(within(changed).getByText("Night porter")).toBeVisible();
  expect(within(changed).getByText("No longer listed")).toBeVisible();
  expect(
    within(changed).queryByRole("link", { name: "Night porter" }),
  ).toBeNull();
  const kept = screen.getByRole("region", { name: /^Saved/u });
  expect(
    within(kept)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["job:sooner", "job:later", "job:undated"]);
  expect(within(kept).getByText("Closes Dec 20")).toBeVisible();
});

it("says it can't check a listing whose source couldn't be read, not that it closed", async () => {
  server.items = [
    save("job:unread", {
      title: "Baker",
      now: null,
      missing: { state: "unchecked", seenAt: "2026-12-03T17:00:00.000Z" },
    }),
  ];
  const [first] = view().applications;
  signedIn(
    fakeApi(() => ({
      ...view(),
      applications: [
        {
          ...first!,
          answer: "applied",
          posting: {
            state: "unchecked",
            at: null,
            pay: null,
            source: "amherstclinic.example",
            seenAt: "2026-12-03T17:00:00.000Z",
            checkedAt: null,
          },
        },
      ],
    })),
  );
  const kept = await screen.findByRole("region", { name: /^Saved/u });
  expect(
    within(kept).getByText("We can’t check this right now. Last seen Dec 3"),
  ).toBeVisible();
  // Not being able to tell is no change.
  expect(
    screen.queryByRole("region", { name: /Changed since you saved it/u }),
  ).toBeNull();
  const applied = await screen.findByRole("region", { name: /^Applied/u });
  expect(
    within(applied).getByText("We can’t check this right now"),
  ).toBeVisible();
  expect(
    within(applied).getByText("Last seen on amherstclinic.example Dec 3"),
  ).toBeVisible();
  expect(screen.queryByText(/came down|no longer listed/iu)).toBeNull();
});

it("shows when a saved program opens", async () => {
  server.items = [
    save("funding:reach", {
      kind: "funding",
      now: source("funding:reach", {
        kind: "funding",
        path: "/funding/reach",
        opensAt: "2027-01-11",
      }),
    }),
  ];
  signedIn(fakeApi());
  expect(await screen.findByText("Opens Jan 11")).toBeVisible();
});

it("signed out, lists and removes what this device kept", async () => {
  as(null);
  window.localStorage.setItem(
    "buffalo-projects:public-map:saved:v1",
    JSON.stringify({
      version: 1,
      ids: ["job:cook", "job:gone", "organization:floe"],
      names: { "job:gone": "Night porter", "organization:floe": "Floe" },
    }),
  );
  server.device = [source("job:cook", { title: "Line cook" })];
  const api = fakeApi();
  render(<SavedScreen api={api} now={NOW} />);
  expect(await screen.findByRole("link", { name: "Line cook" })).toBeVisible();
  expect(screen.getByText("Night porter")).toBeVisible();
  expect(screen.queryByText("Floe")).toBeNull();
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/signin?redirect=%2Fsaved",
  );
  expect(api.read).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole("button", { name: "Remove Line cook from Saved" }),
  );
  expect(screen.queryByRole("link", { name: "Line cook" })).toBeNull();
});

it("with nothing saved, points to jobs, events and funding", async () => {
  signedIn(fakeApi(() => ({ ...view(), searches: [], applications: [] })));
  expect(await screen.findByText("Nothing saved yet")).toBeVisible();
  for (const [name, href] of [
    ["Jobs", "/jobs"],
    ["Events", "/events"],
    ["Funding", "/funding"],
  ] as const) {
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  }
});

it("marks only the rows first seen since the last look as new", async () => {
  signedIn(fakeApi());
  const search = await screen.findByRole("region", {
    name: /kitchen jobs near 14222/u,
  });
  expect(within(search).getByText("1 new")).toBeVisible();
  const fresh = within(search).getByRole("link", { name: "Sous chef" });
  expect(
    within(fresh.closest("li")!).getByRole("img", {
      name: "New since you looked",
    }),
  ).toBeInTheDocument();
  const older = within(search).getByRole("link", { name: "Line cook" });
  expect(
    within(older.closest("li")!).queryByRole("img", {
      name: "New since you looked",
    }),
  ).toBeNull();
});

it("takes a match off for good with “not for me”", async () => {
  const api = fakeApi();
  signedIn(api);
  await userEvent.click(
    await screen.findByRole("button", { name: "Not for me: Sous chef" }),
  );
  expect(api.change).toHaveBeenCalledWith({
    action: "hide",
    key: "organization:allentown\u001fsous",
  });
  expect(screen.queryByRole("link", { name: "Sous chef" })).toBeNull();
});

it("asks once whether they applied, and moves the answer to Applied", async () => {
  const api = fakeApi();
  signedIn(api);
  const ask = await screen.findByRole("region", { name: "Did you apply?" });
  expect(
    within(ask).getByText(
      /Amherst Clinic · you opened its apply link yesterday/u,
    ),
  ).toBeVisible();
  await userEvent.click(within(ask).getByRole("button", { name: "I applied" }));
  expect(api.change).toHaveBeenCalledWith({
    action: "answer",
    jobId: "desk",
    answer: "applied",
  });
  expect(screen.queryByRole("region", { name: "Did you apply?" })).toBeNull();
  const applied = screen.getByRole("region", { name: /^Applied/u });
  expect(
    within(applied).getByRole("link", { name: "Medical receptionist" }),
  ).toBeVisible();
});

it("says what each employer's listing shows now, never a guess", async () => {
  signedIn(fakeApi());
  const applied = await screen.findByRole("region", { name: /^Applied/u });
  expect(within(applied).getByText("Reposted Dec 8")).toBeVisible();
  expect(within(applied).getByText("Pay now posted: $17.50/hr")).toBeVisible();
});

it("says where each applied listing was read, and keeps the person's own marks", async () => {
  const api = fakeApi();
  signedIn(api);
  const row = (await screen.findAllByText("Line cook"))
    .map((node) => node.closest<HTMLElement>("li[data-applied]"))
    .find((node) => node !== null);
  expect(row).toBeTruthy();
  const cook = within(row as HTMLElement);
  expect(
    cook.getByText("On hertel.example · checked today"),
  ).toBeInTheDocument();

  const heard = cook.getByRole("button", { name: "Heard back" });
  expect(heard).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(heard);
  expect(api.change).toHaveBeenCalledWith({
    action: "mark",
    jobId: "cook",
    mark: "heard-back",
  });
  expect(heard).toHaveAttribute("aria-pressed", "true");

  await userEvent.click(cook.getByRole("button", { name: "Close Line cook" }));
  expect(api.change).toHaveBeenCalledWith({
    action: "mark",
    jobId: "cook",
    mark: "closed",
  });
  expect(
    [...document.querySelectorAll("li[data-applied]")].some((node) =>
      node.textContent.includes("Line cook"),
    ),
  ).toBe(false);
});
