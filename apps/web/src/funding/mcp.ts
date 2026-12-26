import { cappedLimit } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { awardRange } from "./amount";
import {
  fundingCheckedAt,
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
  searchFunding,
  takesNoEquity,
} from "./catalog";
import {
  FUNDING_FACT_FIELDS,
  FUNDING_KINDS,
  type FundingProgram,
} from "./contracts";
import {
  FUNDING_FIT_LABELS,
  FUNDING_FIT_STATES,
  type FundingAnswers,
  type FundingFitState,
  fundingAnswersSchema,
  sortFundingByFit,
} from "./fit";
import {
  naturalFundingAnswerFields,
  readFundingAnswers,
} from "./naturalAnswers";
import { sayNeed, splitByNeed } from "./need";
import { fundingRoute, type RouteStop } from "./route";

import { bringHref } from "@/funding/routeLink";
import { agentPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { closestWords } from "@/lib/wordMatch";
import { todayIso } from "@/time/buffaloDate";

export const SEARCH_FUNDING_TOOL = "search_funding";
export const CHECK_FUNDING_FIT_TOOL = "check_funding_fit";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const agentProgramSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizer: z.object({ name: z.string(), url: z.url() }),
  kind: z.enum(FUNDING_KINDS),
  summary: z.string(),
  status: z.enum(["deadline", "rolling", "upcoming"]),
  deadline: z.iso.date().nullable(),
  opensAt: z.iso.date().nullable(),
  noEquityStated: z.boolean(),
  facts: z.array(
    z.object({
      field: z.enum(FUNDING_FACT_FIELDS),
      text: z.string(),
      quote: z.string(),
    }),
  ),
  sourceUrl: z.url(),
  applyUrl: z.url().nullable(),
  url: z.url(),
  checkedAt: z.iso.date(),
});

const GUIDANCE =
  "Every fact is a quote from the organizer's own page, checked on checkedAt. Repeat only what the facts say, and send the person to applyUrl or sourceUrl to apply. The organizer decides who gets in; Buffalo Projects applies for no one, ranks no one and takes no stake.";

export const searchFundingMcpInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("Words to match, e.g. 'food', 'clean energy', 'pre-seed'."),
    kind: z.enum(FUNDING_KINDS).optional(),
    deadlineBefore: z.iso
      .date()
      .optional()
      .describe("Only programs whose deadline falls on or before this day."),
    noEquity: z
      .boolean()
      .optional()
      .describe("Only programs whose own page says they take no equity."),
    amount: z
      .number()
      .min(1)
      .max(1_000_000_000)
      .optional()
      .describe("Dollars needed: only programs whose page states that much."),
    // Ten is about 15K characters; total says how many more there are.
    limit: cappedLimit(50, 10),
    programId: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Load one program instead of searching: its id or page URL. The other inputs are ignored.",
      ),
  })
  .strict();

export const searchFundingMcpOutputSchema = z.object({
  programs: z.array(agentProgramSchema),
  total: z.number().int().min(0),
  relaxed: z
    .object({
      droppedWords: z.string(),
      keptWords: z.string().optional(),
      note: z.string(),
    })
    .nullable()
    .describe(
      "Set when no program contained every word in query: the programs match keptWords, or, without keptWords, are every one that passes the other filters. The person should judge fit from each summary.",
    ),
  /** With amount: who to ask, since their page doesn't say how much. */
  doesntSay: z.array(z.object({ name: z.string(), url: z.url() })).optional(),
  checkedAt: z.iso.date().nullable(),
  url: z.url(),
  guidance: z.string(),
  program: agentProgramSchema
    .nullable()
    .optional()
    .describe(
      "Only when programId was passed: that program with every fact quoted from its source, or null once its deadline has passed or the id is unknown. programs is then empty.",
    ),
});

export const checkFundingFitMcpInputSchema = z
  .object({
    ...naturalFundingAnswerFields,
    kind: z.enum(FUNDING_KINDS).optional(),
    includeNotForYou: z
      .boolean()
      .default(false)
      .describe("Also list programs a stated rule rules out, with the reason."),
    limit: cappedLimit(50, 20),
    heading: z
      .enum(["money", "programs"])
      .optional()
      .describe(
        "Where the builder says the project is going, in their words: money (grants, investment, loans) or programs (accelerators, incubators). Returns the route there. Never pick one for them.",
      ),
  })
  .strict();

const routeStopSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizer: z.string(),
  daysLeft: z.number().int().nullable(),
  statedAward: z
    .object({ amount: z.number(), said: z.string(), quote: z.string() })
    .nullable(),
  url: z.url(),
});

/** What the program's page also says, for a person to judge. */
const conditionSchema = z.object({ line: z.string(), quote: z.string() });

const routeSchema = z
  .object({
    heading: z.enum(["money", "programs"]),
    meetsStatedRules: z.array(routeStopSchema),
    checkFirst: z
      .array(
        routeStopSchema.extend({ alsoOnTheirPage: z.array(conditionSchema) }),
      )
      .describe(
        "Not met: every rule we can decide passes, or none is stated, and the person has to read the page's own conditions first.",
      ),
    toCheck: z
      .number()
      .int()
      .describe("Programs on this heading still waiting on an answer."),
    ruledOut: z
      .number()
      .int()
      .describe(
        "Programs on this heading only that a stated rule rules out; `counts` covers every kind.",
      ),
    statedTotals: z.array(
      z.object({
        kind: z.enum(["grants", "investment", "loans", "programs"]),
        amount: z.number(),
        programs: z.number().int(),
      }),
    ),
    nextDeadline: routeStopSchema.nullable(),
    askNext: z
      .object({ question: z.string(), decides: z.number().int() })
      .nullable(),
    showThePerson: z.string(),
  })
  .describe(
    "The route for the heading: programs whose stated rules the answers meet, ones to check on their own page, the met ones' stated awards per kind, the soonest deadline, and the question that decides the most.",
  );

const fitCheckSchema = z.object({
  state: z.enum(["pass", "fail", "unknown"]),
  line: z.string(),
  quote: z.string(),
});

export const checkFundingFitMcpOutputSchema = z.object({
  programs: z.array(
    agentProgramSchema.extend({
      fit: z.object({
        state: z
          .enum(FUNDING_FIT_STATES)
          .describe(
            "open: every stated rule is met. check: read alsoOnTheirPage with the person first; not met yet. unknown: a rule waits on an answer. not-for-you: a stated rule rules it out.",
          ),
        label: z.string(),
        checks: z.array(fitCheckSchema),
        alsoOnTheirPage: z.array(conditionSchema),
      }),
    }),
  ),
  counts: z.object({
    open: z.number().int(),
    check: z.number().int(),
    unknown: z.number().int(),
    notForYou: z.number().int(),
  }),
  url: z.url(),
  understood: fundingAnswersSchema
    .optional()
    .describe("The answers as read, in the /funding page's terms."),
  route: routeSchema.nullable(),
  guidance: z.string(),
});

const FIT_GUIDANCE =
  "Fit is decided only from rules each program's own page states, each with its quote; alsoOnTheirPage lists conditions to read but not decided here. State check means those conditions, or a page that states no rule, still have to be read with the founder: never say it is met. Ask the founder for any answer a check marks unknown rather than guessing. To apply, open applyUrl with the founder; you may help them draft answers from facts they confirm, but never submit, sign or pay for them, and never claim they qualify beyond these checks. The organizer decides.";

function toAgentProgram(program: FundingProgram) {
  return {
    id: program.id,
    name: program.name,
    organizer: program.organizer,
    kind: program.kind,
    summary: program.summary,
    status: program.status,
    deadline: program.deadline,
    opensAt: program.opensAt,
    noEquityStated: takesNoEquity(program),
    facts: program.facts,
    sourceUrl: program.sourceUrl,
    applyUrl: program.applyUrl,
    url: agentPageUrl(fundingProgramPath(program.id)),
    checkedAt: program.checkedAt,
  };
}

function jsonResult(
  result:
    | z.infer<typeof searchFundingMcpOutputSchema>
    | z.infer<typeof checkFundingFitMcpOutputSchema>,
) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result) }],
    structuredContent: result,
  };
}

function agentStop(stop: RouteStop) {
  return {
    id: stop.id,
    name: stop.name,
    organizer: stop.organizer,
    daysLeft: stop.daysLeft,
    statedAward: stop.award,
    url: `${PUBLIC_SITE_URL}${stop.path}`,
  };
}

/** The same route the person sees after their reading, for their agent. */
function agentRoute(
  heading: "money" | "programs",
  answers: FundingAnswers,
  today: string,
) {
  const route = fundingRoute(heading, answers, today);
  return {
    heading,
    meetsStatedRules: route.meets.map(agentStop),
    checkFirst: route.check.map((stop) => ({
      ...agentStop(stop),
      alsoOnTheirPage: stop.notes.map((note) => ({ ...note })),
    })),
    toCheck: route.open.length,
    ruledOut: route.ruledOut,
    statedTotals: route.totals.map((t) => ({ ...t })),
    nextDeadline: route.next ? agentStop(route.next) : null,
    askNext: route.nextFact
      ? { question: route.nextFact.question, decides: route.nextFact.decides }
      : null,
    showThePerson: `To see this route beside their own work and keep it, give the person ${PUBLIC_SITE_URL}${bringHref(["owner/name"], heading, answers).replace("owner%2Fname", "owner/name,owner/name")} with their public repositories in place of owner/name. Say "stated rules fit" only for meetsStatedRules, "check their page first" for checkFirst, never "eligible"; the organizer decides. A stated total is the most each organizer's page states, added up: say so, and that one large ceiling can dominate it.`,
  };
}

/** Register the read-only funding tools on any Buffalo Projects MCP server. */
export function registerFundingMcpTools(
  server: McpServer,
  options: { today?: () => string; programs?: readonly FundingProgram[] } = {},
): void {
  const today = () => options.today?.() ?? todayIso();
  server.registerTool(
    SEARCH_FUNDING_TOOL,
    {
      title: "Find funding for builders in Buffalo and WNY",
      description:
        "Search grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York. Each result quotes the organizer's own page and links to where to apply. Soonest deadline first. Pass programId (an id from a result, or a buffaloprojects.com/funding/{id} URL) to load one open program with every fact quoted from its source; program is null once its deadline has passed.",
      inputSchema: searchFundingMcpInputSchema,
      outputSchema: searchFundingMcpOutputSchema,
      annotations: READ_ONLY,
    },
    async ({ limit, programId, amount, ...search }) => {
      if (programId !== undefined) {
        const program = getOpenFunding(
          programId.replace(/^.*\/funding\//u, ""),
          today(),
          options.programs,
        );
        return jsonResult(
          searchFundingMcpOutputSchema.parse({
            programs: [],
            total: 0,
            relaxed: null,
            checkedAt: program?.checkedAt ?? null,
            url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
            guidance: GUIDANCE,
            program: program ? toAgentProgram(program) : null,
          }),
        );
      }
      let matches = searchFunding(search, today(), options.programs);
      let relaxed: {
        droppedWords: string;
        keptWords?: string;
        note: string;
      } | null = null;
      // Programs rarely name the product ("hardware", "SaaS"). Keep the words
      // some program does use; with none, the few open ones are better than
      // nothing. Either way, say so.
      if (matches.length === 0 && search.query) {
        const closest = await closestWords(
          search.query,
          (query) =>
            searchFunding({ ...search, query }, today(), options.programs)
              .length,
        );
        const everything = searchFunding(
          { ...search, query: closest?.kept },
          today(),
          options.programs,
        );
        if (closest) {
          matches = everything;
          relaxed = {
            droppedWords: closest.dropped,
            keptWords: closest.kept,
            note: `No open program mentions all of "${search.query}", so these ${everything.length} mention "${closest.kept}"${closest.dropped ? ` and not "${closest.dropped}"` : ""}. Judge fit from each summary, search again without query for every open program, or call check_funding_fit with the company's place, age and sector.`,
          };
        } else if (everything.length > 0) {
          matches = everything;
          relaxed = {
            droppedWords: search.query,
            note: `No open program mentions "${search.query}", so these are all ${everything.length} that pass the other filters. Judge fit from each summary, or call check_funding_fit with the company's place, age and sector.`,
          };
        }
      }
      const split =
        amount === undefined ? null : splitByNeed(matches, amount, awardRange);
      const shown = split?.gives ?? matches;
      return jsonResult(
        searchFundingMcpOutputSchema.parse({
          programs: shown.slice(0, limit).map(toAgentProgram),
          total: shown.length,
          relaxed,
          doesntSay: split?.unsaid.map(toAgentProgram),
          checkedAt: fundingCheckedAt(
            listOpenFunding(today(), options.programs),
          ),
          url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
          guidance:
            split && amount !== undefined
              ? `These programs' own pages state ${sayNeed(amount)} or more, smallest limit first; doesntSay lists the ones to ask, and ${split.another.length} state only less or start higher. It is not a promise of the full amount; loans are paid back and investment takes a share. ${GUIDANCE}`
              : GUIDANCE,
        }),
      );
    },
  );
  server.registerTool(
    CHECK_FUNDING_FIT_TOOL,
    {
      title: "Which Buffalo funding and programs fit this company",
      description:
        "Check a company against every open program's stated eligibility (where it is, how long it has operated, team size, money raised, sector, New York MWBE certification). Every answer is optional and nothing identifies a person. Returns programs whose stated rules it meets first, then ones to check on their own page, each rule and condition with the quote it comes from.",
      inputSchema: checkFundingFitMcpInputSchema,
      outputSchema: checkFundingFitMcpOutputSchema,
      annotations: READ_ONLY,
    },
    ({ kind, includeNotForYou, limit, heading, ...natural }) => {
      const read = readFundingAnswers(natural);
      if (!read.ok) {
        return {
          isError: true,
          content: [{ type: "text" as const, text: read.error }],
        };
      }
      const answers = read.answers;
      const ranked = sortFundingByFit(
        searchFunding({ kind }, today(), options.programs),
        answers,
      );
      const count = (state: FundingFitState) =>
        ranked.filter(({ fit }) => fit.state === state).length;
      return jsonResult(
        checkFundingFitMcpOutputSchema.parse({
          programs: ranked
            .filter(
              ({ fit }) => includeNotForYou || fit.state !== "not-for-you",
            )
            .slice(0, limit)
            .map(({ program, fit }) => ({
              ...toAgentProgram(program),
              fit: {
                state: fit.state,
                label: FUNDING_FIT_LABELS[fit.state],
                checks: fit.checks,
                alsoOnTheirPage: fit.notes,
              },
            })),
          counts: {
            open: count("open"),
            check: count("check"),
            unknown: count("unknown"),
            notForYou: count("not-for-you"),
          },
          url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
          understood: answers,
          route: heading ? agentRoute(heading, answers, today()) : null,
          guidance: FIT_GUIDANCE,
        }),
      );
    },
  );
}
