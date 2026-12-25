import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TeamPanel } from "./TeamPanel";

const team = {
  id: "t1",
  name: "Potters",
  createdAt: "2026-12-14T00:00:00.000Z",
  organizationId: null,
  role: "member",
};
const step = (id: string, ask: string, to: string) => ({
  id,
  ask,
  to,
  projectName: "Kiln",
});

/** Each team address and what it answers; anything else is refused. */
function answers(open: { status: number; body: string }) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const { pathname } = new URL(
        input instanceof Request ? input.url : String(input),
        "https://buffaloprojects.com",
      );
      if (pathname === "/api/teams") {
        return Response.json({ teams: [team] });
      }
      if (pathname === "/api/teams/t1") {
        return Response.json({ people: [], rows: [] });
      }
      if (pathname === "/api/teams/t1/changes") {
        return new Response(open.body, {
          status: open.status,
          headers: { "content-type": "application/json" },
        });
      }
      return Response.json({ error: "No" }, { status: 404 });
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

it("lists who has which next step still open, oldest check-in first, and no other handoff", async () => {
  answers({
    status: 200,
    body: JSON.stringify({
      open: [
        {
          ...step("h1", "Glaze the mugs", "Bo"),
          checkIn: { on: "2026-12-22", by: "2026-12-29", accepted: true },
        },
        {
          ...step("h2", "Fire the kiln", "Ana"),
          checkIn: { on: "2026-12-15", accepted: true },
        },
        {
          ...step("h3", "Only suggested", "Ana"),
          checkIn: { on: "2026-12-08", accepted: false },
        },
        step("h4", "An ordinary handoff", "Bo"),
      ],
    }),
  });
  render(<TeamPanel projects={[]} />);
  const list = await screen.findByRole("list", {
    name: "Next steps still open",
  });
  expect(
    within(list)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    "Fire the kilnAna · Kiln · said Dec 15",
    "Glaze the mugsBo · Kiln · said Dec 22 · by Dec 29",
  ]);
  expect(
    within(list).getByRole("link", { name: "Glaze the mugs" }),
  ).toHaveAttribute("href", "/h/h1");
});

it("says so when they didn't load, and keeps the rest of the team", async () => {
  answers({ status: 500, body: JSON.stringify({ error: "Try later" }) });
  render(<TeamPanel projects={[]} />);
  expect(
    await screen.findByText(/Next steps didn’t load/u),
  ).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Potters" })).toBeInTheDocument();
});
