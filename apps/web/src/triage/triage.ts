import { z } from "zod";

import type { TriageCase } from "./reports";

import {
  extractFromSource,
  isQuoted,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type { createStructuredResponse } from "@/services/openaiClient";

export const TriageAnswerSchema = z.object({
  likelyCause: z.string(),
  evidenceQuotes: z
    .array(z.string())
    .describe("Exact text copied from FAILURE TEXT that supports the cause"),
  suggestedFix: z.string(),
});

export type TriageAnswer = z.infer<typeof TriageAnswerSchema>;

export interface TriageAnalysis extends TriageAnswer {
  /** `model` only when every quote was found in the failure text. */
  basis: "model" | "rules" | "none";
}

export interface TriageEntry {
  case: TriageCase;
  analysis: TriageAnalysis;
  /** Why a model answer was discarded, when one was. */
  rejectedModelAnswer: string | null;
}

interface Rule {
  pattern: RegExp;
  likelyCause: string;
  suggestedFix: string;
}

/**
 * Known failure shapes from the refresh history. Each quote is the matched
 * text itself, so rule answers are grounded the same way model answers are.
 */
const RULES: readonly Rule[] = [
  {
    pattern: /OPENAI_API_KEY is not set/,
    likelyCause: "The page source needs the model and the key was missing.",
    suggestedFix:
      "Set the OPENAI_API_KEY secret for the refresh workflow; previous records are kept meanwhile.",
  },
  {
    pattern: /outside the approved host policy: \S+/,
    likelyCause:
      "A listing links to a host outside the source's approved hosts, so it was dropped on purpose.",
    suggestedFix:
      "Confirm the scan counts that rejection as policyRejected rather than missing. Allowlist the host only if it is the employer's own hiring system.",
  },
  {
    pattern: /stopped at \d+ of (?:\d+|unknown) jobs[^;—]*/,
    likelyCause:
      "The listing loop ended before the total the source itself reported.",
    suggestedFix:
      "Check pagination: a total that changes between pages, a page parameter the API ignores, or a page/job bound that is too low.",
  },
  {
    pattern: /incomplete board scan: [^—;]+/,
    likelyCause:
      "Collected plus policy-rejected listings do not add up to the board's reported total.",
    suggestedFix:
      "Compare the counts in the reason with the listing failures after it; one unexplained listing is enough to hold back the board.",
  },
  {
    pattern: /timed out after \d+ms|HTTP (?:429|5\d\d)/,
    likelyCause: "The source was slow or returned a transient server error.",
    suggestedFix:
      "Wait for the next scheduled run before changing code. If it repeats, check whether the collector is looping over pages the source ignores.",
  },
  {
    pattern: /HTTP 4(?:0[0-9]|1[0-9])/,
    likelyCause: "The source URL is missing or refuses the collector.",
    suggestedFix:
      "Open the source URL in a browser and check whether the careers page or feed moved.",
  },
  {
    pattern: /collector returned partial/,
    likelyCause: "The collector marked its read partial without recording why.",
    suggestedFix:
      "Surface the collector's detail and listing failures in the run reason so the next report explains itself.",
  },
  {
    pattern: /source count increased beyond the publication gate/,
    likelyCause: "The source grew past the 4x growth gate.",
    suggestedFix:
      "Review the observed count, then rerun the workflow with accept_growth if the growth is real.",
  },
];

export function ruleAnalysis(triageCase: TriageCase): TriageAnalysis {
  const text = triageCase.failureText.join("\n");
  for (const rule of RULES) {
    const match = rule.pattern.exec(text);
    if (match) {
      return {
        basis: "rules",
        likelyCause: rule.likelyCause,
        evidenceQuotes: [match[0].trim()],
        suggestedFix: rule.suggestedFix,
      };
    }
  }
  return {
    basis: "none",
    likelyCause:
      triageCase.failureText.length === 0
        ? "The report records no failure text for this source."
        : "No known failure pattern matched.",
    evidenceQuotes: triageCase.failureText.slice(0, 1),
    suggestedFix: "Read the full refresh report for this source.",
  };
}

const INSTRUCTIONS = `You triage one data source that failed or partially failed a scheduled refresh of Buffalo jobs and events.
Return the most likely cause, one to three evidence quotes, and a concrete fix.
Every evidence quote must be copied exactly from the FAILURE TEXT section. Do not quote the FACTS section. If the failure text does not support a cause, say that the report does not show one.
Keep likelyCause and suggestedFix to one or two sentences each.`;

function sourceText(triageCase: TriageCase): string {
  return [
    "FACTS:",
    `pipeline: ${triageCase.pipeline}`,
    `source: ${triageCase.sourceId} (${triageCase.organization})`,
    `collector: ${triageCase.collector}`,
    `status: ${triageCase.status}`,
    `observed: ${triageCase.observed}, published: ${triageCase.published}${triageCase.previous === null ? "" : `, previous: ${triageCase.previous}`}`,
    `last successful read: ${triageCase.lastSuccessfulAt ?? "unknown"}`,
    "",
    "FAILURE TEXT:",
    ...triageCase.failureText,
  ].join("\n");
}

/** Null when the answer is grounded; otherwise why it was rejected. */
export function verifyTriageAnswer(
  answer: TriageAnswer,
  failureText: readonly string[],
): string | null {
  if (answer.evidenceQuotes.length === 0) {
    return "model answer quoted no evidence";
  }
  const source = failureText.join("\n");
  const invented = answer.evidenceQuotes.filter(
    (quote) => !isQuoted(quote, source),
  );
  return invented.length === 0
    ? null
    : `model quoted text that is not in the report: ${invented.map((quote) => JSON.stringify(quote)).join(", ")}`;
}

export interface TriageOptions {
  /** False when no model is configured; every case uses the rules. */
  useModel: boolean;
  create?: typeof createStructuredResponse;
  cache?: ExtractionCache;
}

export async function triageCase(
  triageCase: TriageCase,
  options: TriageOptions,
): Promise<TriageEntry> {
  const rules = ruleAnalysis(triageCase);
  if (!options.useModel || triageCase.failureText.length === 0) {
    return { case: triageCase, analysis: rules, rejectedModelAnswer: null };
  }
  let rejectedModelAnswer: string;
  try {
    const { output } = await extractFromSource({
      schema: TriageAnswerSchema,
      schemaName: "source_triage",
      instructions: INSTRUCTIONS,
      source: sourceText(triageCase),
      sourceUrl: `report:${triageCase.pipeline}/${triageCase.sourceId}`,
      maxOutputTokens: 1_000,
      cache: options.cache,
      create: options.create,
    });
    const rejection = verifyTriageAnswer(output, triageCase.failureText);
    if (rejection === null) {
      return {
        case: triageCase,
        analysis: { basis: "model", ...output },
        rejectedModelAnswer: null,
      };
    }
    rejectedModelAnswer = rejection;
  } catch (error) {
    rejectedModelAnswer = `model call failed: ${error instanceof Error ? error.message : String(error)}`;
  }
  return { case: triageCase, analysis: rules, rejectedModelAnswer };
}

export async function triageCases(
  cases: readonly TriageCase[],
  options: TriageOptions,
): Promise<TriageEntry[]> {
  const entries: TriageEntry[] = [];
  for (const entry of cases) {
    entries.push(await triageCase(entry, options));
  }
  return entries;
}
