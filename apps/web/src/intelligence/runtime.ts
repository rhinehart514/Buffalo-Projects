import "server-only";

import { inspectContext, type ContextInput } from "./context";
import { discoverInputSchema, type PublicCorpusReader } from "./contracts";
import { discover } from "./discover";
import { intelligenceActivation } from "./policy";
import { createJevProvider } from "./providers/jev";
import { createPublicCorpusReader } from "./sources";
import { createIntelligenceStore, type IntelligenceStore } from "./store";
import {
  applyDiscovery,
  applyWorkspaceCommand,
  isOutcomeReplay,
} from "./workspace";
import { WORKSPACE_LIMITS } from "./workspaceContracts";
import {
  workspaceCommandSchema,
  workspaceViewSchema,
  type WorkspaceCommand,
  type WorkspaceView,
} from "./workspaceContracts";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { jevRunner } from "@/services/jev";

export function createIntelligenceRuntime(
  options: {
    reader?: PublicCorpusReader;
    store?: IntelligenceStore;
    now?: () => Date;
  } = {},
) {
  const reader = options.reader ?? createPublicCorpusReader();
  const store = options.store ?? createIntelligenceStore();
  const clock = options.now ?? (() => new Date());
  function providerOptions(allowProvider: boolean, mode: "shadow" | "rank") {
    const activation = intelligenceActivation();
    const allowedSourceIds = activation.allowedSourceIds;
    const enabled =
      allowProvider &&
      (mode === "rank"
        ? activation.modelRankingEnabled
        : activation.shadowEnabled) &&
      allowedSourceIds.length > 0;
    // Interactive discovery: one retry inside a six-second attempt budget.
    const run = enabled
      ? jevRunner({ timeout: 6000, retry: { maxRetries: 1 } })
      : null;
    return run
      ? { provider: createJevProvider({ run, allowedSourceIds }), mode }
      : { mode: "baseline" as const };
  }
  return {
    async inspect(input: ContextInput) {
      return inspectContext(input, reader, clock());
    },
    async discover(
      input: Parameters<typeof discover>[0],
      options: { judgment?: "baseline" | "rank" } = {},
    ) {
      const provider =
        options.judgment === "rank"
          ? providerOptions(true, "rank")
          : { mode: "baseline" as const };
      return discover(input, { reader, now: clock, ...provider });
    },
    async command(ownerId: string, raw: WorkspaceCommand) {
      const command = workspaceCommandSchema.parse(raw);
      return store.update(
        ownerId,
        command.expectedRevision,
        (current) => applyWorkspaceCommand(current, command, clock()),
        (current) => isOutcomeReplay(current, command),
      );
    },
    async view(ownerId: string): Promise<WorkspaceView> {
      // The workspace read is the account gate, so the corpus waits for it.
      const workspace = await store.read(ownerId);
      const corpus = await reader.read(clock());
      const byId = new Map(corpus.records.map((record) => [record.id, record]));
      const items = await Promise.all(
        workspace.receipts
          .filter((receipt) => receipt.status !== "dismissed")
          .slice(-50)
          .reverse()
          .map(async (receipt) => {
            const candidate = byId.get(receipt.recordId);
            let record = null;
            if (candidate?.version === receipt.recordVersion) {
              try {
                record = await reader.revalidate(candidate, clock());
              } catch {
                /* Unavailable is not permission to reconstruct content. */
              }
            }
            if (record?.version !== receipt.recordVersion) {
              record = null;
            }
            return {
              receipt,
              record,
              availability: record
                ? ("current" as const)
                : ("unavailable" as const),
            };
          }),
      );
      // Close a deletion/revocation race after potentially slow public reads.
      const final = await store.read(ownerId);
      if (final.revision !== workspace.revision) {
        throw new BuildConflict();
      }
      return workspaceViewSchema.parse({
        workspace,
        items,
        privacy:
          "Private to your account. Intentions and activity are not published or sent to partners. Outcomes are your reports, not independently verified results. You can export or clear this workspace.",
      });
    },
    async refresh(
      ownerId: string,
      expectedRevision: number,
      intentId: string,
      allowProvider = false,
    ) {
      let current = await store.read(ownerId);
      if (current.revision !== expectedRevision) {
        throw new BuildConflict();
      }
      const intent = current.intents.find((value) => value.id === intentId);
      if (!intent?.active) {
        throw new BuildForbidden();
      }
      const input = discoverInputSchema.parse({
        request: intent.request,
        criteria: intent.criteria,
        allowExternalProcessing: intent.allowExternalProcessing,
        limit: 20,
      });
      const provider = providerOptions(
        allowProvider && intent.allowExternalProcessing,
        "shadow",
      );
      if (provider.provider) {
        current = await store.update(ownerId, expectedRevision, (workspace) => {
          const day = clock().toISOString().slice(0, 10);
          const reserved =
            workspace.externalBudget.day === day
              ? workspace.externalBudget.reserved
              : 0;
          if (reserved >= WORKSPACE_LIMITS.externalReviewsPerDay) {
            throw new BuildInvalid(
              "Daily external-review budget reached. Local discovery is still available.",
            );
          }
          return {
            ...workspace,
            revision: workspace.revision + 1,
            externalBudget: { day, reserved: reserved + 1 },
          };
        });
      }
      const result = await discover(input, { reader, now: clock, ...provider });
      const next = await store.update(ownerId, current.revision, (workspace) =>
        applyDiscovery(workspace, intentId, result, clock()),
      );
      const seenIds = new Set(current.seen.map((item) => item.id));
      return {
        revision: next.revision,
        added: next.receipts.filter((receipt) => !seenIds.has(receipt.id))
          .length,
        coverage: result.coverage,
        mode: result.mode,
      };
    },
    async export(ownerId: string) {
      return {
        exportedAt: clock().toISOString(),
        workspace: await store.read(ownerId),
        scope:
          "All currently retained private intelligence data. This is not an export of original Projects, WorkEntries or other users' records.",
      };
    },
    async due() {
      return store.due(clock(), WORKSPACE_LIMITS.dueWatches);
    },
    async defer(ownerId: string) {
      await store.defer(ownerId, new Date(clock().getTime() + 30 * 60_000));
    },
    async nextIntent(ownerId: string) {
      const workspace = await store.read(ownerId);
      const active = workspace.intents.filter((intent) => intent.active);
      const intent = active[workspace.checkCursor % Math.max(active.length, 1)];
      return intent
        ? { expectedRevision: workspace.revision, intentId: intent.id }
        : null;
    },
  };
}
/** Cron does bounded, conflict-safe local evaluation. No outbound notification or paid provider. */
export async function runDueWatches() {
  const runtime = createIntelligenceRuntime();
  const owners = await runtime.due();
  let completed = 0;
  let failed = 0;
  for (const ownerId of owners) {
    try {
      const next = await runtime.nextIntent(ownerId);
      if (next) {
        await runtime.refresh(ownerId, next.expectedRevision, next.intentId);
        completed++;
      }
    } catch {
      failed++;
      try {
        await runtime.defer(ownerId);
      } catch {
        /* Reported failure; no replacement state is created. */
      }
    }
  }
  return {
    scanned: owners.length,
    completed,
    failed,
    limit: WORKSPACE_LIMITS.dueWatches,
    delivery: "private_in_app_only",
    paidCalls: 0,
  };
}
