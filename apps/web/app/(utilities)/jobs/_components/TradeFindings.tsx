import styles from "./TradeFindings.module.css";

import { type CitationKit, citationKitText } from "@/citations/kit";
import { CopyButton } from "@/components/common/CopyButton";
import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { formatBuffaloDate } from "@/time/buffaloDate";
import {
  APPRENTICESHIPS_PATH,
  trainingCheckedAt,
  type TrainingToday,
} from "@/training/catalog";
import { TRAINING_FACT_LABELS } from "@/training/contracts";
import { applicationsLine, opensAgainLine } from "@/training/display";

/** One way in: who runs it, whether it takes people today, and what it costs. */
function Program({
  program,
  today,
}: {
  program: TrainingToday;
  today: string;
}) {
  const { applications } = program;
  return (
    <li className={styles["program"]}>
      <div>
        <h3>
          <a href={program.url}>
            {applications ? `${program.name} apprenticeship` : program.name}
          </a>
        </h3>
        <p>{[program.provider, ...program.towns].join(" · ")}</p>
      </div>
      <dl>
        {applications ? (
          <>
            <div>
              <dt>Applications</dt>
              <dd>
                {[
                  `${applicationsLine(program, today)}.`,
                  opensAgainLine(program, today),
                  applications.window.how,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </dd>
            </div>
            {applications.window.places ? (
              <div>
                <dt>Places</dt>
                <dd>{applications.window.places}</dd>
              </div>
            ) : null}
          </>
        ) : null}
        {program.facts.map(({ field, text }) => (
          <div key={field}>
            <dt>{TRAINING_FACT_LABELS[field]}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** Where a person can learn this work here, each line from the program's own page. */
export function WhereToTrain({
  programs,
  today,
}: {
  programs: readonly TrainingToday[];
  today: string;
}) {
  const checkedAt = trainingCheckedAt(programs);
  if (programs.length === 0 || !checkedAt) {
    return null;
  }
  return (
    <section
      id="training"
      aria-labelledby="training-title"
      className={styles["section"]}
    >
      <SectionHead
        id="training-title"
        title="Where to train"
        count={programs.length}
      />
      <ul className={styles["programs"]}>
        {programs.map((program) => (
          <Program key={program.id} program={program} today={today} />
        ))}
      </ul>
      <p className={styles["note"]}>
        From each program&rsquo;s own page, or the state&rsquo;s notice for an
        apprenticeship, checked {formatBuffaloDate(checkedAt)}. Where a page
        leaves something out, so do we: ask them. We haven&rsquo;t found every
        program.
        {programs.some(({ applications }) => applications) ? (
          <>
            {" "}
            <Link href={APPRENTICESHIPS_PATH}>Every apprenticeship here</Link>
          </>
        ) : null}
      </p>
    </section>
  );
}

/** What the state counts for this work: how many people, what they earn, what's ahead. */
export function StateFigures({ kit }: { kit: CitationKit }) {
  const figures = kit.figures.filter(
    ({ source }) => source !== "buffalo-projects",
  );
  if (figures.length === 0) {
    return null;
  }
  return (
    <section
      id="outlook"
      aria-labelledby="outlook-title"
      className={styles["section"]}
    >
      <SectionHead id="outlook-title" title="What the state counts" />
      <dl className={styles["figures"]}>
        {figures.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={styles["note"]}>
        New York State Department of Labor, for {kit.title.toLowerCase()} in
        Allegany, Cattaraugus, Chautauqua, Erie and Niagara counties. These
        cover everyone doing the work, so they aren&rsquo;t what a new job pays.
      </p>
      <CopyButton
        text={citationKitText(kit)}
        label="Copy the figures with sources"
        variant="secondary"
        size="sm"
      />
    </section>
  );
}
