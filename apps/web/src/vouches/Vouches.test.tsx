import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AskForVouch } from "./AskForVouch";
import { vouchVisibility, type OwnerVouchApi } from "./ownerVouchApi";
import {
  type OwnerVouch,
  type OwnerVouchLink,
  type VouchProject,
} from "@/vouches/contracts";
import { VouchesPanel } from "./VouchesPanel";

const nowMs = Date.parse("2026-10-07T12:00:00.000Z");

const projects: VouchProject[] = [
  { id: "p-public", title: "Shelter map", privacy: "public" },
  { id: "p-private", title: "Pantry bot", privacy: "private" },
];

function link(overrides: Partial<OwnerVouchLink>): OwnerVouchLink {
  return {
    id: "link-1",
    token: "tok-1",
    projectId: "p-public",
    note: null,
    createdAt: "2026-10-01T12:00:00.000Z",
    expiresAt: "2026-10-31T12:00:00.000Z",
    redeemed: false,
    revoked: false,
    ...overrides,
  };
}

function vouch(overrides: Partial<OwnerVouch>): OwnerVouch {
  return {
    id: "v-1",
    projectId: "p-public",
    status: "completed",
    completedAt: "2026-10-02T12:00:00.000Z",
    authorName: "Alex Rivera",
    authorRole: "Mentor at UB",
    relationship: "Mentor",
    contribution: "Ran the intake demo at build night.",
    outcome: null,
    text: null,
    visible: true,
    ...overrides,
  };
}

function fakeApi(overrides: Partial<OwnerVouchApi> = {}): OwnerVouchApi {
  return {
    createLink: vi.fn(async () => ({
      token: "new-token",
      url: "https://buffaloprojects.com/vouch/new-token",
      expiresAt: "2026-11-06T12:00:00.000Z",
    })),
    listLinks: vi.fn(async () => []),
    revokeLink: vi.fn(async () => undefined),
    listVouches: vi.fn(async () => []),
    listProjects: vi.fn(async () => projects),
    ...overrides,
  };
}

describe("AskForVouch", () => {
  it("creates a 30-day link for the project with the optional note and offers it to hand over", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    render(
      <AskForVouch
        projectId="p-public"
        projectTitle="Shelter map"
        isPublic
        api={api}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Ask for a vouch" }));
    expect(screen.getByLabelText("Link works for")).toHaveValue("30");
    await user.type(
      screen.getByLabelText("Note for your witness (optional)"),
      "Speak to the demo.",
    );
    await user.click(screen.getByRole("button", { name: "Create vouch link" }));

    expect(api.createLink).toHaveBeenCalledWith({
      projectId: "p-public",
      note: "Speak to the demo.",
      expiresInDays: 30,
    });
    expect(await screen.findByLabelText("Vouch link")).toHaveValue(
      `${window.location.origin}/vouch/new-token`,
    );
    expect(
      screen.getByText(/Hand your phone to someone who saw you build it/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy link" }),
    ).toBeInTheDocument();
  });

  it("creates a link without a note and keeps the form on failure", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      createLink: vi.fn(async () => {
        throw new Error("Project not found");
      }),
    });
    render(
      <AskForVouch
        projectId="p-private"
        projectTitle="Pantry bot"
        isPublic={false}
        api={api}
      />,
    );

    expect(screen.getByText(/once this project is public/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ask for a vouch" }));
    await user.click(screen.getByRole("button", { name: "Create vouch link" }));

    expect(api.createLink).toHaveBeenCalledWith({
      projectId: "p-private",
      note: "",
      expiresInDays: 30,
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Project not found",
    );
    expect(
      screen.getByRole("button", { name: "Create vouch link" }),
    ).toBeEnabled();
  });
});

describe("VouchesPanel", () => {
  it("lists received vouches with where they show, and only open links", async () => {
    const api = fakeApi({
      listVouches: vi.fn(async () => [
        vouch({ id: "shown" }),
        vouch({
          id: "private-project",
          projectId: "p-private",
          authorName: "Sam Lee",
        }),
        vouch({ id: "hidden", authorName: "Hidden Person", visible: false }),
        vouch({ id: "pending", status: "pending", authorName: null }),
      ]),
      listLinks: vi.fn(async () => [
        link({ id: "open", note: "Speak to the demo." }),
        link({ id: "used", redeemed: true }),
        link({ id: "off", revoked: true }),
        link({ id: "stale", expiresAt: "2026-10-01T00:00:00.000Z" }),
      ]),
    });
    render(<VouchesPanel api={api} nowMs={nowMs} />);

    const received = await screen.findByRole("region", {
      name: "Received (3)",
    });
    expect(within(received).getByText("Shown with Shelter map")).toBeVisible();
    expect(
      within(received).getByText("Not shown until Pantry bot is public"),
    ).toBeVisible();
    expect(
      within(received).getByText("Hidden by Buffalo Projects moderation"),
    ).toBeVisible();

    const waiting = screen.getByRole("region", {
      name: "Waiting for a witness (1)",
    });
    expect(within(waiting).getByText("Speak to the demo.")).toBeVisible();
    expect(within(waiting).getAllByRole("listitem")).toHaveLength(1);
  });

  it("turns off an open link", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      listLinks: vi.fn(async () => [link({ id: "open" })]),
    });
    render(<VouchesPanel api={api} nowMs={nowMs} />);

    await user.click(
      await screen.findByRole("button", {
        name: "Turn off the vouch link for Shelter map",
      }),
    );

    expect(api.revokeLink).toHaveBeenCalledWith("open");
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Waiting for a witness (0)" }),
      ).toBeVisible(),
    );
    expect(
      screen.getByText("Link turned off. It no longer opens."),
    ).toBeVisible();
  });

  it("offers a retry when the ledger cannot load", async () => {
    const user = userEvent.setup();
    const listVouches = vi
      .fn<OwnerVouchApi["listVouches"]>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue([vouch({})]);
    render(<VouchesPanel api={fakeApi({ listVouches })} nowMs={nowMs} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your vouches couldn’t load.",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("region", { name: "Received (1)" }),
    ).toBeVisible();
  });
});

describe("vouchVisibility", () => {
  it("treats an unscoped vouch as shown and a missing project as not shown", () => {
    expect(
      vouchVisibility({ visible: true, projectId: null }, undefined),
    ).toEqual({ shown: true, label: "Shown on your profile" });
    expect(
      vouchVisibility({ visible: true, projectId: "gone" }, undefined).shown,
    ).toBe(false);
  });
});
