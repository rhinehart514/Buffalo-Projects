import type { BuffaloNowProjection } from "@/queries/buffaloNow";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * The questions people (and AI assistants) ask about the Map, answered from
 * the published index. The page shows these exact words and FAQPage
 * structured data repeats them, so the two cannot disagree.
 */
export interface MapQuestion {
  readonly question: string;
  readonly answer: string;
}

function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function listOf(names: readonly string[]): string {
  if (names.length < 2) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function latest(values: readonly string[]): string | null {
  let best: string | null = null;
  for (const value of values) {
    if (!best || Date.parse(value) > Date.parse(best)) {
      best = value;
    }
  }
  return best;
}

function jobFacts(projection: BuffaloNowProjection) {
  const { jobs } = projection.data;
  const byEmployer = new Map<string, number>();
  for (const job of jobs) {
    byEmployer.set(job.employer, (byEmployer.get(job.employer) ?? 0) + 1);
  }
  const top = [...byEmployer.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(
      ([employer, openings]) =>
        `${employer} (${openings.toLocaleString("en-US")})`,
    );
  const checked = latest(jobs.map((job) => job.checkedAt));
  return {
    jobs: jobs.length,
    employers: byEmployer.size,
    top,
    // Counted as the "With pay" chip counts it, so the page says one number.
    withPay: jobs.filter((job) => job.pay).length,
    checked: checked ? formatBuffaloDate(checked) : null,
  };
}

function eventFacts(projection: BuffaloNowProjection) {
  const { events, counts } = projection.data;
  return {
    // The same upcoming count the sidebar and /events read: a series once.
    events: counts.upcomingEvents,
    organizers: new Set(events.map((event) => event.host)).size,
  };
}

const SOURCES_ANSWER =
  "Jobs come from employer career sites, public agencies and local job boards. Events come from each organizer's own listing. Every listing links back to its source, and the employer or organizer stays the final word on it.";

const DATA_ANSWER =
  "Yes. Buffalo Jobs Data is open under CC BY 4.0: a daily CSV, every posting since August 10, 2026, and a free JSON API that needs no key. AI assistants can read jobs and events through public MCP servers.";

export function homeQuestions(
  projection: BuffaloNowProjection,
): readonly MapQuestion[] {
  const jobs = jobFacts(projection);
  const events = eventFacts(projection);
  return [
    {
      question: "What is Buffalo Projects?",
      answer: `A free map of jobs, events and organizations in Buffalo and Western New York. It lists ${count(jobs.jobs, "current job opening")} from ${count(jobs.employers, "employer")} and ${count(events.events, "upcoming event")}. Searching needs no account.`,
    },
    {
      question: "Where do the jobs and events come from?",
      answer: SOURCES_ANSWER,
    },
    {
      question: "How often is it updated?",
      answer: `Sources are checked every day${jobs.checked ? `; the jobs were last checked ${jobs.checked}` : ""}. Listings that close at the source come off the map.`,
    },
    {
      question: "Can I use the data?",
      answer: DATA_ANSWER,
    },
  ];
}

export function jobsQuestions(
  projection: BuffaloNowProjection,
): readonly MapQuestion[] {
  const jobs = jobFacts(projection);
  const answers: MapQuestion[] = [
    {
      question: "How many jobs are open in Buffalo right now?",
      answer: `${count(jobs.jobs, "opening")} from ${count(jobs.employers, "employer")} across Buffalo and Western New York${jobs.checked ? `, last checked ${jobs.checked}` : ""}.`,
    },
  ];
  if (jobs.top.length) {
    answers.push({
      question: "Who is hiring the most in Buffalo?",
      answer: `${listOf(jobs.top)} ${jobs.top.length === 1 ? "has" : "have"} the most current openings.`,
    });
  }
  answers.push(
    {
      question: "Do Buffalo job listings show pay?",
      // "0 of 0 listings show" says nothing; with none listed, say the rule.
      answer: jobs.jobs
        ? `${jobs.withPay.toLocaleString("en-US")} of ${count(jobs.jobs, "listing")} ${jobs.jobs === 1 ? "shows" : "show"} the pay the employer posted. Buffalo Projects never estimates pay.`
        : "Only when the employer posted it. Buffalo Projects never estimates pay.",
    },
    {
      question: "How do I apply?",
      answer:
        "Open a listing and choose Apply. The application happens on the employer's own hiring site, never on Buffalo Projects.",
    },
  );
  return answers;
}

export function eventsQuestions(
  projection: BuffaloNowProjection,
): readonly MapQuestion[] {
  const events = eventFacts(projection);
  return [
    {
      question: "What events are coming up in Buffalo?",
      answer: `${count(events.events, "upcoming event")} from ${count(events.organizers, "organizer")} across Buffalo and Western New York: concerts, theater, museum and library programs, family events, tech meetups and startup nights.`,
    },
    {
      question: "Who runs these events?",
      answer:
        "Their organizers do. Buffalo Projects lists events from each organizer's own page and links back to it; check there for tickets, changes and cancellations.",
    },
  ];
}

/** schema.org FAQPage repeating the answers the page shows. */
export function mapFaqPage(questions: readonly MapQuestion[], url: string) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#questions`,
    url,
    mainEntity: questions.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}
