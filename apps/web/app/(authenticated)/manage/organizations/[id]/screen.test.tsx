import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuth } from "@/test/setup/firebase-mocks";
import { useAuthStore } from "@/stores/authStore";
import type { User } from "@/domain/authUser";
import type {
  OrganizationPublicProjectionV1,
  OrganizationRecordV1,
} from "@/organizations/contracts";

import { OrganizationManagementScreen } from "./screen";

vi.mock("./OrganizationWorkspace", () => ({
  OrganizationWorkspace: ({ children }: { children: ReactNode }) => children,
}));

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
  spaces: [
    {
      displayName: "Example Workshop",
      href: "/spaces/example-workshop",
      placeLabel: "Buffalo",
      summary: "Published operator access.",
    },
  ],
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
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith("/event-sources")) {
      return Promise.resolve(Response.json({ sources: [] }));
    }
    return implementation(input, init);
  });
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

    expect(screen.getByText("Loading your organization…")).toBeInTheDocument();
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
    expect(screen.getByText("Published page")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Example Workshop/ }),
    ).toHaveAttribute("href", "/spaces/example-workshop");
    expect(screen.getByText("example.org ↗")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Organization information" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download private export" }),
    ).toBeEnabled();
    expect(
      screen.queryByText("Embed configuration unavailable"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Public preview")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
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

    expect(await screen.findByText("Preview")).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Example Workshop/ }),
    ).toHaveAttribute("href", "/spaces/example-workshop");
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
      screen.getByRole("heading", { name: "Opening your access request…" }),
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
    expect(fetchMock).toHaveBeenCalledTimes(3);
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
    expect(fetchMock).toHaveBeenCalledTimes(4);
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
    const user = userEvent.setup();
    let unavailable = true;
    const fetchMock = stubFetch(async (input) => {
      if (String(input) === manageUrl()) {
        return response(managed);
      }
      if (String(input) === publicUrl()) {
        if (!unavailable) {
          return response(projection);
        }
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
        name: "Organization information",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "This Organization remains manageable.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Couldn’t load your organization",
      }),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(
      screen.getByText(/does not mean your organization was withdrawn/),
    ).toBeVisible();
    const description = screen.getByLabelText("Description");
    await user.clear(description);
    await user.type(description, "Unsaved work stays here.");
    unavailable = false;
    await user.click(
      screen.getByRole("button", { name: "Retry public information" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Retry public information" }),
      ).not.toBeInTheDocument(),
    );
    expect(description).toHaveValue("Unsaved work stays here.");
    expect(
      screen.getByText("A source-backed local organization."),
    ).toBeVisible();
  });

  it.each([false, true])(
    "offers retry instead of claiming an Organization is missing after a public read failure (signed in: %s)",
    async (signedIn) => {
      setAuth(signedIn);
      const user = userEvent.setup();
      let unavailable = true;
      stubFetch(async (input) => {
        if (String(input) === manageUrl()) {
          return response({ error: "Organization not found" }, 404);
        }
        if (String(input) === publicUrl()) {
          return unavailable
            ? response({ error: "Temporarily unavailable" }, 503)
            : response(projection);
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
      expect(
        await screen.findByRole("button", { name: "Retry" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("heading", {
          name: "Organization record unavailable",
        }),
      ).not.toBeInTheDocument();
      expect(redirect).not.toHaveBeenCalled();
      unavailable = false;
      await user.click(screen.getByRole("button", { name: "Retry" }));
      await waitFor(() =>
        expect(redirect).toHaveBeenCalledWith(
          "/organizations/example-organization/claim",
        ),
      );
    },
  );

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
        name: "Organization information",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Preview public revision" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/private record remains manageable/i),
    ).toBeVisible();
    expect(screen.queryByText("Published page")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("previews an inactive owner draft before activating it", async () => {
    setAuth(true);
    const user = userEvent.setup();
    const inactive = { ...organization, lifecycle: "inactive" as const };
    const active = { ...organization, revision: 5 };
    const fetchMock = stubFetch(async (input, init) => {
      const url = String(input);
      if (url === `${manageUrl()}/activate` && init?.method === "POST") {
        return response({ organization: active, projection });
      }
      if (url.endsWith("/preview") && init?.method === "POST") {
        return response({ projection });
      }
      if (url === manageUrl()) {
        return response({
          ...managed,
          organization: inactive,
          permissions: ["edit", "preview", "export", "withdraw"],
        });
      }
      return response({ error: "Organization not found" }, 404);
    });

    render(<OrganizationManagementScreen organizationId={organization.id} />);

    expect(
      await screen.findByRole("button", { name: "Preview activation" }),
    ).toBeEnabled();
    await user.click(
      screen.getByRole("button", { name: "Preview activation" }),
    );
    expect(
      await screen.findByRole("button", { name: "Activate reviewed revision" }),
    ).toBeEnabled();
    await user.click(
      screen.getByRole("button", { name: "Activate reviewed revision" }),
    );

    expect(
      await screen.findByText(
        "Organization activated. The live public record is now available.",
      ),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          String(input) === `${manageUrl()}/activate` &&
          init?.method === "POST",
      ),
    ).toBe(true);
  });

  it("saves inactive Organization edits without previewing or publishing", async () => {
    setAuth(true);
    const user = userEvent.setup();
    const inactive = { ...organization, lifecycle: "inactive" as const };
    const fetchMock = stubFetch(async (input, init) => {
      if (String(input) === manageUrl() && init?.method === "PATCH") {
        return response({
          organization: {
            ...inactive,
            authoredDescription: "Private design edit",
            revision: 5,
          },
        });
      }
      if (String(input) === manageUrl()) {
        return response({ ...managed, organization: inactive });
      }
      return response({ error: "Organization not found" }, 404);
    });
    render(<OrganizationManagementScreen organizationId={organization.id} />);
    const description = await screen.findByLabelText("Description");
    await user.clear(description);
    await user.type(description, "Private design edit");
    await user.click(
      screen.getByRole("button", { name: "Save private changes" }),
    );
    expect(
      await screen.findByText(
        "Private changes saved. This Organization remains unpublished.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Publish reviewed revision" }),
    ).toBeDisabled();
    const writes = fetchMock.mock.calls.filter(
      ([, init]) => init?.method === "PATCH" || init?.method === "POST",
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]?.[0]).toBe(manageUrl());
    expect(JSON.parse(String(writes[0]?.[1]?.body))).toMatchObject({
      expectedRevision: 4,
      authoredDescription: "Private design edit",
    });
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
