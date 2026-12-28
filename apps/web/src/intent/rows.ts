import { z } from "zod";

/**
 * Everything open in Buffalo, small enough to hold in one page: each job and
 * event is a row whose place in the list is also its dot in the sky. Rows are
 * never filtered or reordered in the browser.
 */
export type JobRow = [
  title: string,
  employer: string,
  town: string,
  pay: [amount: string, per: string] | null,
  yearlyLeast: number,
  type: string,
  degree: string,
  licenses: string[],
  years: number,
  shifts: string[],
  seniority: string,
  posted: string,
  deadline: string,
  applyUrl: string,
  benefits: string[],
  quotes: string[],
  path: string,
  firstSeen: string,
  skills: [name: string, asked: 0 | 1 | 2][],
];

export type EventRow = [
  title: string,
  host: string,
  place: string,
  date: string,
  time: string,
  topics: string[],
  about: string,
  page: string,
  source: string,
];

export interface FundingRow {
  id: string;
  name: string;
  kind: string;
  when: string;
  date: string;
  org: string;
  summary: string;
  facts: [label: string, text: string][];
  url: string;
  src: string;
  apply: string;
  checked: string;
}

export interface PlaceRow {
  id: string;
  name: string;
  kind: string;
  towns: string[];
  makes: string[];
  status: string;
  say: string;
  summary: string;
  facts: [field: string, text: string, quote: string][];
  apply: string;
  ask: string[];
  url: string;
  checked: string;
}

export interface BuffaloRows {
  jobs: JobRow[];
  events: EventRow[];
  funding: FundingRow[];
  places: PlaceRow[];
  /** Logos we already hold, by the name on the row. */
  marks: Record<string, string>;
  /** Employer pages we read, and the ones that wouldn't load. */
  employers: { of: number; bad: { n: string; last: string }[] };
  /** The day the jobs were last read. */
  read: string;
  today: string;
}

const text = z.string();
const texts = z.array(text);

/** What /api/whole/buffalo answers with, checked as it arrives. */
export const buffaloRowsSchema = z.object({
  jobs: z.array(
    z.tuple([
      text,
      text,
      text,
      z.tuple([text, text]).nullable(),
      z.number(),
      text,
      text,
      texts,
      z.number(),
      texts,
      text,
      text,
      text,
      text,
      texts,
      texts,
      text,
      text,
      z.array(z.tuple([text, z.literal([0, 1, 2])])),
    ]),
  ),
  events: z.array(
    z.tuple([text, text, text, text, text, texts, text, text, text]),
  ),
  funding: z.array(
    z.object({
      id: text,
      name: text,
      kind: text,
      when: text,
      date: text,
      org: text,
      summary: text,
      facts: z.array(z.tuple([text, text])),
      url: text,
      src: text,
      apply: text,
      checked: text,
    }),
  ),
  places: z.array(
    z.object({
      id: text,
      name: text,
      kind: text,
      towns: texts,
      makes: texts,
      status: text,
      say: text,
      summary: text,
      facts: z.array(z.tuple([text, text, text])),
      apply: text,
      ask: texts,
      url: text,
      checked: text,
    }),
  ),
  marks: z.record(text, text),
  employers: z.object({
    of: z.number(),
    bad: z.array(z.object({ n: text, last: text })),
  }),
  read: text,
  today: text,
}) satisfies z.ZodType<BuffaloRows>;
