import { SectionHeader } from "./SectionHeader";

import type { Project } from "@/types/accelerator";

interface Props {
  project: Project;
}

export function ProjectSkillEvidence({ project }: Props) {
  const count =
    project.skillEvidence?.length ?? project.primarySkills?.length ?? 0;
  const items = project.skillEvidence?.length
    ? project.skillEvidence
    : (project.primarySkills ?? []).map((skill) => ({
        skill,
        evidence: "Linked to this project page.",
      }));

  return (
    <div className="space-y-4">
      <SectionHeader
        label="Skills demonstrated"
        title="Skill claims with evidence."
        count={`${count} skill${count === 1 ? "" : "s"}`}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={`${item.skill}-${item.evidence}`}
            className="rounded-overlay border border-glass-border bg-background px-4 py-4"
          >
            <p className="text-sm font-medium text-foreground">{item.skill}</p>
            <p className="mt-2 text-xs leading-5 text-foreground-secondary">
              {item.evidence}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
