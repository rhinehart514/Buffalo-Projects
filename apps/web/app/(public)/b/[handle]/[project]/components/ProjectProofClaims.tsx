import { SectionHeader } from "./SectionHeader";

import { Card, CardDescription } from "@/components/ui-next";

interface Props {
  statements: string[];
}

export function ProjectProofClaims({ statements }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="What this shows"
        title="Claims backed by artifacts."
        detail="The statements below summarize why this project matters and where the evidence comes from."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {statements.map((statement) => (
          <Card key={statement} padding="sm">
            <CardDescription className="text-sm leading-6 text-foreground">
              {statement}
            </CardDescription>
          </Card>
        ))}
      </div>
    </div>
  );
}
