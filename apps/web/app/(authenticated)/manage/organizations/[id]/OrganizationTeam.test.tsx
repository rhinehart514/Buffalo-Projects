import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrganizationTeam } from "./OrganizationTeam";

import { organizationRecordFixture } from "@/organizations/testFixtures";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";

const organization = organizationRecordFixture({ revision: 1 });
const invitation = {
  id: "invitation-new",
  invitedAddress: "colleague@example.org",
  intendedRole: "steward",
  state: "pending",
  expiresAt: "2026-10-14T12:00:00.000Z",
};
const team = { organization, members: [], invitations: [], canManage: true };
const result = { invitation, token: "test-token" };

beforeEach(() => {
  mockAuth.currentUser = {
    ...mockUser,
    getIdToken: vi.fn(async () => "test-auth-token"),
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  mockAuth.currentUser = mockUser;
});

describe("Organization team invitation UI", () => {
  it.each(["sent", "failed", "not_configured"] as const)(
    "shows delivery %s and always keeps a copyable link",
    async (emailDelivery) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(Response.json(team))
        .mockResolvedValueOnce(Response.json({ ...result, emailDelivery }))
        .mockResolvedValueOnce(
          Response.json({
            ...team,
            organization: { ...organization, revision: 2 },
            invitations: [invitation],
          }),
        );
      vi.stubGlobal("fetch", fetchMock);
      const user = userEvent.setup();
      const onChanged = vi.fn();
      render(<OrganizationTeam id={organization.id} onChanged={onChanged} />);
      await user.type(
        await screen.findByRole("textbox", { name: "Email" }),
        invitation.invitedAddress,
      );
      await user.click(screen.getByRole("button", { name: "Send invitation" }));
      expect(
        await screen.findByText(
          emailDelivery === "sent"
            ? `Invite emailed to ${invitation.invitedAddress}`
            : "Couldn’t email it — copy the link below",
        ),
      ).toBeInTheDocument();
      const link = screen.getByRole("textbox", { name: "Invitation link" });
      const expected = `${window.location.origin}/manage/organizations/organization%3Aone/invitation?invitation=invitation-new#test-token`;
      expect(link).toHaveValue(expected);
      await user.click(
        screen.getByRole("button", { name: "Copy invitation link" }),
      );
      expect(await navigator.clipboard.readText()).toBe(expected);
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        "/api/manage/organizations/organization%3Aone/team",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            action: "invite",
            email: invitation.invitedAddress,
            role: "steward",
            expectedRevision: 1,
          }),
        }),
      );
      await waitFor(() =>
        expect(onChanged).toHaveBeenCalledWith(
          expect.objectContaining({ revision: 2 }),
        ),
      );
    },
  );

  it("resends a pending invitation in one request and offers the replacement link", async () => {
    const original = { ...invitation, id: "invitation-old" };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ ...team, invitations: [original] }),
      )
      .mockResolvedValueOnce(
        Response.json({ ...result, emailDelivery: "sent" }),
      )
      .mockResolvedValueOnce(
        Response.json({
          ...team,
          organization: { ...organization, revision: 2 },
          invitations: [invitation, { ...original, state: "revoked" }],
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<OrganizationTeam id={organization.id} onChanged={vi.fn()} />);
    await user.click(
      await screen.findByRole("button", { name: "Resend email" }),
    );
    expect(
      await screen.findByText(`Invite emailed to ${invitation.invitedAddress}`),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/manage/organizations/organization%3Aone/team",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          action: "resend-invitation",
          invitationId: original.id,
          expectedRevision: 1,
        }),
      }),
    );
    expect(
      screen.getByRole("textbox", { name: "Invitation link" }),
    ).toHaveValue(
      `${window.location.origin}/manage/organizations/organization%3Aone/invitation?invitation=invitation-new#test-token`,
    );
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Resend email" }),
      ).toHaveLength(1),
    );
    expect(
      screen.getByText("Resending creates a new link and cancels the old one."),
    ).toBeInTheDocument();
  });

  it("shows a resend error and leaves the pending invitation available", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ ...team, invitations: [invitation] }),
        )
        .mockResolvedValueOnce(
          Response.json(
            { error: "Too many invitations. Try again later." },
            { status: 429 },
          ),
        ),
    );
    const user = userEvent.setup();
    render(<OrganizationTeam id={organization.id} onChanged={vi.fn()} />);
    await user.click(
      await screen.findByRole("button", { name: "Resend email" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many invitations. Try again later.",
    );
    expect(screen.getByRole("button", { name: "Resend email" })).toBeEnabled();
    expect(
      screen.queryByRole("textbox", { name: "Invitation link" }),
    ).toBeNull();
  });

  it("offers no resend for expired, accepted or revoked invitations", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          ...team,
          invitations: ["expired", "accepted", "revoked"].map((state) => ({
            ...invitation,
            id: state,
            state,
          })),
        }),
      ),
    );
    render(<OrganizationTeam id={organization.id} onChanged={vi.fn()} />);
    await screen.findByRole("textbox", { name: "Email" });
    expect(screen.queryByRole("button", { name: "Resend email" })).toBeNull();
  });

  it("hides invite and resend controls from nonowners", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          ...team,
          canManage: false,
          invitations: [invitation],
        }),
      ),
    );
    render(<OrganizationTeam id={organization.id} onChanged={vi.fn()} />);
    await waitFor(() =>
      expect(screen.queryByText("Loading your team…")).toBeNull(),
    );
    expect(
      screen.queryByRole("button", { name: "Send invitation" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Resend email" })).toBeNull();
  });
});
