import "server-only";

import { createHash } from "node:crypto";

import type { BuffaloRows, EventRow, JobRow } from "./rows";
import { shiftsTitled } from "./said";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { upcomingEvents } from "@/events/datedEvents";
import { eventStartMinutes } from "@/events/eventLabels";
import { readEventContext } from "@/events/readContext";
import { eventTopicsFor } from "@/events/topics";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import { FUNDING_FACT_LABELS, FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingWhen } from "@/funding/display";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { annualMinimumPay } from "@/jobs/facts";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { publicOpening } from "@/jobs/publicOpening";
import {
  applicationUrl,
  employerName,
  publicCityName,
} from "@/jobs/publicPresentation";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { readPublicJobs } from "@/jobs/read";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { staysOut } from "@/listings/optOut";
import { organizationMark } from "@/organizations/marks";
import { listSellingPlaces, sellingPlacePath } from "@/selling/catalog";
import { todayIso } from "@/time/buffaloDate";

const ASKED = { required: 2, preferred: 1, mentioned: 0 } as const;

/** "$38.93–58.39 an hour" as the amount and what it is per. */
function payRow(text: string | null): JobRow[3] {
  const said = /^(.*\d\S*)\s+(an? \w+)$/u.exec(text ?? "");
  return said?.[1] && said[2] ? [said[1], said[2]] : null;
}

function jobRow(job: PublishedJob, snapshot: PublishedJobsSnapshot): JobRow {
  const opening = publicOpening(job);
  const { facts } = job;
  const quotes = [
    facts.experience?.quote,
    ...facts.licenses.map(({ quote }) => quote),
    facts.requiredDegree?.quote,
    ...facts.shifts.map(({ quote }) => quote),
    ...facts.skills.map(({ quote }) => quote),
  ].flatMap((quote) => quote ?? []);
  return [
    job.title ?? "Untitled opening",
    employerName(job),
    publicCityName(job) ?? "",
    payRow(opening.pay.text),
    annualMinimumPay(job) ?? 0,
    job.employmentType === "unknown" ? "" : job.employmentType,
    opening.attributes.degree?.value ?? "",
    facts.licenses.map(({ value }) => value),
    facts.experience?.value.minYears ?? -1,
    // The hours a title gives count too: "Nurse - Night Shift".
    [
      ...new Set([
        ...facts.shifts.map(({ value }) => value),
        ...shiftsTitled(job.title ?? ""),
      ]),
    ],
    opening.attributes.seniority?.value ?? "",
    job.postedAt ?? "",
    opening.deadline ?? "",
    applicationUrl(job) ?? opening.sourceUrl ?? "",
    facts.benefits.map(({ value }) => value),
    [...new Set(quotes)].slice(0, 8),
    opening.path,
    todayIso(new Date(jobFirstSeenAt(job, snapshot.generatedAt))),
    facts.skills.map(({ value, requirement }) => [value, ASKED[requirement]]),
  ];
}

const clock = (minutes: number | null) =>
  minutes === null
    ? ""
    : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** The logos we hold for the names on these rows. */
function marksFor(names: Iterable<string>): Record<string, string> {
  return Object.fromEntries(
    [...new Set(names)].flatMap((name) => {
      const mark = name && organizationMark(name);
      return mark ? [[name, mark.src] as const] : [];
    }),
  );
}

interface Kept {
  readonly key: string;
  /** The exact openings the rows came from: a closed one makes a new list. */
  readonly open: readonly PublishedJob[];
  readonly rows: BuffaloRows;
}
let kept: Kept | null = null;

/** Everything open today, from the same reads the public pages use. */
export async function readBuffaloRows(now = new Date()): Promise<BuffaloRows> {
  const today = todayIso(now);
  const [snapshot, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(today),
  ]);
  const open = readPublicJobs(now, snapshot).jobs;
  const key = [today, snapshot.generatedAt, context.version].join();
  if (kept?.key === key && kept.open === open) {
    return kept.rows;
  }
  const jobs = open.map((job) => jobRow(job, snapshot));
  const events = upcomingEvents(context.events, today)
    .filter(
      ({ event }) => !staysOut({ title: event.name, organization: event.host }),
    )
    .map(
      ({ event, date }): EventRow => [
        event.name,
        event.host,
        event.venue,
        date,
        clock(eventStartMinutes(event.dateOrCadence, date)),
        eventTopicsFor(event).map(({ slug }) => slug),
        event.description ?? "",
        `/events/${encodeURIComponent(event.id)}`,
        event.sourceUrl,
      ],
    );
  const funding = listOpenFunding(today).map((program) => ({
    id: program.id,
    name: program.name,
    kind: FUNDING_KIND_LABELS[program.kind],
    when: fundingWhen(program),
    date: program.deadline ?? program.opensAt ?? "",
    org: program.organizer.name,
    summary: program.summary,
    facts: program.facts.map(({ field, text }): [string, string] => [
      FUNDING_FACT_LABELS[field],
      text,
    ]),
    url: `${PUBLIC_SITE_URL}${fundingProgramPath(program.id)}`,
    src: program.sourceUrl,
    apply: program.applyUrl ?? program.sourceUrl,
    checked: program.checkedAt,
  }));
  const places = listSellingPlaces(today).map((place) => ({
    id: place.id,
    name: place.name,
    kind: place.kind,
    towns: place.towns,
    makes: place.makes,
    status: place.status,
    say: place.answer?.text ?? "",
    summary: place.summary,
    facts: place.facts.map(
      ({ field, text, source }): [string, string, string] => [
        field,
        text,
        source.kind === "page" ? source.quote : source.words,
      ],
    ),
    apply: place.applyUrl ?? "",
    ask: place.contacts.map(({ value }) => value),
    url: `${PUBLIC_SITE_URL}${sellingPlacePath(place.id)}`,
    checked: place.checkedAt,
  }));
  const rows: BuffaloRows = {
    jobs,
    events,
    funding,
    places,
    marks: marksFor([
      ...jobs.map((job) => job[1]),
      ...events.map((event) => event[1]),
      ...funding.map(({ org }) => org),
      ...places.map(({ name }) => name),
    ]),
    employers: {
      of: snapshot.sourceRuns.length,
      bad: snapshot.sourceRuns.flatMap((run) =>
        (run.status === "failed" || run.status === "retained") &&
        !isEmployerNameOptedOut(run.organization)
          ? [
              {
                n: run.organization,
                last: run.lastSuccessfulAt
                  ? todayIso(new Date(run.lastSuccessfulAt))
                  : "",
              },
            ]
          : [],
      ),
    },
    read: todayIso(new Date(snapshot.generatedAt)),
    today,
  };
  kept = { key, open, rows };
  return rows;
}

/** The rows as they go out, written once for as long as they stay the same. */
export interface BuffaloAnswer {
  readonly etag: string;
  readonly json: string;
}
let answered: { rows: BuffaloRows; answer: BuffaloAnswer } | null = null;

export async function readBuffaloAnswer(
  now = new Date(),
): Promise<BuffaloAnswer> {
  const rows = await readBuffaloRows(now);
  if (answered?.rows !== rows) {
    const json = JSON.stringify(rows);
    const print = createHash("sha256").update(json).digest("base64url");
    answered = { rows, answer: { etag: `W/"${print.slice(0, 27)}"`, json } };
  }
  return answered.answer;
}
