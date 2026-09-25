// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPAN CHOICE
// Code proposes candidate spans of a source; Jev chooses one of them or
// "none". A choice, not a yes/no per span, because yes/no questions are
// answered independently and several plausible spans all score high.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import { choice, type JevAnswers } from "@/services/jev";

const NONE = "none";
const OPTION = "option_";

/** A choice between `labels` (what Jev reads for each span) and "none". */
export function spanChoice(
  ask: string,
  labels: readonly string[],
  none: string,
) {
  return choice(ask, {
    ...Object.fromEntries(
      labels.map((label, index) => [`${OPTION}${index}`, label]),
    ),
    [NONE]: none,
  });
}

/**
 * The reviewed selection rule for a span choice: take Jev's top option only
 * when it is a span (not "none") with at least `floor`. A choice's
 * probabilities sum to 1, so a floor of 0.6 also means the winner leads the
 * runner-up by at least 0.2. Calibrated on the recorded page fixtures
 * (pnpm events:page-eval), where every picked span scored 0.87 or more.
 */
export const SPAN_PICK_RULE = { floor: 0.6 } as const;

const SpanChoiceAnswerSchema = z.object({
  type: z.literal("choice"),
  probabilities: z.record(z.string(), z.number().min(0).max(1)),
});

/** Index of the one clear winner, or null. The answer is parsed, not trusted. */
export function pickSpan(
  answer: JevAnswers[string] | undefined,
  rule: { floor: number } = SPAN_PICK_RULE,
): number | null {
  const { probabilities } = SpanChoiceAnswerSchema.parse(answer);
  const [top] = Object.entries(probabilities).sort(
    ([, left], [, right]) => right - left,
  );
  return top && top[0].startsWith(OPTION) && top[1] >= rule.floor
    ? Number(top[0].slice(OPTION.length))
    : null;
}
