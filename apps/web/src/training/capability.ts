import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import {
  APPRENTICESHIPS_PATH,
  listTraining,
  trainingCheckedAt,
} from "./catalog";
import { TRAINING_FACT_FIELDS, TRAINING_FACT_LABELS } from "./contracts";

import { defineCapability } from "@/kernel/contract";
import { means } from "@/kernel/shape";
import { agentPageUrl } from "@/lib/publicPages";
import { closestWords, matchesWords } from "@/lib/wordMatch";

const inputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("A trade, a school or a town: welding, nurse aide, Olean."),
    kind: z
      .enum(["apprenticeship", "class"])
      .optional()
      .describe("class: a school's or employer's course, paid or not."),
    status: z
      .enum(["open", "later", "closed"])
      .optional()
      .describe("Apprenticeships only: whether it takes applications today."),
    limit: cappedLimit(50, 10),
  })
  .strict();

const quoted = {
  text: z.string(),
  url: z.url(),
  checkedAt: z.iso.date(),
};

const outputSchema = z.object({
  programs: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["apprenticeship", "class"]),
      name: z.string(),
      provider: z.string(),
      towns: z.array(means("town", z.string())),
      trades: z
        .array(z.string())
        .describe(
          "The occupations it trains for, as get_pay_by_role takes them.",
        ),
      applications: z
        .object({
          status: z.enum(["open", "later", "closed"]),
          opens: z.iso.date(),
          closes: means("deadline", z.iso.date()),
          opensAgain: z.iso.date().nullable(),
          places: z.string().nullable(),
          how: z.string(),
          quotes: z.array(z.string()),
          url: z.url(),
          checkedAt: z.iso.date(),
        })
        .nullable()
        .describe("From the state's notice. Null for a class."),
      facts: z.array(
        z.object({
          field: z.enum(TRAINING_FACT_FIELDS),
          ...quoted,
          quote: z.string(),
        }),
      ),
      url: z.url().describe("The provider's page, or the state's notice."),
    }),
  ),
  total: z.number().int().min(0),
  relaxed: z
    .object({ droppedWords: z.string(), keptWords: z.string() })
    .nullable()
    .describe("Set when no program matched every word."),
  checkedAt: z.iso.date().nullable(),
  url: z.url(),
  guidance: z.string(),
});

const GUIDANCE =
  "Every line is quoted from the provider's own page or the state's apprenticeship notice on checkedAt. A field that is missing means the page doesn't say: tell the person to ask. Places can be shared across several regions, as `places` says. The program decides who gets in; never say a person qualifies. This is not every program in the region.";

export const findTraining = defineCapability({
  name: "find_training",
  title: "Find trade training and apprenticeships in Buffalo and WNY",
  about:
    "Where someone in WNY can learn a trade: apprenticeships with the days each takes applications, how to apply and how many places, and classes and paid training for nursing, medical, building, factory and driving jobs, with cost, length and start dates where the provider's page says.",
  by: "Buffalo Projects",
  effect: "reads",
  input: inputSchema,
  output: outputSchema,
  path: APPRENTICESHIPS_PATH,
  run: async ({ query = "", kind, status, limit }, { today }) => {
    const listed = listTraining(today);
    const pool = listed.filter(
      ({ applications }) =>
        (!kind || (kind === "apprenticeship") === (applications !== null)) &&
        (!status || applications?.state === status),
    );
    const matching = (text: string) =>
      pool.filter((program) =>
        matchesWords(
          [
            program.name,
            program.provider,
            ...program.towns,
            ...program.trades,
            program.applications
              ? "apprenticeship union"
              : "class course school",
            ...program.facts.flatMap(({ field, text: said, quote }) => [
              TRAINING_FACT_LABELS[field],
              said,
              quote,
            ]),
          ],
          text,
        ),
      );
    let found = matching(query);
    let relaxed: z.input<typeof outputSchema>["relaxed"] = null;
    if (query && found.length === 0 && pool.length > 0) {
      const closest = await closestWords(
        query,
        (text) => matching(text).length,
      );
      if (closest) {
        found = matching(closest.kept);
        relaxed = { droppedWords: closest.dropped, keptWords: closest.kept };
      }
    }
    return {
      programs: found.slice(0, limit).map((program) => ({
        id: program.id,
        kind: program.applications
          ? ("apprenticeship" as const)
          : ("class" as const),
        name: program.name,
        provider: program.provider,
        towns: program.towns,
        trades: program.trades.map((trade) => trade.replaceAll("-", " ")),
        applications: program.applications
          ? {
              status: program.applications.state,
              opensAgain: program.applications.next?.opens ?? null,
              ...program.applications.window,
            }
          : null,
        facts: program.facts.map(({ field, text, quote, url, checkedAt }) => ({
          field,
          text,
          quote,
          url,
          checkedAt,
        })),
        url: program.url,
      })),
      total: found.length,
      relaxed,
      checkedAt: trainingCheckedAt(listed),
      url: agentPageUrl(APPRENTICESHIPS_PATH),
      guidance: GUIDANCE,
    };
  },
});
