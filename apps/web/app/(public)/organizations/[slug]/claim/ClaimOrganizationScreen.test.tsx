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
  id: "organization:test",
  domain: null,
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
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable={false}
      />,
    );

    expect(
      await screen.findByRole("button", { name: "Send link" }),
    ).toBeVisible();
    expect(
      screen.getByText(/A person checks it, usually within a day/),
    ).toBeVisible();
    expect(
      screen.queryByLabelText(/How you’re connected/),
    ).not.toBeInTheDocument();
  });

  it("hands the page over in one tap when the account's email proves it", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, status: "available", workEmail: true }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "approved" }), {
          status: 201,
        }),
      );
    render(
      <ClaimOrganizationFlow
        organization={{ ...organization, domain: "example.org" }}
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );
    await user.click(
      await screen.findByRole("button", { name: "Take over this page" }),
    );
    expect(
      await screen.findByRole("heading", { name: "You’re approved" }),
    ).toBeVisible();
    // Claiming leads on to posting a job, as this employer.
    expect(screen.getByRole("link", { name: "Post a job" })).toHaveAttribute(
      "href",
      "/employers?employer=Test%20Organization",
    );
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
    await user.click(screen.getByRole("button", { name: "Send request" }));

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
      await screen.findByRole("heading", { name: "Request sent" }),
    ).toBeVisible();
    expect(
      screen.getByText(/Nothing changes on the page until we approve it/),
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
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "The request is closed.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Send request" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Correct a public fact" }),
    ).toHaveAttribute("href", "/organizations/test-organization/corrections");
  });

  it("does not offer a request when stewardship is unavailable", async () => {
    mocks.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, status: "unavailable" })),
    );

    render(
      <ClaimOrganizationFlow
        organization={organization}
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "This page isn’t taking requests.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Send request" }),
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
    await user.click(screen.getByRole("button", { name: "Send request" }));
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
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );
    const reason = await screen.findByLabelText("How you’re connected");
    await user.type(reason, "I run the front desk.");
    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your request didn’t send.",
    );
    expect(screen.getByLabelText("How you’re connected")).toHaveValue(
      "I run the front desk.",
    );
  });

  it("withdraws a pending request in place and offers to ask again", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "pending" })),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, status: "available" })),
      );
    render(
      <ClaimOrganizationFlow
        organization={organization}
        authLoading={false}
        getToken={mocks.getIdToken}
        initialize={mocks.initialize}
        initialized
        userAvailable
      />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Withdraw request" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Request withdrawn" }),
    ).toBeVisible();
    expect(mocks.fetch).toHaveBeenLastCalledWith(
      "/api/organizations/test-organization/claim",
      expect.objectContaining({ method: "DELETE" }),
    );
    await user.click(screen.getByRole("button", { name: "Ask again" }));
    expect(screen.getByLabelText(/How you’re connected/)).toBeVisible();
  });
});
