import { FundingActions } from "./FundingActions";

import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekAction,
  PeekFacts,
  PeekKeep,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import { Mark } from "@/components/ui/Mark";
import { fundingProgramPath, getOpenFunding } from "@/funding/catalog";
import { FUNDING_FACT_LABELS, FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingActionProps, fundingWhen } from "@/funding/display";
import { displayHost } from "@/lib/displayHost";
import { organizationMark } from "@/organizations/marks";
import { AddToProject } from "@/profile/projects/AddToProject";
import { SaveButton } from "@/saved/SaveButton";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** A program as it opens beside the list: what it gives, who can apply, where to apply. */
export function FundingPeek({ id }: { id: string }) {
  const program = getOpenFunding(id);
  if (!program) {
    return (
      <PeekNote>
        This program&rsquo;s deadline has passed, so it left the list.
      </PeekNote>
    );
  }
  return (
    <Peek
      title={program.name}
      mark={
        <Mark
          name={program.organizer.name}
          src={organizationMark(program.organizer.name)?.src}
        />
      }
      subtitle={program.summary}
      action={
        <PeekAction>
          <FundingActions {...fundingActionProps(program)} />
        </PeekAction>
      }
    >
      <PeekKeep>
        <SaveButton
          path={fundingProgramPath(program.id)}
          title={program.name}
        />
        <AddToProject path={fundingProgramPath(program.id)} />
      </PeekKeep>
      <PeekFacts
        facts={[
          { label: "Run by", value: program.organizer.name },
          { label: "Kind", value: FUNDING_KIND_LABELS[program.kind] },
          {
            label: program.status === "deadline" ? "Apply by" : "When",
            value: fundingWhen(program),
          },
          ...program.facts
            .filter((fact) => fact.field !== "deadline")
            // One line per field: several facts on it read as one sentence.
            .reduce<{ label: string; value: string }[]>((lines, fact) => {
              const label = FUNDING_FACT_LABELS[fact.field];
              const line = lines.find((other) => other.label === label);
              if (line) {
                line.value = `${line.value} ${fact.text}`;
              } else {
                lines.push({ label, value: fact.text });
              }
              return lines;
            }, []),
        ]}
      />
      {program.rules.length ? (
        <PeekSection title="Who it’s for">
          <ul>
            {program.rules.map((rule) => (
              <li key={`${rule.kind}-${rule.line}`}>{rule.line}</li>
            ))}
          </ul>
        </PeekSection>
      ) : null}
      <PeekNote>
        Every line comes from{" "}
        <a href={program.sourceUrl} target="_blank" rel="noreferrer">
          {displayHost(program.sourceUrl)}
        </a>
        , checked {formatBuffaloDate(program.checkedAt)}.{" "}
        <Link href={fundingProgramPath(program.id)}>See the quotes</Link>
      </PeekNote>
    </Peek>
  );
}
