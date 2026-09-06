import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";
import {
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizations/testFixtures";
import type {
  OrganizationRecordV1,
  OrganizationSourceConnectionV1,
} from "@/organizations/contracts";

import { OrganizationSourceConnections } from "./OrganizationSourceConnections";

const organization = organizationRecordFixture({
  id: "organization:source-test",
  revision: 2,
});
const source = organizationSourceFixture({
  organizationId: organization.id,
  sourceId: "source:operator-site",
});

interface SourceMutationResponse {
  readonly organization: OrganizationRecordV1;
  readonly source: OrganizationSourceConnectionV1;
}

function response(body: SourceMutationResponse): Response {
  return Response.json(body, { status: 200 });
}

describe("Organization source connections", () => {
  beforeEach(() => {
    mockAuth.currentUser = {
      ...mockUser,
      getIdToken: vi.fn(async () => "source-token"),
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    mockAuth.currentUser = mockUser;
  });

  it("connects a source through the managed mutation and returns the new revision", async () => {
    const updatedOrganization = { ...organization, revision: 3 };
    const fetchMock = vi.fn().mockResolvedValue(
      response({ organization: updatedOrganization, source }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onChanged = vi.fn();

    render(
      <OrganizationSourceConnections
        organizationId={organization.id}
        revision={organization.revision}
        initialSources={[]}
        canConnect
        onChanged={onChanged}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Connect a source" }));
    await user.type(
      screen.getByRole("textbox", { name: "Source identifier" }),
      source.sourceId,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Canonical source URL" }),
      source.canonicalUrl,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Source owner" }),
      source.sourceOwnerName,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Acquisition method" }),
      source.acquisitionMethod,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Rights and attribution" }),
      source.rights,
    );
    await user.click(
      screen.getByRole("button", { name: "Save source connection" }),
    );

    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(updatedOrganization));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/manage/organizations/organization%3Asource-test/sources",
      expect.objectContaining({ method: "POST" }),
    );
    expect(screen.getByText("Source owner")).toBeInTheDocument();
  });

  it("shows source history without offering controls to a role that cannot connect", () => {
    render(
      <OrganizationSourceConnections
        organizationId={organization.id}
        revision={organization.revision}
        initialSources={[source]}
        canConnect={false}
        onChanged={() => undefined}
      />,
    );

    expect(screen.queryByRole("button", { name: "Connect a source" })).toBeNull();
    expect(screen.getByText("Source owner")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  });
});
