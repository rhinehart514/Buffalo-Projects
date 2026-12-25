import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Projects } from "./ProjectsDoor";

import type { Want } from "@/builders/wants";
import type { Around } from "@/profile/projects/around";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";
import { weekApi } from "@/week/weekApi";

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

it("never offers the last person's wants to whoever signs in next", async () => {
  const signIn = (uid: string) =>
    act(() =>
      useAuthStore.setState({
        user: {
          uid,
          email: null,
          displayName: null,
          photoURL: null,
          emailVerified: true,
        },
        initialized: true,
      }),
    );
  let saved: Want[] = ["jobs"];
  vi.spyOn(weekApi, "wants").mockImplementation(async () => saved);
  signIn("ada");
  render(
    <NextRouterFrame pathname="/projects" router={recordingRouter()}>
      <Projects
        hinted
        bring={[]}
        idea="A delivery app for Buffalo bakeries"
        heading={null}
        facts={{}}
        start=""
        keep=""
        add=""
        today="2026-12-16"
        around={around}
      />
    </NextRouterFrame>,
  );
  expect(
    await screen.findByText("Openings across Western New York"),
  ).toBeInTheDocument();
  saved = ["mentors"];
  signIn("bo");
  await act(async () => undefined);
  expect(screen.queryByText("Openings across Western New York")).toBeNull();
});
