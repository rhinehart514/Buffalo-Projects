import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuth } from "@/test/setup/firebase-mocks";
import { useAuthStore } from "@/stores/authStore";
import type { User } from "@/types/domain";
import type {
  OrganizationPublicProjectionV1,
  OrganizationRecordV1,
} from "@/organizations/contracts";

import { OrganizationManagementScreen } from "./screen";

const originalFetch = globalThis.fetch;

const organization: OrganizationRecordV1 = {
  schemaVersion: 1,
  id: "organization:example",
  slug: "example-organization",
  displayName: "Example Organization",
  aliases: ["Example Org"],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "stewarded",
  canonicalWebsite: "https://example.org",
  authoredDescription: "A source-backed local organization.",
  authoredLinks: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revision: 4,
};

const projection: OrganizationPublicProjectionV1 = {
  schemaVersion: 1,
  projectionVersion: "1.0.0",
  generatedAt: "2026-09-01T00:00:00.000Z",
  organization: {
    id: organization.id,
    slug: organization.slug,
    displayName: organization.displayName,
    aliases: organization.aliases,
    identityState: organization.identityState,
    lifecycle: organization.lifecycle,
    stewardship: organization.stewardship,
    canonicalWebsite: organization.canonicalWebsite,
    authoredDescription: organization.authoredDescription,
    authoredLinks: organization.authoredLinks,
    revision: organization.revision,
  },
  jobs: [
    {
      recordType: "jobs.opening",
      recordId: "job:one",
      title: "Builder",
      href: "/jobs/job:one",
      locationLabel: "Buffalo, NY",
      sourceId: "source:jobs",
      sourceUrl: "https://jobs.example.org/builder",
      observedAt: "2026-08-30T00:00:00.000Z",
    },
  ],
  events: [
    {
      recordType: "events.event",
      recordId: "event:one",
      name: "Open house",
      href: "/events/event:one",
      occurrenceDates: ["2026-09-10"],
      venueLabel: "Downtown Buffalo",
      sourceId: "source:events",
      sourceUrl: "https://events.example.org/open-house",
      observedAt: "2026-08-30T00:00:00.000Z",
    },
  ],
  sources: [
    {
      sourceId: "source:organization",
      ownerName: "Example source",
      canonicalUrl: "https://example.org/about",
      observedAt: "2026-08-30T00:00:00.000Z",
      status: "connected",
    },
  ],
  observedLocations: ["Buffalo, NY"],
  corrections: {
    href: "/organizations/example-organization/corrections",
    note: "Source-backed correction path",
  },
};

const managed = {
  ok: true as const,
  organization,
  role: "owner" as const,
  permissions: ["edit", "preview", "export"] as const,
};

const signedInUser: User = {
  uid: "person:example",
  email: "person@example.org",
  displayName: "Example Builder",
  photoURL: null,
  emailVerified: true,
};

function response<T>(body: T, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "content-type": "application/json" },
  });
}

function setAuth(signedIn: boolean): void {
  useAuthStore.setState({
    user: signedIn ? signedInUser : null,
    loading: false,
    initialized: true,
  });
  mockAuth.currentUser = signedIn
    ? { getIdToken: vi.fn(async () => "organization-token") }
    : null;
}

function stubFetch(
  implementation: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>,
) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function publicUrl(): string {
  return "/api/organizations/organization%3Aexample";
}

function manageUrl(): string {
  return "/api/manage/organizations/organization%3Aexample";
}

describe("Organization management screen", () => {
  beforeEach(() => {
    setAuth(false);
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", originalFetch);
    mockAuth.currentUser = null;
  });

  it("keeps the loading shell visible until auth initialization completes", () => {
    useAuthStore.setState({ initialized: false, loading: true });
    const fetchMock = vi.mocked(global.fetch);

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      screen.getByText("Loading the public record and your authority."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads an authorized record with one live public record and owner controls", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input) => {
      const url = String(input);
      if (url === publicUrl()) {
        return response(projection);
      }
      if (url === manageUrl()) {
        return response(managed);
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      await screen.findAllByRole("heading", { name: "Example Organization" }),
    ).not.toHaveLength(0);
    expect(screen.getByText("Live public record")).toBeInTheDocument();
    expect(screen.getByText("Example source ↗")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Authored Organization fields" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download private export" }),
    ).toBeEnabled();
    expect(
      screen.queryByText("Embed configuration unavailable"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Public preview")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("requires an exact preview before publishing authored fields", async () => {
    setAuth(true);
    const updatedOrganization: OrganizationRecordV1 = {
      ...organization,
      displayName: "Buffalo Example Organization",
      revision: 5,
    };
    const updatedProjection: OrganizationPublicProjectionV1 = {
      ...projection,
      organization: {
        ...projection.organization,
        displayName: updatedOrganization.displayName,
        revision: updatedOrganization.revision,
      },
    };
    const fetchMock = stubFetch(async (input, init) => {
      const url = String(input);
      if (url === publicUrl()) {
        return response(projection);
      }
      if (url === `${manageUrl()}/preview` && init?.method === "POST") {
        return response({ projection: updatedProjection });
      }
      if (url === `${manageUrl()}/publish` && init?.method === "POST") {
        return response({
          organization: updatedOrganization,
          projection: updatedProjection,
        });
      }
      if (url === manageUrl()) {
        return response(managed);
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);
    const user = userEvent.setup();
    const displayName = await screen.findByRole("textbox", {
      name: "Display name",
    });

    await user.clear(displayName);
    await user.type(displayName, updatedOrganization.displayName);
    expect(
      screen.getByRole("button", { name: "Publish reviewed revision" }),
    ).toBeDisabled();
    await user.click(
      screen.getByRole("button", { name: "Preview public revision" }),
    );

    expect(await screen.findByText("Exact draft projection")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Publish reviewed revision" }),
    ).toBeEnabled();
    await user.click(
      screen.getByRole("button", { name: "Publish reviewed revision" }),
    );

    expect(
      await screen.findByText(
        "Public revision saved. The live record now reflects it.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(updatedOrganization.displayName),
    ).not.toHaveLength(0);
    const publishCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === `${manageUrl()}/publish` && init?.method === "POST",
    );
    expect(publishCall?.[1]?.body).toBeDefined();
    expect(JSON.parse(String(publishCall?.[1]?.body))).toMatchObject({
      expectedRevision: organization.revision,
      displayName: updatedOrganization.displayName,
    });
  });

  it("redirects a non-manager to the canonical stewardship status route", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input) => {
      const url = String(input);
      if (url === publicUrl()) {
        return response(projection);
      }
      if (url === manageUrl()) {
        return response({ error: "Organization is unavailable" }, 404);
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    const redirect = vi.fn();

    render(
      <OrganizationManagementScreen
        organizationId={organization.id}
        onAccessRedirect={redirect}
      />,
    );

    await waitFor(() =>
      expect(redirect).toHaveBeenCalledWith(
        "/organizations/example-organization/claim",
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Opening stewardship status." }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps export secondary and owner-gated for a steward", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input) => {
      const url = String(input);
      if (url === publicUrl()) {
        return response(projection);
      }
      if (url === manageUrl()) {
        return response({
          ...managed,
          role: "steward",
          permissions: ["edit", "preview"],
        });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);
    expect(
      await screen.findByRole("button", { name: "Owner export only" }),
    ).toBeDisabled();
    expect(screen.getByText("Data and portability")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Review public projection" }),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports session expiry and stale-save conflicts without losing the form", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input, init) => {
      const url = String(input);
      if (url === publicUrl()) {
        return response(projection);
      }
      if (url === `${manageUrl()}/preview` && init?.method === "POST") {
        return response({ error: "The Organization changed elsewhere." }, 409);
      }
      if (url === manageUrl()) {
        return response(managed);
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);
    const user = userEvent.setup();
    await screen.findByRole("textbox", { name: "Display name" });

    mockAuth.currentUser = null;
    await user.click(
      screen.getByRole("button", { name: "Preview public revision" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your session has expired. Sign in again.",
    );

    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "organization-token"),
    };
    await user.click(
      screen.getByRole("button", { name: "Preview public revision" }),
    );
    expect(
      await screen.findByText(/This Organization changed elsewhere/),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("redirects an unauthenticated viewer without exposing management controls", async () => {
    const fetchMock = stubFetch(async (input) => {
      if (String(input) === publicUrl()) {
        return response(projection);
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });

    const redirect = vi.fn();
    render(
      <OrganizationManagementScreen
        organizationId={organization.id}
        onAccessRedirect={redirect}
      />,
    );

    await waitFor(() =>
      expect(redirect).toHaveBeenCalledWith(
        "/organizations/example-organization/claim",
      ),
    );
    expect(
      screen.queryByRole("button", { name: "Preview public revision" }),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps authorized private management available when the public read fails", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input) => {
      if (String(input) === manageUrl()) {
        return response(managed);
      }
      if (String(input) === publicUrl()) {
        return response(
          { error: "Public record is temporarily unavailable" },
          503,
        );
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      await screen.findByRole("heading", {
        name: "Authored Organization fields",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "This Organization remains manageable.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Could not load Organization stewardship",
      }),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("opens an inactive Organization for its grant holder without inventing a public projection", async () => {
    setAuth(true);
    const inactiveOrganization = {
      ...organization,
      lifecycle: "inactive" as const,
    };
    const fetchMock = stubFetch(async (input) => {
      if (String(input) === manageUrl()) {
        return response({ ...managed, organization: inactiveOrganization });
      }
      if (String(input) === publicUrl()) {
        return response({ error: "Organization not found" }, 404);
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      await screen.findByRole("heading", {
        name: "Authored Organization fields",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Preview public revision" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/private record remains manageable/i),
    ).toBeVisible();
    expect(screen.queryByText("Live public record")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows missing only when neither management nor public state is reachable", async () => {
    setAuth(true);
    const fetchMock = stubFetch(async (input) => {
      if (String(input) === manageUrl()) {
        return response({ error: "Organization not found" }, 404);
      }
      if (String(input) === publicUrl()) {
        return response({ error: "Organization not found" }, 404);
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      await screen.findByRole("heading", {
        name: "Organization record unavailable",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to management" }),
    ).toHaveAttribute("href", "/manage");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
