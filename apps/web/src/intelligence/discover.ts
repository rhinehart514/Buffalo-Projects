import type { z } from "zod";

import {
  discoverInputSchema,
  discoveryOutputSchema,
  judgmentSchema,
  INTELLIGENCE_VERSION,
  POLICY_VERSION,
  type DiscoveryOutput,
  type JudgmentProvider,
  type PublicCorpusReader,
} from "./contracts";
import { baselineJudgment, decide } from "./policy";
import { eligible, retrieve } from "./retrieval";

export interface DiscoveryDependencies {
  readonly reader: PublicCorpusReader;
  readonly provider?: JudgmentProvider;
  readonly mode?: "baseline" | "shadow" | "rank";
  readonly now?: () => Date;
}
export async function discover(
  rawInput: z.input<typeof discoverInputSchema>,
  dependencies: DiscoveryDependencies,
): Promise<DiscoveryOutput> {
  const input = discoverInputSchema.parse(rawInput);
  const now = (dependencies.now ?? (() => new Date()))();
  const corpus = await dependencies.reader.read(now);
  const retrieved = retrieve(corpus.records, input, now);
  const baseline = new Map(
    retrieved.candidates.map((candidate) => [
      candidate.record.id,
      baselineJudgment(candidate, input, now),
    ]),
  );
  let mode: DiscoveryOutput["mode"] = "baseline";
  let provider: DiscoveryOutput["provider"] = {
    calls: 0,
    inputTokens: 0,
    outputTokens: 0,
    latencyMs: 0,
    accounting: "not_called",
    failure: null,
  };
  const modelCandidates = retrieved.candidates
    .filter((candidate) => dependencies.provider?.canProcess(candidate.record))
    .slice(0, 24);
  const useProvider =
    dependencies.provider &&
    input.allowExternalProcessing &&
    dependencies.mode !== "baseline";
  if (useProvider && dependencies.provider && modelCandidates.length) {
    const providerStarted = performance.now();
    try {
      const verified = (
        await Promise.all(
          modelCandidates.map(async (candidate) => {
            const current = await dependencies.reader.revalidate(
              candidate.record,
              now,
            );
            return current?.version === candidate.record.version
              ? current
              : null;
          }),
        )
      ).filter((record) => record !== null);
      if (!verified.length) {
        throw new Error("No approved current candidate remains");
      }
      const batch = await dependencies.provider.judge(input, verified, now);
      const expected = new Map(
        verified.map((candidate) => [candidate.id, candidate.version]),
      );
      const returned = new Set<string>();
      for (const rawJudgment of batch.judgments) {
        const judgment = judgmentSchema.parse(rawJudgment);
        if (judgment.provider !== "typesafe") {
          throw new Error("Unexpected provider identity");
        }
        if (
          expected.get(judgment.recordId) !== judgment.recordVersion ||
          returned.has(judgment.recordId)
        ) {
          throw new Error("Provider contract mismatch");
        }
        returned.add(judgment.recordId);
      }
      if (returned.size !== expected.size) {
        throw new Error("Provider omitted a decision");
      }
      for (const judgment of batch.judgments) {
        baseline.set(judgment.recordId, judgment);
      }
      provider = {
        calls: batch.calls,
        inputTokens: batch.inputTokens,
        outputTokens: batch.outputTokens,
        latencyMs: batch.latencyMs,
        accounting: "reported_usage",
        failure: null,
      };
      mode = dependencies.mode === "rank" ? "typesafe" : "shadow";
    } catch {
      // Provider payloads may contain user text or credentials. Never return/log them.
      provider = {
        calls: null,
        inputTokens: null,
        outputTokens: null,
        latencyMs: Math.round(performance.now() - providerStarted),
        accounting: "unknown_after_failure",
        failure: "provider_unavailable_or_invalid",
      };
      mode = "fallback";
    }
  }
  const ranked = retrieved.candidates
    .flatMap((candidate) => {
      const judgment = baseline.get(candidate.record.id)!;
      const match = decide(
        candidate,
        judgment,
        now,
        mode === "typesafe" && judgment.provider === "typesafe",
      );
      return match ? [match] : [];
    })
    .sort(
      (a, b) =>
        b.rankScore - a.rankScore || a.record.id.localeCompare(b.record.id),
    );
  // A stale cached match never overrides a source owner's withdrawal. Recheck the
  // full shortlist, not just the first K, so removed records can be replaced.
  const checked = await Promise.all(
    ranked.map(async (match) => {
      try {
        const current = await dependencies.reader.revalidate(match.record, now);
        if (
          !current ||
          current.version !== match.record.version ||
          !eligible(current, input, now)
        ) {
          return null;
        }
        return { ...match, record: current };
      } catch {
        return null;
      }
    }),
  );
  const matches = checked
    .filter((match) => match !== null)
    .slice(0, input.limit);
  return discoveryOutputSchema.parse({
    version: INTELLIGENCE_VERSION,
    request: input.request,
    queriedAt: now.toISOString(),
    mode,
    policyVersion: POLICY_VERSION,
    matches,
    coverage: corpus.coverage,
    counts: {
      scanned: corpus.records.length,
      eligible: retrieved.eligibleCount,
      candidates: retrieved.candidates.length,
      evaluated: [...baseline.values()].filter(
        (judgment) => judgment.provider === "typesafe",
      ).length,
      returned: matches.length,
    },
    provider,
    boundaries: [
      "Results are public source projections, not a comprehensive inventory of Buffalo. Coverage is reported by kind.",
      "Source owners control availability, eligibility, access and decisions. A match grants no permission and sends no message.",
      "Query time is not source verification time. Unknown and stale evidence stay visible.",
      "This search does not save your request. Saved intentions and watches require your signed-in account.",
      "Jev probabilities are not guarantees. No model confidence can authorize publishing, applications, introductions or notifications.",
    ],
  });
}
