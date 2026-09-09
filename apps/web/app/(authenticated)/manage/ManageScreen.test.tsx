import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useAuthStore } from "@/stores/authStore";

import {
  ManageReadyState,
  ManageScreen,
  type ManagedResource,
  resourceCue,
} from "./ManageScreen";

const organization: ManagedResource = {
  type: "organization",
  id: "organization:arca",
  slug: "arca",
  name: "ARCA",
  role: "steward",
  lifecycle: "active",
  href: "/manage/organizations/organization%3Aarca",
  permissions: ["read", "edit-authored-fields", "publish"],
  canManage: true,
};

const space: ManagedResource = {
  type: "space",
  id: "space:469-franklin",
  slug: "469-franklin",
  name: "469 Franklin",
  role: "owner",
  lifecycle: "draft",
  href: "/manage/spaces/space%3A469-franklin",
  permissions: ["read", "edit", "publish", "manage-requests"],
  canManage: true,
};

const cohort: ManagedResource = {
  type: "cohort",
  id: "cohort:thursday-builders",
  slug: "thursday-builders",
  name: "Thursday builders",
  role: "participant",
  lifecycle: "active",
  href: "/manage/cohorts/cohort%3Athursday-builders",
  permissions: ["read-private", "manage-own-participation"],
  canManage: false,
};

const operatorConfirmation: ManagedResource = {
  type: "space",
  id: "space:operator-draft",
  slug: "operator-draft",
  name: "Operator draft",
  role: "operator steward",
  lifecycle: "draft",
  href: "/manage/spaces/space%3Aoperator-draft",
  permissions: ["read-proposed", "confirm-operator"],
  canManage: true,
};

describe("management dispatcher", () => {
  it("offers a recovery path when a direct management URL has no session", () => {
    useAuthStore.setState({ user: null, loading: false, initialized: true });

    render(<ManageScreen />);

    expect(
      screen.getByRole("heading", {
        name: "Sign in to manage Organizations, Spaces, and Cohorts",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Fmanage",
    );
    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/signup?redirect=%2Fmanage");
  });

  it("turns lifecycle and authority into one honest continuation per resource", () => {
    render(<ManageReadyState resources={[organization, space, cohort]} />);

    expect(
      screen.getByRole("heading", { name: "Your organizations and spaces" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Managed by you" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Private draft. Complete its publication checks."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /469 Franklin.*Continue draft/ }),
    ).toHaveAttribute("href", "/manage/spaces/space%3A469-franklin");
    expect(
      screen.getByText(
        "Manage offerings, keep information current, and work with your team.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Available to you" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Participant access lets you enter this Cohort without operating authority.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps the empty state to stewardship and a quiet Map exit", () => {
    render(<ManageReadyState resources={[]} />);

    const emptyState = screen
      .getByRole("heading", { name: "Nothing to manage yet" })
      .closest('[data-slot="empty-state"]');

    expect(emptyState).not.toBeNull();
    const links = within(emptyState as HTMLElement).getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveTextContent("Find your organization");
    expect(links[0]).toHaveAttribute("href", "/organizations");
    expect(links[1]).toHaveTextContent("Return to the Map");
    expect(links[1]).toHaveAttribute("href", "/");
    expect(screen.queryByText(/Browse Spaces/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/profile/i)).not.toBeInTheDocument();
  });

  it("falls back to the recorded lifecycle instead of inventing a task", () => {
    expect(
      resourceCue({ ...organization, lifecycle: "awaiting-source" }),
    ).toEqual({
      detail:
        "Awaiting Source Organization. Review its current record and your access.",
      action: "Open Organization",
    });
  });

  it("routes a proven operator steward to the pending Space relationship", () => {
    render(
      <ManageReadyState resources={[organization, operatorConfirmation]} />,
    );

    expect(
      screen.getByText(/names an Organization you steward as its operator/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /Operator draft.*Review operator request/,
      }),
    ).toHaveAttribute("href", "/manage/spaces/space%3Aoperator-draft");
  });
});
