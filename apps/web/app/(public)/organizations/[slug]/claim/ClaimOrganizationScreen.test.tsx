import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ClaimOrganizationFlow } from "./ClaimOrganizationScreen";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  getIdToken: vi.fn(),
  initialize: vi.fn(),
}));

const organization = {
  displayName: "Test Organization",
  revision: 4,
  slug: "test-organization",
};

describe("ClaimOrganizationScreen", () => {
  beforeEach(() => {
    mocks.fetch.mockReset();
    mocks.getIdToken.mockReset().mockResolvedValue("token-1");
    mocks.initialize.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal("fetch", mocks.fetch);
  });

  it("leads a signed-out requester with the email door and says what comes after", async () => {
    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable={false}
      />,
    );

    expect(
      await screen.findByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Then you’ll say how you’re connected to Test Organization/,
      ),
    ).toBeVisible();
    expect(screen.getByText(/doesn’t make a public profile/i)).toBeVisible();
    expect(
      screen.queryByLabelText(/How you’re connected/),
    ).not.toBeInTheDocument();
  });

  it("submits a pending request without presenting access as granted", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "available" })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            status: "pending",
            message:
              "Your request is pending review. Public stewardship now shows pending. No Organization access was granted.",
          }),
          { status: 201 },
        ),
      );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );
    await user.type(
      await screen.findByLabelText("How you’re connected"),
      "I maintain the official Organization site.",
    );
    await user.type(
      screen.getByLabelText(/A page that shows it/),
      "https://example.org/team",
    );
    await user.click(screen.getByRole("button", { name: "Send claim" }));

    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(2));
    expect(mocks.fetch).toHaveBeenLastCalledWith(
      "/api/organizations/test-organization/claim",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          schemaVersion: 1,
          expectedRevision: 4,
          reason: "I maintain the official Organization site.",
          evidenceUrls: ["https://example.org/team"],
        }),
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Claim sent" }),
    ).toBeVisible();
    expect(
      screen.getByText(/Nothing changes on the page until we confirm you/),
    ).toBeVisible();
  });

  it("keeps a rejected request on the canonical status screen", async () => {
    mocks.fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          status: "rejected",
          requestId: "claim-rejected",
        }),
      ),
    );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "The claim is closed.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Send claim" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Correct a public fact" }),
    ).toHaveAttribute("href", "/organizations/test-organization#corrections");
  });

  it("does not offer a request when stewardship is unavailable", async () => {
    mocks.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, status: "unavailable" })),
    );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Someone already keeps it.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Send claim" }),
    ).not.toBeInTheDocument();
  });

  it("says what is missing in plain words and keeps the form without sending", async () => {
    const user = userEvent.setup();
    mocks.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, status: "available" })),
    );
    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );
    await user.type(
      await screen.findByLabelText(/A page that shows it/),
      "staff page",
    );
    await user.click(screen.getByRole("button", { name: "Send claim" }));
    expect(
      screen.getByText("Say how you’re connected, so we can check it."),
    ).toBeVisible();
    expect(screen.getByText(/That isn’t a full web address/)).toBeVisible();
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps what was typed when the request does not send", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "available" })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: "Claim request could not be saved" }),
          {
            status: 503,
          },
        ),
      );
    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );
    const reason = await screen.findByLabelText("How you’re connected");
    await user.type(reason, "I run the front desk.");
    await user.click(screen.getByRole("button", { name: "Send claim" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your claim didn’t send.",
    );
    expect(screen.getByLabelText("How you’re connected")).toHaveValue(
      "I run the front desk.",
    );
  });

  it("stops a signed-in person the beta hasn't let in at the beta door, not the form", async () => {
    mocks.fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ admitted: false, waiting: true, place: 3 }),
      ),
    );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen={false}
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Profiles, Teams and Organization pages are in a private beta.",
      }),
    ).toBeVisible();
    expect(mocks.fetch.mock.calls[0]?.[0]).toBe("/api/account/beta");
    expect(
      mocks.fetch.mock.calls.some(
        ([url]) => url === "/api/organizations/test-organization/claim",
      ),
    ).toBe(false);
    expect(
      screen.queryByLabelText("How you’re connected"),
    ).not.toBeInTheDocument();
  });

  it("lets an admitted person claim while the beta is closed", async () => {
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ admitted: true, waiting: false, place: null }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "available" })),
      );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen={false}
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(await screen.findByLabelText("How you’re connected")).toBeVisible();
  });

  it("lets the requester withdraw a pending claim", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "pending" })),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "withdrawn" })),
      );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        betaOpen
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Withdraw claim" }),
    );
    await user.click(screen.getByRole("button", { name: "Withdraw it" }));

    expect(
      await screen.findByRole("heading", {
        name: "Nothing changed on the page.",
      }),
    ).toBeVisible();
    expect(mocks.fetch).toHaveBeenLastCalledWith(
      "/api/organizations/test-organization/claim",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
