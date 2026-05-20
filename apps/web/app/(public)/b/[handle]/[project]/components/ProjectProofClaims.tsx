import { SectionHeader } from "./SectionHeader";

interface Props {
  statements: string[];
}

export function ProjectProofClaims({ statements }: Props) {
  return (
    <div className="space-y-4">
      <SectionHeader
        label="What this shows"
        title="Claims backed by artifacts."
        detail="The statements below summarize why this project matters and where the evidence comes from."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {statements.map((statement) => (
          <div
            key={statement}
            className="rounded-card border border-glass-border bg-background px-4 py-4 text-sm leading-6 text-foreground"
          >
            {statement}
          </div>
        ))}
      </div>
    </div>
  );
}
