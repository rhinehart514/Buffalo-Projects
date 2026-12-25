import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { LastCheckIn } from "./LastCheckIn";

import type { HandoffRead } from "@/projectRecord/handoffStore";

const step = (over: Partial<HandoffRead>): HandoffRead => ({
  id: "h1",
  projectId: "p1",
  projectName: "Kiln",
  ask: "Glaze the mugs",
  detail: null,
  url: null,
  needsPerson: false,
  from: { kind: "person", id: "ana" },
  to: { kind: "person", id: "ana" },
  state: "working",
  history: [],
  artifacts: [],
  consent: null,
  doneWhen: null,
  closedBy: null,
  evidence: null,
  rule: null,
  checkIn: { on: "2026-12-22", by: "2026-12-29", accepted: true },
  createdAt: "2026-12-23T01:00:00.000Z",
  updatedAt: "2026-12-23T01:00:00.000Z",
  open: true,
  stateWords: "Working",
  link: "https://buffaloprojects.com/h/h1",
  turn: "yours",
  next: "",
  closesWhen: null,
  outside: false,
  ...over,
});

it("shows nothing before a first check-in", () => {
  const { container } = render(<LastCheckIn steps={[]} />);
  expect(container).toBeEmptyDOMElement();
});

it("reads each step back with what happened to it", () => {
  render(
    <LastCheckIn
      steps={[
        step({}),
        step({
          id: "h2",
          ask: "Fix the login",
          state: "completed",
          turn: "done",
          closedBy: "evidence",
          evidence: {
            eventId: "e1",
            sourceId: "s1",
            title: "Fix login (#12)",
            url: "https://github.com/kiln/app/pull/12",
            at: "2026-12-24T12:00:00.000Z",
          },
        }),
        step({ id: "h3", ask: "Sweep up", state: "failed", turn: "done" }),
      ]}
    />,
  );
  const [open, done, dropped] = screen.getAllByRole("listitem");
  expect(within(open!).getByRole("link")).toHaveAttribute("href", "/h/h1");
  expect(open).toHaveTextContent("Kiln · said Dec 22 · by Dec 29");
  expect(open).toHaveTextContent(/Open$/u);
  expect(done).toHaveTextContent(/closed by Fix login \(#12\)Done$/u);
  expect(dropped).toHaveTextContent(/Dropped$/u);
});
