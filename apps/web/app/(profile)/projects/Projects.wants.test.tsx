import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Projects } from "./ProjectsDoor";

import type { Around } from "@/profile/projects/around";
import { weekApi } from "@/profile/week/weekApi";
import { useAuthStore } from "@/stores/authStore";

const around: Around = {
  night: {
    date: "2026-12-22",
    day: "Tuesday, December 22",
    phase: "upcoming",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesday-nights",
  },
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: 1200,
};

it("adds what the link wants to what they saved before, so keeping drops neither", async () => {
  const before = useAuthStore.getState();
  useAuthStore.setState({
    user: { uid: "ada" } as NonNullable<typeof before.user>,
    initialized: true,
  });
  vi.spyOn(weekApi, "wants").mockResolvedValue(["mentors", "jobs"]);
  render(
    <Projects
      hinted
      bring={[]}
      idea="A delivery app for Buffalo bakeries"
      heading={null}
      facts={{}}
      wants={["funding"]}
      // Something picked on the way in keeps the door behind the start.
      picks={[
        {
          path: "/funding/soon",
          kind: "funding",
          title: "Soon Grant",
          organization: "Fixture Fund",
          date: null,
          detail: null,
        },
      ]}
      today="2026-12-16"
      around={around}
    />,
  );
  // Funding came from the link, the openings from what they saved.
  expect(
    await screen.findByText("Openings across Western New York"),
  ).toBeInTheDocument();
  expect(screen.getByText(/It decides \d+ more/u)).toBeInTheDocument();
  useAuthStore.setState(before, true);
});

it("opens the start for a visitor with no session, whose auth is never read", async () => {
  useAuthStore.setState({ user: null, initialized: false });
  render(
    <Projects
      hinted={false}
      bring={[]}
      idea="A delivery app for Buffalo bakeries"
      heading={null}
      facts={{}}
      today="2026-12-16"
      around={around}
    />,
  );
  expect(
    await screen.findByRole("link", { name: "Keep with GitHub" }),
  ).toBeInTheDocument();
});
