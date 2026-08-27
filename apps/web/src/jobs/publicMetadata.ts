import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function formatSnapshotDate(generatedAt: string): string {
  const [year, month, day] = generatedAt.slice(0, 10).split("-").map(Number);
  const monthName = month ? MONTHS[month - 1] : undefined;
  if (!year || !monthName || !day) {
    return generatedAt;
  }
  return `${monthName} ${day}, ${year}`;
}

function sourceRunStatus(): string {
  const runs = PUBLISHED_JOBS_SNAPSHOT.sourceRuns;
  const healthy = runs.filter((run) => run.status === "healthy").length;
  const retained = runs.filter((run) => run.status === "retained").length;
  const failed = runs.filter((run) => run.status === "failed").length;
  const incomplete = runs.length - healthy - retained - failed;
  const details = [`${healthy} healthy source runs`];

  if (retained) {
    details.push(
      `${retained} retained source ${retained === 1 ? "run" : "runs"}`,
    );
  }
  if (failed) {
    details.push(`${failed} failed source ${failed === 1 ? "run" : "runs"}`);
  }
  if (incomplete) {
    details.push(
      `${incomplete} source ${incomplete === 1 ? "run" : "runs"} with another status`,
    );
  }

  return details.join(", ");
}

export const PUBLIC_JOBS_SNAPSHOT_DATE = formatSnapshotDate(
  PUBLISHED_JOBS_SNAPSHOT.generatedAt,
);

export const PUBLIC_JOBS_MACHINE_STATUS = `The jobs snapshot was generated ${PUBLIC_JOBS_SNAPSHOT_DATE} from ${sourceRunStatus()}.`;
