import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./ProjectWorkspace";
import { useAppData } from "../hooks/useAppData";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The authored surface receives route navigation through Next's client hook.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push }),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- This focused surface test supplies an already-authorized application read without exercising HTTP.
vi.mock("../hooks/useAppData", () => ({ useAppData: vi.fn() }));

const mockedUseAppData = vi.mocked(useAppData);
const project = {
  id: "project-1",
  builderId: "owner-1",
  title: "Neighborhood tool",
  description: "A private Project",
  currentAsk: "Find two pilot organizations",
  privacy: "private" as const,
  order: 0,
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  lastActiveAt: new Date("2026-08-30T12:00:00.000Z"),
};
const entry = {
  id: "entry-1",
  builderId: "owner-1",
  projectId: "project-1",
  source: "manual" as const,
  title: "Tested the first flow",
  visibility: "private" as const,
  dateKey: "2026-08-30",
  occurredAt: new Date("2026-08-30T11:00:00.000Z"),
  createdAt: new Date("2026-08-30T11:01:00.000Z"),
};

function appData(viewerId: string, collaborator = false) {
  return {
    viewState: "ready" as const,
    setViewState: vi.fn(),
    builder: {
      uid: viewerId,
      name: "Jordan Builder",
      email: "jordan@example.com",
      privacy: "private" as const,
    },
    projects: [
      collaborator
        ? { ...project, collaboratorIds: [viewerId] }
        : { ...project, builderId: viewerId },
    ],
    workEntries: [entry],
    fetchData: vi.fn(),
  };
}

describe("ProjectWorkspace authored Work surface", () => {
  beforeEach(() => {
    navigation.push.mockClear();
  });

  it("renders the Project-scoped Work projection without dead attachment or vouch controls", () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));

    render(<ProjectWorkspace projectId="project-1" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Neighborhood tool" }),
    ).toBeVisible();
    expect(screen.getByText("Tested the first flow")).toBeVisible();
    expect(screen.getByText("Current ask")).toBeVisible();
    expect(screen.queryByRole("button", { name: "File" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Screenshot" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Request vouch" })).toBeNull();
    expect(screen.queryByText("What can wait")).toBeNull();
  });

  it("renders collaborator reads without owner mutation controls", () => {
    mockedUseAppData.mockReturnValue(appData("collaborator-1", true));

    render(<ProjectWorkspace projectId="project-1" />);

    expect(
      screen.getByText(
        "You can read this Project. A Project Owner or co-owner controls changes and publication.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit project" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add to record" })).toBeNull();
  });
});
