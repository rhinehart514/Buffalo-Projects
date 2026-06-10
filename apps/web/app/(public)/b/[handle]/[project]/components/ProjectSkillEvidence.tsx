import { SectionHeader } from "./SectionHeader";

import { Card, CardDescription, CardTitle } from "@/components/ui-next";
import type { Project } from "@/types/domain";

interface Props {
  project: Project;
}

export function ProjectSkillEvidence({ project }: Props) {
  const count =
    project.skillEvidence?.length ?? project.primarySkills?.length ?? 0;
  // primarySkills carry no per-skill evidence — show the skill alone rather
  // than padding the card with a sentence that says nothing.
  const items = project.skillEvidence?.length
    ? project.skillEvidence
    : (project.primarySkills ?? []).map((skill) => ({
        skill,
        evidence: undefined as string | undefined,
      }));

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Skills demonstrated"
        title="Skills tied to work."
        count={`${count} skill${count === 1 ? "" : "s"}`}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <Card key={`${item.skill}-${item.evidence ?? ""}`} padding="sm">
            <CardTitle as="h3" className="text-sm">
              {item.skill}
            </CardTitle>
            {item.evidence && (
              <CardDescription className="mt-2 text-xs leading-5">
                {item.evidence}
              </CardDescription>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
