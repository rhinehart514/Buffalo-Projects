import { Link } from "@/components/common/Link";
import type { AccuracyErrorType } from "@/jobs/accuracy/schema";
import {
  latestPublishedWeek,
  type JobsAccuracyHistory,
  type JobsAccuracyWeek,
} from "@/reports/jobsAccuracy";

const ERROR_LABELS: Record<AccuracyErrorType, string> = {
  closed: "Still listed after the employer closed it",
  title: "Different title",
  location: "Different location",
  "pay-missing": "Employer states pay; we showed none",
  "pay-wrong": "We showed pay the employer does not state",
  "employment-type": "Wrong or missing full-time/part-time",
  "posted-date": "Wrong posted date",
  "description-missing": "Missing job description",
  "apply-link": "Broken apply link",
};

function longDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function percent(count: number, of: number): string {
  return of === 0 ? "0%" : `${Math.round((count / of) * 100)}%`;
}

function methodLabel(week: JobsAccuracyWeek): string {
  return week.method === "manual-agent baseline"
    ? "By hand (baseline)"
    : "Automated";
}

function weekResult(week: JobsAccuracyWeek): string {
  return week.status === "published"
    ? `${week.counts.exact} of ${week.counts.verified} exactly right`
    : `No rate: ${week.counts.unverifiable} of ${week.counts.sampled} sources unreadable`;
}

export function AccuracySection({ history }: { history: JobsAccuracyHistory }) {
  const latest = latestPublishedWeek(history);
  return (
    <section
      id="accuracy"
      aria-labelledby="accuracy-heading"
      className="mt-16 text-ink-2"
    >
      <h2
        id="accuracy-heading"
        className="font-display text-title leading-snug tracking-display text-ink"
      >
        Accuracy
      </h2>
      <p className="mt-4">
        Every week we take a sample of listings and compare each one with the
        employer’s live posting: whether it is still open, the title, location,
        pay, full-time or part-time, posted date, description, and apply link. A
        job counts as exactly right only if nothing we checked disagrees with
        the source.
      </p>
      {latest ? (
        <>
          <p className="mt-6 font-display text-title leading-snug tracking-display text-ink">
            Last check {longDate(latest.checkedOn)}: {latest.counts.exact} of{" "}
            {latest.counts.verified} jobs exactly right.
          </p>
          <p className="mt-2">
            {latest.counts.withError} had at least one error.
            {latest.counts.unverifiable > 0
              ? ` ${latest.counts.unverifiable} more could not be read at their source and are not counted.`
              : ""}
            {latest.method === "manual-agent baseline"
              ? " This first check was done by hand and is the baseline later weeks are measured against."
              : ""}
          </p>
          <ul className="mt-4 border-t border-line">
            {latest.errorTypes
              .filter((total) => total.count > 0)
              .sort((left, right) => right.count - left.count)
              .map((total) => (
                <li
                  key={total.type}
                  className="flex justify-between gap-4 border-b border-line py-2 text-body"
                >
                  <span>{ERROR_LABELS[total.type]}</span>
                  <span className="text-right tabular-nums text-ink">
                    {total.count} of {latest.counts.verified} (
                    {percent(total.count, latest.counts.verified)})
                  </span>
                </li>
              ))}
          </ul>
          <p className="mt-3 text-control">
            One job can have more than one error.{" "}
            <a
              className="focus-blue text-ink underline underline-offset-4"
              href="#accuracy-method"
            >
              How the check works
            </a>
          </p>
        </>
      ) : (
        <p className="mt-5">No accuracy check has been published yet.</p>
      )}

      {history.weeks.length > 0 ? (
        <table className="mt-8 w-full border-collapse text-left text-body">
          <caption className="mb-2 text-left text-body font-medium text-ink">
            Past checks
          </caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-4 font-medium">
                Checked
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Result
              </th>
              <th scope="col" className="py-2 font-medium">
                Method
              </th>
            </tr>
          </thead>
          <tbody>
            {history.weeks.map((week) => (
              <tr key={week.week} className="border-b border-line">
                <td className="py-2 pr-4">{longDate(week.checkedOn)}</td>
                <td className="py-2 pr-4 tabular-nums">{weekResult(week)}</td>
                <td className="py-2">{methodLabel(week)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <h3 id="accuracy-method" className="mt-8 text-body font-medium text-ink">
        How the check works
      </h3>
      <p className="mt-3">
        The sample is drawn from the published listings using the week as the
        random seed, so anyone with the same snapshot gets the same jobs: one
        job from each smaller source, two from each larger one, up to seven from
        boards that list many employers, and never more than three from one
        employer. The check reads the same hiring-system page or API our
        collector reads. A field the source does not state, or that the check
        cannot read, is not counted either way. If more than a quarter of the
        sample cannot be read, that week publishes no rate.
      </p>
      <p className="mt-3">
        Each source’s last result, and how completely its postings state pay,
        work mode, employment type, and a posted date, is in the{" "}
        <Link
          className="focus-blue text-ink underline underline-offset-4"
          href="/data/jobs#source-quality"
        >
          quality-by-source table
        </Link>
        . Sources added since the last check are marked not yet audited.
      </p>
    </section>
  );
}
