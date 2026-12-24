#!/usr/bin/env tsx
/**
 * Emails saved-search digests and saved-event alerts after a refresh. Run it
 * after `pnpm data:changes`, which advances the first-seen ledger and writes
 * artifacts/data-changes.json.
 *
 *   pnpm alerts:digest            send; records how far each person was checked
 *   pnpm alerts:digest --dry-run  render every email into artifacts/alerts-digest.json;
 *                                 sends nothing and writes nothing to Firestore
 *   pnpm alerts:digest --dry-run --subscribers=<file.json>
 *                                 sample subscribers instead of Firestore
 *
 * Recipients are Builders with saved searches or live "tell me" interests
 * (verified account address only) and legacy email-only subscribers who
 * confirmed from their inbox. People with an interest and no alert settings
 * hear weekly. The same matches show in the app (/api/interest/matches),
 * which needs no mail.
 *
 * Sending needs FIREBASE_SERVICE_ACCOUNT_BASE64, UNSUBSCRIBE_SECRET, and a
 * mail provider: RESEND_API_KEY (primary; RESEND_FROM optional), or
 * SMTP_USER with SMTP_PASS as the fallback. TYPESAFE_API_KEY adds Jev's relevance judgment; without it, only
 * the typed filters' precise matches are sent.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  ALERT_LAYERS,
  DIGEST_FREQUENCIES,
  type SavedSearch,
} from "../src/alerts/contracts";
import { digestAudience } from "../src/alerts/audience";
import { deliverDigests } from "../src/alerts/deliver";
import {
  buildDigests,
  jevRelevanceJudge,
  jevReinterpreter,
} from "../src/alerts/digest";
import { firestoreEmailAlertsStore } from "../src/alerts/emailSubscriptionStore";
import { configuredMailer, type Mailer } from "../src/services/mailer";
import { firestoreAlertsStore, type Subscriber } from "../src/alerts/store";
import {
  SavedEventAlertSchema,
  type SavedEventAlert,
} from "../src/events/changeAlerts";
import {
  listNotifyInterests,
  markInterestNotified,
  readInterestNotified,
  type InterestNotified,
} from "../src/interest/store";
import { FirstSeenLedgerSchema } from "../src/changes/firstSeen";
import { buildLocalSearchIntent } from "../src/search/publicSearch";
import { bundledBuffaloNow } from "../src/queries/buffaloNow";
import {
  emptyJevStats,
  jevRunner,
  rateLimited,
  type JevRunner,
} from "../src/services/jev";
import { getSiteUrl } from "@/lib/siteOrigin";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER_PATH = join(appRoot, bundledSnapshotFile("firstSeen"));
const CHANGES_PATH = join(appRoot, "artifacts", "data-changes.json");
const OUTPUT_PATH = join(appRoot, "artifacts", "alerts-digest.json");

/** A hand-written subscriber for dry runs: plain queries, read like a new save. */
const SampleSubscribersSchema = z.array(
  z.object({
    uid: z.string(),
    email: z.email(),
    frequency: z.enum(DIGEST_FREQUENCIES).default("daily"),
    savedEventAlerts: z.boolean().default(true),
    checkedThrough: z.iso.datetime().nullable().default(null),
    searches: z.array(
      z.object({
        query: z.string().min(2),
        layers: z.array(z.enum(ALERT_LAYERS)).min(1),
        createdAt: z.iso.datetime(),
      }),
    ),
    savedEventIds: z.array(z.string()).default([]),
  }),
);

function argument(name: string): string | null {
  const prefix = `--${name}=`;
  return (
    process.argv
      .find((value) => value.startsWith(prefix))
      ?.slice(prefix.length) ?? null
  );
}

function readSavedEventAlerts(): SavedEventAlert[] {
  if (!existsSync(CHANGES_PATH)) {
    console.warn(
      "artifacts/data-changes.json not found; no saved-event alerts",
    );
    return [];
  }
  return z
    .object({ savedEventAlerts: z.array(SavedEventAlertSchema) })
    .parse(JSON.parse(readFileSync(CHANGES_PATH, "utf8"))).savedEventAlerts;
}

function readSamples(path: string): {
  subscribers: Subscriber[];
  addresses: Map<string, string>;
} {
  const samples = SampleSubscribersSchema.parse(
    JSON.parse(readFileSync(path, "utf8")),
  );
  return {
    subscribers: samples.map((sample) => ({
      uid: sample.uid,
      preferences: {
        frequency: sample.frequency,
        savedEventAlerts: sample.savedEventAlerts,
        checkedThrough: sample.checkedThrough,
        updatedAt: sample.searches[0]?.createdAt ?? new Date().toISOString(),
      },
      searches: sample.searches.map(
        (search, index): SavedSearch => ({
          id: `${sample.uid}-${index}`,
          query: search.query,
          intent: buildLocalSearchIntent(search.query),
          mode: "local",
          layers: search.layers,
          createdAt: search.createdAt,
        }),
      ),
      savedEventIds: sample.savedEventIds,
    })),
    addresses: new Map(samples.map((sample) => [sample.uid, sample.email])),
  };
}

function counted(run: JevRunner, stats = emptyJevStats()) {
  const wrapped: JevRunner = async (request) => {
    const result = await run(request);
    stats.calls += 1;
    stats.inputTokens += result.usage.input_tokens;
    stats.outputTokens += result.usage.output_tokens;
    return result;
  };
  return { run: wrapped, stats };
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const samplePath = argument("subscribers");
  if (samplePath && !dryRun) {
    throw new Error("--subscribers is for dry runs only");
  }
  const now = new Date().toISOString();
  const ledger = FirstSeenLedgerSchema.parse(
    JSON.parse(readFileSync(LEDGER_PATH, "utf8")),
  );
  const savedEventAlerts = readSavedEventAlerts();
  const projection = bundledBuffaloNow(now.slice(0, 10), now);

  let mailer: Mailer | null = null;
  if (!dryRun) {
    mailer = await configuredMailer();
    if (!mailer) {
      throw new Error(
        "Set RESEND_API_KEY (or SMTP_USER and SMTP_PASS) to send alerts.",
      );
    }
  }

  const { adminAuth, adminDb } = await import("../src/services/firebaseAdmin");
  const site = getSiteUrl();
  const audience = digestAudience({
    builders: firestoreAlertsStore(adminDb, adminAuth),
    email: firestoreEmailAlertsStore(adminDb),
    site,
    dryRun,
  });
  const sample = samplePath ? readSamples(samplePath) : null;
  const subscribers =
    sample?.subscribers ??
    (await audience.loadSubscribers(
      savedEventAlerts.map((alert) => alert.savedItemId),
    ));

  // "Tell me" interests: live ones only, skipped in sample dry runs.
  const interests = sample
    ? []
    : await listNotifyInterests({ now: new Date(now) });
  const interestUids = [...new Set(interests.map((interest) => interest.uid))];
  const interestState = new Map<string, InterestNotified>(
    await Promise.all(
      interestUids.map(
        async (uid) => [uid, await readInterestNotified(uid)] as const,
      ),
    ),
  );
  const interestFrequency = new Map(
    [...(await audience.preferencesOf(interestUids))].map(
      ([uid, preferences]) => [uid, preferences.frequency] as const,
    ),
  );

  const live = jevRunner();
  const jev = live ? counted(rateLimited(live, 600)) : null;
  const started = Date.now();
  const { digests, reinterpreted } = await buildDigests({
    subscribers,
    projection,
    ledger,
    savedEventAlerts,
    judge: jev ? jevRelevanceJudge(jev.run) : null,
    interpret: jev ? jevReinterpreter(jev.run) : null,
    interests,
    interestState,
    interestFrequency,
    now: new Date(now),
  });
  if (!dryRun) {
    for (const { uid, search } of reinterpreted) {
      await audience.updateSearchIntent(uid, search);
    }
  }

  const addresses =
    sample?.addresses ??
    (await audience.recipients(digests.map((digest) => digest.uid)));
  const report = await deliverDigests({
    digests,
    store: audience,
    interests: {
      markNotified: (uid, mark) =>
        markInterestNotified(
          uid,
          { sent: mark.sent, checkedThrough: mark.checkedThrough },
          new Set(mark.liveKeys),
        ),
    },
    addresses,
    site,
    links: audience.links,
    mailer,
  });

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(
    OUTPUT_PATH,
    `${JSON.stringify(
      {
        generatedAt: now,
        ledgerUpdatedAt: ledger.updatedAt,
        subscribers: subscribers.length,
        savedEventAlerts: savedEventAlerts.length,
        reinterpreted: reinterpreted.length,
        jev: jev?.stats ?? null,
        elapsedMs: Date.now() - started,
        ...report,
      },
      null,
      2,
    )}\n`,
  );
  console.log(
    `${dryRun ? "dry run: " : ""}${report.evaluated} evaluated, ${report.emails.length} emails${dryRun ? " rendered" : ` (${report.sent} sent, ${report.failed} failed, ${report.recordFailed} not recorded)`}, ${report.empty} empty, ${report.noAddress} without a verified address -> ${OUTPUT_PATH}`,
  );
  if (report.failed || report.recordFailed) {
    process.exitCode = 1;
  }
}

await main();
