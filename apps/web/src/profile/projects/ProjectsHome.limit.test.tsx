import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Around } from "./around";
import { ProjectsHome } from "./ProjectsHome";

import { PROJECTS } from "@/profile/ownerData";
import * as ownerClient from "@/profile/public/record/ownerClient";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads, writeOwner } from "@/stores/ownerReads";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";
import { weekApi } from "@/week/weekApi";

const never = () => new Promise<never>(() => undefined);
const around: Around = {
  night: {
    date: "2026-12-29",
    day: "Tuesday, December 29",
    phase: "ahead",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesday-nights",
  },
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: null,
};

beforeEach(() => {
  vi.spyOn(ownerClient, "ownerToken").mockImplementation(never);
  vi.spyOn(weekApi, "wants").mockImplementation(never);
  useAuthStore.setState({
    user: {
      uid: "ana",
      email: null,
      displayName: null,
      photoURL: null,
      emailVerified: true,
    },
    initialized: true,
  });
});
afterEach(() =>
  act(() => {
    useAuthStore.setState({ user: null });
    forgetOwnerReads();
  }),
);

function open(stopsAt: number | null) {
  writeOwner("ana", PROJECTS, {
    handle: "ana",
    name: "Ana",
    projects: [],
    stopsAt,
  });
  render(
    <NextRouterFrame pathname="/projects" router={recordingRouter()}>
      <ProjectsHome
        start=""
        keep=""
        add=""
        today="2026-12-24"
        around={around}
      />
    </NextRouterFrame>,
  );
}

it("says so when it can't show every project", () => {
  open(200);
  expect(
    screen.getByText(/Only 200 of your projects show here/u),
  ).toBeVisible();
});

it("says nothing when it shows them all", () => {
  open(null);
  expect(screen.queryByText(/of your projects show here/u)).toBeNull();
});
