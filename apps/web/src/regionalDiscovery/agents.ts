import { z } from "zod";

import { acquireSource } from "./acquire";
import type { RegionalDiscoveryEngine } from "./engine";
import { resolveRecord } from "./graph";
import { applyRecipe, recipeSchema } from "./recipes";

export const proposalSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("investigation"),
      taskId: z.string(),
      evidenceObservationId: z.string(),
      disposition: z.enum(["retry", "park", "unsupported"]),
      reason: z.string().min(1).max(4000),
    })
    .strict(),
  z
    .object({
      action: z.literal("source"),
      taskId: z.string(),
      url: z.url(),
      evidenceObservationId: z.string(),
      reason: z.string().min(1).max(1000),
    })
    .strict(),
  z
    .object({
      action: z.literal("recipe"),
      taskId: z.string(),
      evidenceObservationId: z.string(),
      recipe: recipeSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("hypothesis"),
      taskId: z.string(),
      evidenceObservationId: z.string(),
      claim: z.string().min(1).max(4000),
    })
    .strict(),
]);
export type AgentProposal = z.infer<typeof proposalSchema>;
export type ProposalReviewResult =
  | { action: "source"; accepted: boolean; authority: string }
  | {
      action: "investigation";
      accepted: true;
      disposition: "retry" | "park" | "unsupported";
      reason: string;
      nextReviewAt: string;
      authority: string;
    }
  | {
      action: "hypothesis";
      accepted: true;
      status: "inferred";
      claim: string;
      evidenceObservationId: string;
      publication: string;
    }
  | {
      action: "recipe";
      accepted: true;
      records: number;
      inRegion: number;
      verifiedRuns: number;
      validationRequests: number;
      validationBytes: number;
      validationDurationMs: number;
      authority: string;
    };
export interface ProposalReviewDependencies {
  acquire?: typeof acquireSource;
}

/** Agents can propose acquisition paths and interpretations. Source evidence is
 * required; proposals never grant publication/access, execute generated code,
 * silently merge entities, or convert hypotheses into verified records. */
export async function reviewProposal(
  engine: RegionalDiscoveryEngine,
  input: AgentProposal,
  dependencies: ProposalReviewDependencies = {},
): Promise<ProposalReviewResult> {
  const proposal = proposalSchema.parse(input);
  const { store } = engine;
  const task = store.pendingTask(proposal.taskId);
  if (!task) {
    throw new Error("Proposal requires a pending agent task");
  }
  const observation = store.taskEvidence(
    proposal.evidenceObservationId,
    String(task["source_url"]),
  );
  if (!observation) {
    throw new Error("Proposal evidence must belong to the task source");
  }
  function complete(result: ProposalReviewResult): ProposalReviewResult {
    store.resolveTask(proposal.taskId, JSON.stringify({ proposal, result }));
    return result;
  }
  if (proposal.action === "source") {
    const parent = String(task["source_url"]);

    return complete({
      action: proposal.action,
      accepted: engine.addSource(
        proposal.url,
        parent,
        proposal.reason,
        store.sourceDepth(parent) + 1,
      ),
      authority: "acquisition policy still required",
    });
  } else if (proposal.action === "investigation") {
    const delay = proposal.disposition === "retry" ? 3600000 : 7 * 86400000;
    store.scheduleSourceReview(
      String(task["source_url"]),
      Date.now() + delay,
      proposal.reason,
    );
    return complete({
      action: proposal.action,
      accepted: true,
      disposition: proposal.disposition,
      reason: proposal.reason,
      nextReviewAt: new Date(Date.now() + delay).toISOString(),
      authority: "No access-policy override; no verified claim created",
    });
  } else if (proposal.action === "hypothesis") {
    return complete({
      action: proposal.action,
      accepted: true,
      status: "inferred",
      claim: proposal.claim,
      evidenceObservationId: proposal.evidenceObservationId,
      publication: "private operator task only",
    });
  } else {
    if (proposal.recipe.sourceUrl !== task["source_url"]) {
      throw new Error("Recipe must target the task source");
    }
    const acquired = await (dependencies.acquire ?? acquireSource)(
      proposal.recipe.sourceUrl,
    );
    if (acquired.status !== "ok" || !acquired.body) {
      throw new Error(
        `Recipe validation acquisition failed: ${acquired.reason ?? acquired.status}`,
      );
    }
    const extraction = applyRecipe(
      {
        url: acquired.url,
        body: acquired.body,
        contentType: acquired.contentType ?? "",
        observedAt: acquired.observedAt,
      },
      proposal.recipe,
    );
    const inRegion = extraction.records.filter(
      (record) =>
        resolveRecord(record, acquired.url, engine.region.terms).inRegion,
    ).length;
    if (!inRegion) {
      throw new Error("Recipe has no records with explicit region evidence");
    }
    store.registerRecipe(proposal.recipe, proposal.evidenceObservationId);
    return complete({
      action: proposal.action,
      accepted: true,
      records: extraction.records.length,
      inRegion,
      verifiedRuns: 0,
      validationRequests: acquired.requests,
      validationBytes: acquired.bytes,
      validationDurationMs: acquired.durationMs,
      authority: "data-only integration, fresh cycle still required",
    });
  }
}
