import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekAction,
  PeekFacts,
  PeekNote,
} from "@/components/patterns/Peek";
import { ButtonLink } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";
import { fundingProgramPath, getOpenFunding } from "@/funding/catalog";
import { FUNDING_FACT_LABELS, FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingWhen, sourceHost } from "@/funding/display";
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
  const apply = program.applyUrl ?? program.sourceUrl;
  return (
    <Peek
      title={program.name}
      mark={<Mark name={program.organizer.name} />}
      subtitle={program.summary}
      action={
        <PeekAction note={sourceHost(apply)}>
          <ButtonLink href={apply} target="_blank" rel="noreferrer">
            Apply
          </ButtonLink>
        </PeekAction>
      }
    >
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
      <PeekNote>
        Every line comes from{" "}
        <a href={program.sourceUrl} target="_blank" rel="noreferrer">
          {sourceHost(program.sourceUrl)}
        </a>
        , checked {formatBuffaloDate(program.checkedAt)}.{" "}
        <Link href={fundingProgramPath(program.id)}>See the quotes</Link>
      </PeekNote>
    </Peek>
  );
}
