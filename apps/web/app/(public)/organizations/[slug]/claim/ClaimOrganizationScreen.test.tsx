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

  it("routes a signed-out requester through private account creation", async () => {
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
      await screen.findByRole("link", { name: "Create private account" }),
    ).toHaveAttribute(
      "href",
      "/signup?redirect=%2Forganizations%2Ftest-organization%2Fclaim",
    );
    expect(screen.getByText(/does not create a public profile/i)).toBeVisible();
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
      await screen.findByLabelText("Your connection to the organization"),
      "I maintain the official Organization site.",
    );
    await user.type(
      screen.getByLabelText("Authoritative page (optional)"),
      "https://example.org/team",
    );
    await user.click(
      screen.getByRole("button", { name: "Ask to keep this page" }),
    );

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
      await screen.findByText(/No Organization access was granted/i),
    ).toBeVisible();
    expect(
      screen.getByText(/Public stewardship now shows pending/i),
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
        name: "Stewardship was not granted.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Ask to keep this page" }),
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
        name: "This record is not accepting another request.",
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Ask to keep this page" }),
    ).not.toBeInTheDocument();
  });
});
