import {
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { dirname, resolve } from "node:path";

import { z } from "zod";

import type { RegionalDiscoveryEngine } from "../regionalDiscovery/engine";
import { canonicalUrl, stableHash } from "../regionalDiscovery/graph";
import { isWorthReadingType } from "../regionalDiscovery/worthReading";

import { listCatalog } from "./catalog";
import { opportunitySchema, type ActionOpportunity } from "./contracts";
import { verifyOpportunity } from "./verification";

type Engine = RegionalDiscoveryEngine;
const evidenceRecordSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  source_url: z.string(),
  canonical_url: z.string(),
  first_seen: z.string(),
  last_seen: z.string(),
  data: z.string(),
  hash: z.string(),
  observation_id: z.string(),
  observed_at: z.string(),
});
const proposalRowSchema = z.object({
  id: z.string(),
  revision: z.number(),
  status: z.string(),
  definition: z.string(),
  verification: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  published_at: z.string().nullable(),
});
const taskRowSchema = z.object({
  id: z.string(),
  evidence: z.string(),
  status: z.enum(["pending", "resolved"]),
  result: z.string().nullable(),
});
const taskEvidenceSchema = z.object({
  recordIds: z.array(z.string()).optional(),
  observationIds: z.array(z.string()).optional(),
});
const taskResultSchema = z.object({ opportunityId: z.string().optional() });
const verificationReceiptSchema = z.object({
  status: z.enum(["verified", "expired", "unavailable", "needs-review"]),
  checkedAt: z.string(),
  reasons: z.array(z.string()),
  sources: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      status: z.enum(["verified", "unavailable", "changed"]),
      checkedAt: z.string(),
      contentHash: z.string().optional(),
    }),
  ),
});
type ProposalRow = z.infer<typeof proposalRowSchema>;

function initialize(engine: Engine) {
  engine.store.db.exec(
    `CREATE TABLE IF NOT EXISTS opportunity_proposals(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,status TEXT NOT NULL,definition TEXT NOT NULL,verification TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,published_at TEXT)`,
  );
}
const questions = {
  whoCouldAct: "Who can act, and what eligibility remains unproved?",
  whatCanCreate:
    "What useful working output can a person create from this evidence?",
  whatNeedsVerification:
    "Which facts, deadlines, permissions, demand and practical constraints need fresh verification?",
  cheapestTest:
    "What is the smallest authorized action that tests whether someone benefits?",
};
/** Produces investigation briefs, never invented opportunities or public claims. */
export function enqueueOpportunityResearch(
  engine: Engine,
  options: { limit?: number } = {},
) {
  initialize(engine);
  const limit = Math.min(50, Math.max(0, Math.trunc(options.limit ?? 12)));
  if (!Number.isFinite(limit)) {
    throw new Error("Research limit must be finite");
  }
  const db = engine.store.db;
  const rows = z
    .array(evidenceRecordSchema)
    .parse(
      db
        .prepare(
          `SELECT r.*,v.observation_id,o.observed_at FROM records r JOIN versions v ON v.record_id=r.id AND v.hash=r.hash JOIN observations o ON o.id=v.observation_id JOIN sources s ON s.url=r.source_url WHERE r.region=? AND o.status='ok' GROUP BY r.id ORDER BY r.last_seen DESC,s.gain/(1.0+s.cost_ms/1000.0) DESC LIMIT ?`,
        )
        .all(engine.region.id, Math.max(limit * 8, limit)),
    );
  let created = 0,
    crossSource = 0;
  const covered = new Set<string>();
  for (const row of rows) {
    if (created >= limit) {
      break;
    }
    if (covered.has(row.id) || !isWorthReadingType(row.type)) {
      continue;
    }
    // Only actual common graph objects connect records. A shared word or inferred buyer need does not.
    const neighbors = z
      .array(evidenceRecordSchema)
      .parse(
        db
          .prepare(
            `SELECT DISTINCT r.*,v.observation_id,o.observed_at FROM edges a JOIN edges b ON b.object=a.object AND b.subject<>a.subject JOIN records r ON r.id=b.subject JOIN versions v ON v.record_id=r.id AND v.hash=r.hash JOIN observations o ON o.id=v.observation_id WHERE a.subject=? AND r.region=? AND r.source_url<>? AND a.status='verified' AND b.status='verified' AND o.status='ok' GROUP BY r.id LIMIT 3`,
          )
          .all(row.id, engine.region.id, row.source_url),
      );
    const group = [row, ...neighbors];
    const identity = stableHash(
      group
        .map((r) => ({ id: r.id, hash: r.hash }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    );
    const reason = `Investigate productive action from evidence ${identity.slice(0, 24)}`;
    const exists = db
      .prepare(
        "SELECT id FROM tasks WHERE role='opportunity-reasoning' AND reason=?",
      )
      .get(reason);
    if (exists) {
      continue;
    }
    const evidence = {
      recordIds: group.map((r) => r.id),
      observationIds: [...new Set(group.map((r) => r.observation_id))],
      sourceUrls: [...new Set(group.map((r) => r.source_url))],
      records: group.map((r) => ({
        id: r.id,
        title: r.title,
        declaredType: r.type,
        canonicalUrl: r.canonical_url,
        sourceUrl: r.source_url,
        firstObservedAt: r.first_seen,
        lastObservedAt: r.last_seen,
        sourceDeclaredTime: "unknown; inspect original evidence",
        data: z.json().parse(JSON.parse(r.data)),
      })),
      connection: neighbors.length
        ? "Shared source-asserted graph object; no partnership or demand inferred."
        : "Single-source investigation; no cross-domain connection established.",
      questions,
      constraints: [
        "First observation is not a new opening. Historical awards are not open funding.",
        "Keep observed facts, source assertions, hypotheses and unsupported claims separate.",
        "No outreach, spending, application submission, private-person indexing or public organization inference.",
        "Propose an actual starting artifact and an outcome observation; generated ideas are not outcomes.",
      ],
    };
    engine.task(row.source_url, "opportunity-reasoning", reason, evidence);
    created++;
    if (neighbors.length) {
      crossSource++;
    }
    group.forEach((r) => covered.add(r.id));
  }
  return {
    created,
    crossSource,
    scope:
      "Private operator investigation tasks only; no opportunities published.",
  };
}
function assertProvenance(engine: Engine, opportunity: ActionOpportunity) {
  const db = engine.store.db;
  const { recordIds, observationIds } = opportunity.discovery;
  if (
    !recordIds.length ||
    !observationIds.length ||
    !opportunity.discovery.reasoning.trim()
  ) {
    throw new Error(
      "Discovery records, observations and a reasoning trace are required",
    );
  }
  const urls = new Set<string>();
  for (const id of recordIds) {
    const record = db
      .prepare(
        "SELECT source_url,canonical_url FROM records WHERE id=? AND region=?",
      )
      .get(id, engine.region.id);
    if (!record) {
      throw new Error("Unknown regional discovery record");
    }
    for (const field of ["source_url", "canonical_url"]) {
      const url = canonicalUrl(String(record[field]));
      if (url) {
        urls.add(url);
      }
    }
    const linked = db
      .prepare(`SELECT observation_id FROM versions WHERE record_id=?`)
      .all(id)
      .some((v) => observationIds.includes(String(v["observation_id"])));
    if (!linked) {
      throw new Error("Every record needs its actual observation provenance");
    }
  }
  for (const id of observationIds) {
    const observation = db
      .prepare(
        "SELECT o.source_url,c.response_url FROM observations o LEFT JOIN observation_context c ON c.observation_id=o.id JOIN sources s ON s.url=o.source_url WHERE o.id=? AND o.status='ok' AND s.region=?",
      )
      .get(id, engine.region.id);
    if (!observation) {
      throw new Error("Unknown or unsuccessful observation");
    }
    const linked = db
      .prepare("SELECT record_id FROM versions WHERE observation_id=?")
      .all(id)
      .some((v) => recordIds.includes(String(v["record_id"])));
    if (!linked) {
      throw new Error("Observation is unrelated to the proposed records");
    }
    for (const field of ["source_url", "response_url"]) {
      const url = canonicalUrl(String(observation[field] ?? ""));
      if (url) {
        urls.add(url);
      }
    }
  }
  for (const source of opportunity.sources) {
    if (!urls.has(canonicalUrl(source.url) ?? "")) {
      throw new Error(
        "Acquire supplementary sources before citing them in a proposal",
      );
    }
  }
  const pending = z
    .array(taskRowSchema)
    .parse(
      db
        .prepare(
          "SELECT id,evidence,status,result FROM tasks WHERE role='opportunity-reasoning' AND status IN ('pending','resolved')",
        )
        .all(),
    );
  const authorized = pending.filter((task) => {
    const evidence = taskEvidenceSchema.parse(JSON.parse(task.evidence));
    if (task["status"] === "resolved") {
      const result = taskResultSchema.parse(JSON.parse(task.result ?? "{}"));
      if (result.opportunityId !== opportunity.id) {
        return false;
      }
    }
    return (
      evidence.recordIds?.some((id) => recordIds.includes(id)) &&
      evidence.observationIds?.some((id) => observationIds.includes(id))
    );
  });
  if (!authorized.length) {
    throw new Error(
      "An evidence-bound pending opportunity-reasoning task is required",
    );
  }
  return authorized
    .filter((task) => task["status"] === "pending")
    .map((task) => String(task["id"]));
}
export function proposeOpportunity(
  engine: Engine,
  input: z.input<typeof opportunitySchema>,
) {
  initialize(engine);
  const opportunity = opportunitySchema.parse(input);
  const db = engine.store.db;
  engine.store.transaction(() => {
    const previous = db
      .prepare(
        "SELECT revision,definition FROM opportunity_proposals WHERE id=?",
      )
      .get(opportunity.id);
    if (previous && Number(previous["revision"]) >= opportunity.revision) {
      throw new Error("A replacement proposal must increase its revision");
    }
    const taskIds = assertProvenance(engine, opportunity);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO opportunity_proposals VALUES(?,?,'proposed',?,NULL,?,?,NULL) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,status='proposed',definition=excluded.definition,verification=NULL,updated_at=excluded.updated_at,published_at=NULL`,
    ).run(
      opportunity.id,
      opportunity.revision,
      JSON.stringify(opportunity),
      now,
      now,
    );
    for (const taskId of taskIds.slice(0, 1)) {
      db.prepare(
        "UPDATE tasks SET status='resolved',result=? WHERE id=? AND status='pending'",
      ).run(
        JSON.stringify({
          opportunityId: opportunity.id,
          revision: opportunity.revision,
          result:
            "Evidence-backed proposal prepared; verification and publication remain separate.",
        }),
        taskId,
      );
    }
  });
  return {
    id: opportunity.id,
    revision: opportunity.revision,
    status: "proposed",
    publication: "none",
    notice:
      "Factual checks are pending. Consequences and demand remain hypotheses; human publication review is required.",
  };
}
function getProposal(
  engine: Engine,
  id: string,
): ProposalRow & { opportunity: ActionOpportunity } {
  initialize(engine);
  const row = engine.store.db
    .prepare("SELECT * FROM opportunity_proposals WHERE id=?")
    .get(id);
  if (!row) {
    throw new Error("Unknown opportunity proposal");
  }
  const parsed = proposalRowSchema.parse(row);
  return {
    ...parsed,
    opportunity: opportunitySchema.parse(JSON.parse(parsed.definition)),
  };
}
export async function verifyOpportunityProposal(
  engine: Engine,
  id: string,
  options: { verify?: typeof verifyOpportunity; now?: () => number } = {},
) {
  const row = getProposal(engine, id);
  const verification = await (options.verify ?? verifyOpportunity)(
    row.opportunity,
    { cache: false, now: options.now },
  );
  const status = verification.status === "verified" ? "verified" : "failed";
  engine.store.db
    .prepare(
      "UPDATE opportunity_proposals SET status=?,verification=?,updated_at=? WHERE id=? AND revision=?",
    )
    .run(
      status,
      JSON.stringify(verification),
      new Date((options.now ?? Date.now)()).toISOString(),
      id,
      row.opportunity.revision,
    );
  return {
    id,
    status,
    verification,
    publication: "none",
    reviewRequired: true,
  };
}
export function publishOpportunityProposal(
  engine: Engine,
  id: string,
  options: { reviewed: boolean; outputPath: string; now?: () => number },
) {
  if (options.reviewed !== true) {
    throw new Error("Explicit operator publication review is required");
  }
  const row = getProposal(engine, id);
  const opportunity = row.opportunity;
  const now = (options.now ?? Date.now)();
  const storedVerification = row["verification"];
  const verification =
    storedVerification === null
      ? null
      : verificationReceiptSchema.parse(JSON.parse(storedVerification));
  if (row["status"] !== "verified" || verification?.status !== "verified") {
    throw new Error("Only a verified proposal can be published");
  }
  const age = now - Date.parse(verification.checkedAt);
  if (!Number.isFinite(age) || age < 0 || age >= 3600000) {
    throw new Error("Fresh verification within one hour is required");
  }
  if (
    now >= Date.parse(opportunity.validUntil) ||
    (opportunity.deadline && now >= Date.parse(opportunity.deadline))
  ) {
    throw new Error("Expired opportunities cannot be published");
  }
  // Review is a real authorization boundary: models cannot self-certify public claims or permissions.
  const path = resolve(options.outputPath);
  const previous = z
    .array(opportunitySchema)
    .safeParse(existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : []);
  if (!previous.success) {
    throw new Error("Publication target must be a catalog array");
  }
  const catalog = previous.data;
  const existing = catalog.find((item) => item.id === id);
  if (!existing && listCatalog().some((item) => item.id === id)) {
    throw new Error("A local addition cannot shadow a built-in opportunity");
  }
  if (existing && existing.revision >= opportunity.revision) {
    throw new Error("Published revisions must increase");
  }
  const next = [...catalog.filter((item) => item.id !== id), opportunity];
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${stableHash(next).slice(0, 8)}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, {
    flag: "wx",
    mode: 0o600,
  });
  renameSync(temporary, path);
  engine.store.db
    .prepare(
      "UPDATE opportunity_proposals SET status='published',published_at=?,updated_at=? WHERE id=?",
    )
    .run(new Date(now).toISOString(), new Date(now).toISOString(), id);
  return {
    id,
    status: "published-to-local-catalog",
    outputPath: path,
    publicDeployment: "not performed",
    review:
      "Operator explicitly reviewed factual wording, hypotheses, source rights and publication authority.",
  };
}
export function reportOpportunityResearch(engine: Engine) {
  initialize(engine);
  return {
    tasks: engine.store.db
      .prepare(
        "SELECT * FROM tasks WHERE role='opportunity-reasoning' ORDER BY created_at DESC LIMIT 100",
      )
      .all(),
    proposals: engine.store.db
      .prepare(
        "SELECT id,revision,status,verification,created_at,updated_at,published_at FROM opportunity_proposals ORDER BY updated_at DESC LIMIT 100",
      )
      .all(),
  };
}
