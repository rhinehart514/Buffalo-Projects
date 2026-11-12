import { z } from "zod/v4";

/**
 * What a person asked, read by a model into the filters Buffalo Projects can
 * actually apply. The model only reads the request: it never supplies events,
 * jobs, pay or any other fact, and code validates every field before a search.
 */

const SECTORS = [
  "education",
  "healthcare",
  "public_service",
  "arts_culture",
  "nonprofit_community",
  "finance_insurance",
  "professional_services",
  "technology",
  "manufacturing",
  "construction_trades",
  "energy_utilities",
  "logistics_transportation",
  "retail_hospitality_food",
  "media",
] as const;

export const CANNOT_APPLY_REASONS = [
  "exclusion",
  "distance",
  "time_of_day",
  "part_or_full_time",
  "season",
  "programming_language",
  "two_towns_or_two_choices",
  "other",
] as const;

export const RequestReadingSchema = z.object({
  kind: z
    .enum([
      "events",
      "jobs",
      "programs",
      "help",
      "about_bot",
      "thanks",
      "off_topic",
      "post_a_job",
      "one_listing",
      "unclear",
      "events_and_jobs",
    ])
    .describe(
      "events: something to attend. jobs: work, hiring, pay. programs: funding, grants, loans, accelerators, incubators, mentors, 43North the competition. help: what the bot can do. about_bot: whether it is a bot or a person. post_a_job: they want to post or advertise their own opening. one_listing: they ask about one particular result already shown (“the second one”, “that job”). off_topic: anything else.",
    ),
  followUp: z
    .boolean()
    .describe(
      "True when the message only changes the previous search (for example “only free ones”, “senior”, “what about tomorrow”), so the previous filters carry over.",
    ),
  events: z.object({
    topic: z.enum(["all", "tech", "startup", "networking"]),
    from: z
      .string()
      .nullable()
      .describe(
        "First day as YYYY-MM-DD, from the calendar given. Null when no date was asked.",
      ),
    to: z
      .string()
      .nullable()
      .describe("Last day as YYYY-MM-DD. Null when no date was asked."),
    admission: z.enum(["free", "paid"]).nullable(),
    format: z.enum(["online", "in-person"]).nullable(),
    count: z
      .number()
      .nullable()
      .describe("How many results they asked for, or null."),
    distinct: z
      .boolean()
      .describe(
        "True when they want different events, not repeats of one series.",
      ),
    similarTo: z
      .string()
      .nullable()
      .describe(
        "The name of an event they want more like, exactly as written, or null.",
      ),
  }),
  jobs: z.object({
    workMode: z.enum(["remote", "hybrid", "onsite"]).nullable(),
    seniority: z
      .enum(["intern", "entry", "mid", "senior", "lead", "executive"])
      .nullable(),
    opportunityKind: z
      .enum([
        "internship",
        "apprenticeship",
        "contract",
        "temporary",
        "civil_service_job",
      ])
      .nullable(),
    sector: z.enum(SECTORS).nullable(),
    techOnly: z
      .boolean()
      .describe("True for tech, software, developer or IT work."),
    town: z
      .string()
      .nullable()
      .describe(
        "The one town or city they named, including “Buffalo” when they say “in Buffalo”. Null when they named none.",
      ),
    minAnnualPay: z
      .number()
      .nullable()
      .describe(
        "Minimum pay as a yearly dollar amount; hourly pay times 2080. Null when none.",
      ),
    payAsWritten: z
      .string()
      .nullable()
      .describe(
        "The minimum pay the way they said it, short: “$25/hour”, “$90k”, “six figures”. Null when none.",
      ),
    roleWords: z
      .string()
      .nullable()
      .describe(
        "One short job title to look for, such as “nurse practitioner” or “designer”. Never a list, never “or”, never words already captured by another field. Null when they did not name a role.",
      ),
    employer: z
      .string()
      .nullable()
      .describe(
        "An employer or job board they named, such as “M&T Bank” or “43North”, or null.",
      ),
    noDegreeRequired: z.boolean(),
    count: z.number().nullable(),
  }),
  cannotApply: z
    .array(
      z.object({
        phrase: z.string().describe("Their words, quoted exactly."),
        reason: z.enum(CANNOT_APPLY_REASONS),
      }),
    )
    .describe(
      "Parts of the request that would change which results are right but that the filters above cannot express: leaving something out (“not entry level”, “except M&T”), distance, time of day, part-time, a season, a programming language, two towns or two levels at once.",
    ),
  notUsed: z
    .array(z.string())
    .describe(
      "Other words that are not filters and do not change the answer, such as “bored”, “lol”, “I just moved here”.",
    ),
});

const weekday = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
});

/** Twenty-eight New York days, so the model never has to compute a weekday. */
export function calendar(today: string): string {
  const days: string[] = [];
  for (let offset = 0; offset < 28; offset++) {
    const date = new Date(
      Date.parse(today + "T12:00:00Z") + offset * 86_400_000,
    );
    const iso = date.toISOString().slice(0, 10);
    days.push(
      `${iso} ${weekday.format(date)}${offset === 0 ? " (today)" : ""}`,
    );
  }
  return days.join("\n");
}

export function readingInstructions(today: string): string {
  return [
    "You read one message sent to Buffalo, a bot in a Western New York startup community Slack.",
    "Buffalo searches public Buffalo events and Buffalo-area job openings. It cannot search programs and funding yet.",
    "Fill the fields with what the person asked. Do not answer the question and do not invent anything.",
    "Use only the filters in the schema. Anything that would change which results are right but cannot be expressed goes in cannotApply; leaving a filter out is never allowed when it changes the answer.",
    "Choose jobs whenever they talk about work, a job, hiring, pay or a role, even if they also mention school or their situation.",
    "“Tonight” and “today” mean today's date. “This week” runs from today to the coming Sunday. “Next week” is the following Monday to Sunday. “This weekend” is the coming Saturday and Sunday. A holiday (“over Christmas”, “Thanksgiving week”) means the Monday-to-Sunday week it falls in.",
    "Pay like “90k”, “six figures” or “$25 an hour” is a minimum: 90000, 100000, 52000.",
    "Only explicit words become filters. Never infer a filter from mood or circumstance: “broke” is not “free”, “a student” is not “internship”, “or whatever” means no preference.",
    "Topics: a meetup about a topic takes that topic; “networking” only when they say networking or meeting people. Two topics at once (“startup or networking”) go in cannotApply as two_towns_or_two_choices.",
    "A programming language (python, javascript, js, java, react) is never roleWords: put it in cannotApply as programming_language and use roleWords “developer” or “software”. Part-time, full-time, a semester or season, a time of day and a distance each go in cannotApply.",
    "Jobs: roleWords holds the role they named, as they wrote it: “software”, “software engineer”, “developer”, “nurse”. techOnly is only for the general words “tech”, “IT” or “technology jobs”, never in addition to a role. Set sector only when they name an industry as a requirement. “No experience” or “junior” is seniority entry, not noDegreeRequired. A town they name, including “in Buffalo”, goes in town.",
    "When they offer alternatives (“welding or machining”), keep that field null rather than guessing one.",
    "For a follow-up, fill only what the new message changes; leave every other field null or false so the previous filters carry over.",
    "notUsed is only for content words a person could expect to filter by (“fintech”, “near Canalside”). Never list greetings, filler or question words such as “what's going on”, “any”, “pls”, “events???”.",
    "When a field was not asked about, use null or false. Fill the events object only for events and the jobs object only for jobs; leave the other with nulls and false.",
    "Calendar (New York):",
    calendar(today),
  ].join("\n");
}

/** The message plus only the previous structured filters, never earlier text. */
export function readingMessage(
  message: string,
  previous: { kind: string; criteria?: unknown } | undefined,
): string {
  const context = previous?.criteria
    ? `Previous search in this thread (${previous.kind}): ${JSON.stringify(previous.criteria)}\n`
    : previous
      ? `Previous question in this thread was about ${previous.kind}.\n`
      : "";
  return `${context}Message: ${message.slice(0, 1000)}`;
}
