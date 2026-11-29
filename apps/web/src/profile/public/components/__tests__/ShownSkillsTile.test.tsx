import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShownSkillsTile } from "@/profile/public/components/ShownSkillsTile";
import {
  emptyDecision,
  extractSkillEvidence,
  resolveOwnSkills,
  shownSkillsForReader,
} from "@/projects/skills";
import { entry } from "@/projects/skills/__tests__/fixtures";

const now = "2026-10-07T12:00:00Z";
const shown = resolveOwnSkills({
  evidence: extractSkillEvidence([
    entry({
      id: "board",
      projectId: "sensor",
      title: "Soldered the sensor onto the board",
      visibility: "public",
    }),
  ]),
  decisions: [
    {
      ...emptyDecision("soldering", now),
      confirmedAt: now,
      audiences: [{ kind: "profile" }],
    },
  ],
  vouches: [
    {
      id: "witness",
      authorName: "Dana",
      authorRole: "Neighbor",
      projectId: "sensor",
      text: "Avery did the soldering for our sensor.",
      contribution: null,
      outcome: null,
      completedAt: new Date(now),
      visible: true,
    },
  ],
  entriesRead: 1,
  projectsRead: 1,
}).shown;

describe("ShownSkillsTile", () => {
  it("renders the permitted exact quote, date and witness badge", () => {
    const skills = shownSkillsForReader(shown, {
      kind: "public",
      visibleProjectIds: new Set(["sensor"]),
    });
    const { container } = render(
      <ShownSkillsTile skills={skills} handle="avery" preview />,
    );
    expect(
      screen.getByText("“Soldered the sensor onto the board”"),
    ).toBeInTheDocument();
    expect(screen.getByText("Vouched")).toBeInTheDocument();
    expect(screen.getByText("Dana, Neighbor")).toBeInTheDocument();
    expect(container.querySelector("time")?.dateTime).toBe(
      "2026-10-06T22:00:00.000Z",
    );
  });
  it("renders nothing when the source Project is hidden from this reader", () => {
    const skills = shownSkillsForReader(shown, {
      kind: "public",
      visibleProjectIds: new Set(),
    });
    const { container } = render(
      <ShownSkillsTile skills={skills} handle="avery" preview />,
    );
    expect(container).toBeEmptyDOMElement();
  });
  it("keeps hidden witness quotes out and marks nothing Vouched", () => {
    const skills = shownSkillsForReader(
      shown.map((skill) => ({
        ...skill,
        vouches: skill.vouches.map((vouch) => ({ ...vouch, visible: false })),
      })),
      { kind: "public", visibleProjectIds: new Set(["sensor"]) },
    );
    render(<ShownSkillsTile skills={skills} handle="avery" preview />);
    expect(screen.queryByText("Vouched")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Shown in the work" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Dana, Neighbor")).not.toBeInTheDocument();
  });
});
