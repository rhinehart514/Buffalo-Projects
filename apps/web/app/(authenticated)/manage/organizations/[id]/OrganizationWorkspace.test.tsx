import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { organizationRecordFixture } from "@/organizations/testFixtures";
import { OrganizationWorkspace } from "./OrganizationWorkspace";
import { organizationRequest } from "./organizationRequest";
import { LazyMotion, domAnimation } from "motion/react";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
vi.mock("@/components/workspace/useWorkspaceScroll", () => ({
  useWorkspaceScroll: vi.fn(),
}));
const push = vi.fn();
let sectionQuery = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(sectionQuery),
  usePathname: () =>
    `/manage/organizations/${encodeURIComponent(organization.id)}`,
}));
vi.mock("./organizationRequest", () => ({ organizationRequest: vi.fn() }));
vi.mock("@/components/workspace/ManagedResources", () => ({
  useManagedResources: () => ({
    resources: [
      {
        type: "organization",
        id: "second",
        name: "Second organization",
        href: "/manage/organizations/second",
      },
    ],
  }),
  emitManagedResourcesChanged: vi.fn(),
}));
const organization = organizationRecordFixture({ revision: 1 });
function workspace(role = "owner") {
  return render(
    <LazyMotion features={domAnimation}>
      <WorkspaceShell>
        <OrganizationWorkspace
          organization={organization}
          role={role}
          permissions={
            role === "owner" ? ["read", "edit-authored-fields"] : ["read"]
          }
          projection={null}
          sources={[]}
          onChanged={vi.fn()}
        >
          <p>Existing information editor</p>
        </OrganizationWorkspace>
      </WorkspaceShell>
    </LazyMotion>,
  );
}
beforeEach(() => {
  sectionQuery = "";
  vi.clearAllMocks();
  vi.mocked(organizationRequest).mockImplementation(async (_id, path) =>
    path === "offerings"
      ? { offerings: [] }
      : path === "engagements"
        ? { engagements: [] }
        : { members: [] },
  );
});
describe("organization workspace", () => {
  it("opens the organization section from a Home decision link", async () => {
    sectionQuery = "section=Projects";
    workspace();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Projects", exact: true }),
      ).toHaveAttribute("aria-current", "page"),
    );
    expect(await screen.findByText(/No projects yet/)).toBeVisible();
  });
  it("starts with the work and switches organizations explicitly", async () => {
    workspace();
    await waitFor(() =>
      expect(screen.getAllByText("0", { selector: "dd" })).toHaveLength(3),
    );
    expect(
      screen.getByRole("link", { name: "Buffalo Projects for organizations" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("navigation", { name: "Organization workspace" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Overview", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("heading", { name: "Your offerings" }),
    ).toBeVisible();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Switch organization" }),
      "second",
    );
    expect(push).toHaveBeenCalledWith("/manage/organizations/second");
  });
  it("keeps draft input when visiting another section", async () => {
    workspace();
    await waitFor(() => expect(organizationRequest).toHaveBeenCalledTimes(2));
    await userEvent.click(
      screen.getByRole("button", { name: "Briefs & offerings", exact: true }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Add an offering" }),
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "What are you offering?" }),
      "A workshop in progress",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Information", exact: true }),
    );
    expect(screen.getByText("Existing information editor")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Briefs & offerings", exact: true }),
    );
    expect(
      screen.getByRole("textbox", { name: "What are you offering?" }),
    ).toHaveValue("A workshop in progress");
  });
  it("does not offer editing to viewers", async () => {
    workspace("viewer");
    await waitFor(() => expect(organizationRequest).toHaveBeenCalledTimes(2));
    await userEvent.click(
      screen.getByRole("button", { name: "Briefs & offerings", exact: true }),
    );
    expect(
      screen.queryByRole("button", { name: "Add an offering" }),
    ).not.toBeInTheDocument();
  });
  it("shows failed reads as errors instead of zero activity", async () => {
    vi.mocked(organizationRequest).mockRejectedValue(
      new Error("Connection unavailable"),
    );
    workspace();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Connection unavailable",
    );
    expect(screen.queryByText("0", { selector: "dd" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Retry workspace" }),
    ).toBeVisible();
  });
});

// SAFETY: The request mock serves only the offerings response in these cases; it does not implement arbitrary endpoint types.
const emptyOfferingsResponse = { offerings: [] } as never;

describe("independent team loading", () => {
  it("loads offerings and information when the team requires email verification", async () => {
    vi.mocked(organizationRequest).mockImplementation(async (_id, path) => {
      if (path === "team") {
        throw new ClientRequestError(
          "Verify your email before managing organization access.",
          403,
        );
      }
      return emptyOfferingsResponse;
    });
    workspace("viewer");
    await waitFor(() =>
      expect(screen.getAllByText("0", { selector: "dd" })).toHaveLength(3),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Information", exact: true }),
    );
    expect(screen.getByText("Existing information editor")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Team", exact: true }),
    );
    expect(
      screen.getByText("Verify your email to see the team."),
    ).toBeVisible();
    expect(
      screen.queryByRole("textbox", { name: /email/i }),
    ).not.toBeInTheDocument();
  });
  it("shows offerings while the independent team request is still loading", async () => {
    vi.mocked(organizationRequest).mockImplementation((_id, path) =>
      path === "team"
        ? new Promise(() => {})
        : Promise.resolve(emptyOfferingsResponse),
    );
    workspace();
    await waitFor(() =>
      expect(screen.getAllByText("0", { selector: "dd" })).toHaveLength(3),
    );
  });
  it("keeps other sections usable after a team service error", async () => {
    vi.mocked(organizationRequest).mockImplementation(async (_id, path) => {
      if (path === "team") {
        throw new Error("Team service unavailable");
      }
      return emptyOfferingsResponse;
    });
    workspace();
    await waitFor(() =>
      expect(screen.getAllByText("0", { selector: "dd" })).toHaveLength(3),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Team", exact: true }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Team service unavailable",
    );
    expect(screen.getByRole("button", { name: "Retry team" })).toBeVisible();
  });
});
