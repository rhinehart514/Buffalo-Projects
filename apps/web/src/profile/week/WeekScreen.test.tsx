import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { WeekApi } from "./weekApi";
import { WeekBody } from "./WeekScreen";

import type { WeekView } from "@/week/contracts";

const NOW = Date.parse("2026-12-14T17:00:00.000Z");
const SINCE = "2026-12-11T15:00:00.000Z";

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
    save: vi.fn(async () => undefined),
    unsave: vi.fn(async () => undefined),
  };
}

function signedIn(api: WeekApi) {
  return render(
    <WeekBody
      api={api}
      uid="ana"
      ready
      onSignedOut={() => undefined}
      now={NOW}
    />,
  );
}

it("says what is new since the last look in one sentence, over the day strip", async () => {
  const api = fakeApi();
  signedIn(api);
  const lead = await screen.findAllByText(
    "1 new role for your 1 saved search since Friday. 1 thing you saved changed. 2 jobs you applied to changed at the source.",
  );
  expect(lead.some((node) => node.tagName === "P")).toBe(true);
  expect(api.look).toHaveBeenCalledOnce();
  expect(
    screen.getByRole("img", {
      name: "New matches for your saved searches: 6 in twelve weeks.",
    }),
  ).toBeInTheDocument();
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

it("takes a row off the week for good with “not for me”", async () => {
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

it("saves a job row as its employer's openings, the same Saved the map keeps", async () => {
  const api = fakeApi();
  signedIn(api);
  const [save] = await screen.findAllByRole("button", {
    name: "Save Allentown Kitchen’s openings",
  });
  await userEvent.click(save!);
  expect(api.save).toHaveBeenCalledWith("organization:allentown");
  expect(
    screen.getAllByRole("button", {
      name: "Remove Allentown Kitchen’s openings from Saved",
    })[0],
  ).toHaveAttribute("aria-pressed", "true");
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
  const applied = screen.getByRole("region", { name: /Applied/u });
  expect(
    within(applied).getByRole("link", { name: "Medical receptionist" }),
  ).toBeVisible();
});

it("says what each employer's listing shows now, never a guess", async () => {
  signedIn(fakeApi());
  const applied = await screen.findByRole("region", { name: /Applied/u });
  expect(within(applied).getByText("Reposted Dec 8")).toBeVisible();
  expect(within(applied).getByText("Pay now posted: $17.50/hr")).toBeVisible();
});

it("shows what changed on what they saved, the new fact in place", async () => {
  signedIn(fakeApi());
  const changed = await screen.findByRole("region", {
    name: "Changed on what you saved",
  });
  expect(within(changed).getByText("Thu 6 PM")).toBeVisible();
});

it("with nothing saved, says where a saved search comes from", async () => {
  signedIn(
    fakeApi(() => ({
      ...view(),
      searches: [],
      savedChanges: [],
      applications: [],
    })),
  );
  expect(await screen.findByText("Nothing saved yet")).toBeVisible();
  expect(screen.getByRole("link", { name: "Search jobs" })).toHaveAttribute(
    "href",
    "/jobs",
  );
  expect(screen.getByRole("link", { name: "Browse events" })).toHaveAttribute(
    "href",
    "/events",
  );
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
