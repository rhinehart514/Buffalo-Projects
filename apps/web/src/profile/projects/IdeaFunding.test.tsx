import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import type { User } from "firebase/auth";

import { projectPage } from "@/profile/public/record/__tests__/fixtures";
import * as ownerActions from "@/profile/public/record/ownerActions";
import * as ownerClient from "@/profile/public/record/ownerClient";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

import { ProjectRoom } from "./ProjectRoom";

const companyFacts = vi.spyOn(ownerActions, "companyFacts");
const changeCompanyFact = vi.spyOn(ownerActions, "changeCompanyFact");
const fundingOpenTo = vi.spyOn(ownerActions, "fundingOpenTo");
const notHere = { ok: false as const, error: "not in this test" };

const program = {
  id: "cplf",
  name: "Capital Project Loan Fund",
  organizer: "Empire State Development",
  path: "/funding/cplf",
  submitted: false,
};

beforeEach(() => {
  useAuthStore.setState({ user: { uid: "ada" } as User, initialized: true });
  vi.spyOn(ownerClient, "ownerToken").mockResolvedValue("token");
  vi.spyOn(ownerActions, "repositoryCandidates").mockResolvedValue(notHere);
  vi.spyOn(ownerActions, "readYourProjects").mockResolvedValue(notHere);
  vi.spyOn(ownerActions, "projectPeople").mockResolvedValue(notHere);
  vi.spyOn(ownerActions, "joinState").mockResolvedValue(notHere);
  vi.spyOn(ownerActions, "readYourSharing").mockResolvedValue(notHere);
  companyFacts.mockResolvedValue({
    ok: true,
    value: { rows: [], version: 1 },
  });
  vi.spyOn(ownerActions, "readWhatItShows").mockResolvedValue(notHere);
});

it("shows an idea's funding on its own page, and answers again when a fact is given there", async () => {
  fundingOpenTo
    .mockResolvedValueOnce({
      ok: true,
      value: [{ ...program, fit: null, checkFirst: [] }],
    })
    .mockResolvedValue({
      ok: true,
      value: [
        {
          ...program,
          fit: "check",
          checkFirst: ["Loans may not be used for retail facilities."],
        },
      ],
    });
  changeCompanyFact.mockResolvedValue({
    ok: true,
    value: {
      rows: [{ lineId: "l1", text: "place: buffalo-city" }],
      version: 2,
    },
  });
  const page = projectPage(true);
  render(
    <NextRouterFrame pathname="/b/ada/truckmap">
      <ProjectRoom
        page={{
          ...page,
          project: { ...page.project, stage: "idea", sources: [], lines: [] },
        }}
        owner={{ reload: vi.fn(async () => undefined) }}
      />
    </NextRouterFrame>,
  );
  const row = (
    await screen.findByRole("link", { name: "Capital Project Loan Fund" })
  ).closest("li")!;
  expect(within(row).queryByText("Check their page first")).toBeNull();

  await userEvent.click(
    screen.getByRole("button", { name: "See which fit you" }),
  );
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Based in" }),
    "buffalo-city",
  );
  await waitFor(() =>
    expect(screen.getByText("Check their page first")).toBeVisible(),
  );
  expect(
    screen.getByText("Loans may not be used for retail facilities."),
  ).toBeVisible();

  // The settings sheet doesn't ask the same facts a second time.
  await userEvent.click(
    screen.getByRole("button", { name: "Project settings" }),
  );
  expect(
    screen.getAllByRole("combobox", { name: "Based in", hidden: true }),
  ).toHaveLength(1);
});
