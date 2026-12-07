import { sha256, sourceKey } from "./core";

/**
 * Maps today's builder-side records onto the project record without writing
 * anything. Every input row ends up in exactly one bucket (mapped, unattached
 * or skipped with a reason), so a migration can prove nothing was lost.
 */

export interface LegacyProject {
  readonly id: string;
  readonly storageOwnerId: string;
  readonly title: string;
  readonly description?: string | null;
  readonly githubRepoUrl?: string | null;
  readonly projectUrl?: string | null;
  readonly coOwnerIds?: readonly string[] | null;
  readonly collaboratorIds?: readonly string[] | null;
  readonly privacy?: string | null;
  readonly createdAt?: string | null;
}

export interface LegacyGrid {
  readonly ownerId: string;
  readonly repos: readonly { fullName: string; liveUrl: string | null }[];
  /** gridId → Work Project id */
  readonly ties: Readonly<Record<string, string>>;
}

export interface LegacyWorkEntry {
  readonly id: string;
  readonly ownerId: string;
  readonly projectId?: string | null;
  readonly source: string;
  readonly title: string;
  readonly visibility?: string | null;
  readonly repoName?: string | null;
  readonly occurredAt?: string | null;
  /** The entry's own words beyond its title (annotation, narrative). */
  readonly body?: string | null;
  readonly url?: string | null;
}

export interface LegacyCheck {
  readonly ownerId: string;
  readonly repo: string;
  readonly analysis: string;
  readonly verdict: string;
  readonly tone: string;
  readonly simulated?: boolean;
  readonly runAt?: string | null;
  readonly detail?: string | null;
  /** Who posted it, as the server recorded: user, key, agent or connection. */
  readonly postedBy?: string | null;
}

export interface LegacyHandoff {
  readonly id: string;
  readonly ownerId: string;
  readonly repo: string;
  readonly kind: string;
  readonly status: string;
  readonly title?: string | null;
  readonly brief?: string | null;
  readonly createdAt?: string | null;
  readonly resultSummary?: string | null;
  readonly finishedAt?: string | null;
}

export interface LegacyInput {
  readonly projects: readonly LegacyProject[];
  readonly grids: readonly LegacyGrid[];
  readonly workEntries: readonly LegacyWorkEntry[];
  readonly checks: readonly LegacyCheck[];
  readonly handoffs: readonly LegacyHandoff[];
}

export type Bucket = "mapped" | "unattached" | "skipped" | "needs-person";

export interface PlannedProject {
  readonly id: string;
  readonly legacyId: string;
  readonly name: string;
  readonly owners: readonly string[];
  readonly viewers: readonly string[];
  readonly sources: readonly { kind: "repo" | "site"; key: string }[];
  readonly flags: readonly string[];
}

/** Where one row goes: a project, the owner's Unsorted activity, or nowhere. */
export type Placement =
  | { readonly to: "project"; readonly projectId: string }
  | { readonly to: "unsorted" }
  | { readonly to: "skip" };

export interface BackfillPlan {
  readonly projects: readonly PlannedProject[];
  /** Aligned with the input arrays, index for index. */
  readonly placements: {
    readonly workEntries: readonly Placement[];
    readonly checks: readonly Placement[];
    readonly handoffs: readonly Placement[];
  };
  readonly ledger: Readonly<
    Record<keyof LegacyInput | "gridRepos", Readonly<Record<Bucket, number>>>
  >;
  readonly reasons: readonly {
    kind: string;
    id: string;
    bucket: Bucket;
    reason: string;
  }[];
  readonly previouslyPublicEntries: number;
  readonly sourceConflicts: readonly {
    key: string;
    projects: readonly string[];
  }[];
}

const ROLE_WORDS =
  /\b(engineer|founder|assistant|coach|manager|intern|developer|designer|director|lead)\b/iu;

function safeKey(
  kind: "repo" | "site",
  ref: string | null | undefined,
): string | null {
  if (!ref) {
    return null;
  }
  try {
    return sourceKey(kind, ref);
  } catch {
    return null;
  }
}

/** The same Project id in the new record, so old links and redirects keep working. */
export function recordIdFor(
  legacy: Pick<LegacyProject, "id" | "storageOwnerId">,
  collides: boolean,
): string {
  return collides
    ? `${legacy.id}${sha256(legacy.storageOwnerId).slice(0, 6)}`
    : legacy.id;
}

export function planBackfill(input: LegacyInput): BackfillPlan {
  const reasons: {
    kind: string;
    id: string;
    bucket: Bucket;
    reason: string;
  }[] = [];
  const tally = () => ({
    mapped: 0,
    unattached: 0,
    skipped: 0,
    "needs-person": 0,
  });
  const ledger = {
    projects: tally(),
    grids: tally(),
    gridRepos: tally(),
    workEntries: tally(),
    checks: tally(),
    handoffs: tally(),
  };
  const note = (
    kind: keyof typeof ledger,
    id: string,
    bucket: Bucket,
    reason: string,
  ) => {
    ledger[kind][bucket] += 1;
    if (bucket !== "mapped") {
      reasons.push({ kind, id, bucket, reason });
    }
  };

  const idCounts = new Map<string, number>();
  for (const p of input.projects) {
    idCounts.set(p.id, (idCounts.get(p.id) ?? 0) + 1);
  }

  // Which repos each owner's Grid ties to which Project.
  const tiedRepo = new Map<string, string>();
  const liveUrlOf = new Map<string, string | null>();
  for (const grid of input.grids) {
    ledger.grids.mapped += 1;
    for (const repo of grid.repos) {
      liveUrlOf.set(repo.fullName.toLowerCase(), repo.liveUrl);
      const projectId =
        grid.ties[repo.fullName] ?? grid.ties[repo.fullName.toLowerCase()];
      if (projectId) {
        tiedRepo.set(`${grid.ownerId}/${projectId}`, repo.fullName);
        note("gridRepos", repo.fullName, "mapped", "");
      } else {
        note(
          "gridRepos",
          repo.fullName,
          "unattached",
          "Imported repo with no project; offer it as a source to attach",
        );
      }
    }
  }

  const projects: PlannedProject[] = [];
  const byKey = new Map<string, string[]>();
  const projectOfRepo = new Map<string, string>();
  const legacyToRecord = new Map<string, string>();
  const ownersOf = new Map<string, ReadonlySet<string>>();
  const legacyIds = new Map<string, string[]>();
  for (const legacy of input.projects) {
    const id = recordIdFor(legacy, (idCounts.get(legacy.id) ?? 0) > 1);
    legacyToRecord.set(`${legacy.storageOwnerId}/${legacy.id}`, id);
    const flags: string[] = [];
    if (/^my project$/iu.test(legacy.title.trim())) {
      flags.push("placeholder-name");
    }
    if (ROLE_WORDS.test(legacy.title) && / - |, /u.test(legacy.title)) {
      flags.push("looks-like-a-role");
    }
    const repo =
      tiedRepo.get(`${legacy.storageOwnerId}/${legacy.id}`) ??
      legacy.githubRepoUrl ??
      null;
    const sources: { kind: "repo" | "site"; key: string }[] = [];
    const repoKey = safeKey("repo", repo);
    if (repoKey) {
      sources.push({ kind: "repo", key: repoKey });
    }
    const site =
      legacy.projectUrl ??
      (repo
        ? liveUrlOf.get(
            repo.replace(/^https?:\/\/github\.com\//u, "").toLowerCase(),
          )
        : null);
    const siteKey = safeKey("site", site);
    if (siteKey && !/github\.com$/u.test(siteKey)) {
      sources.push({ kind: "site", key: siteKey });
    }
    for (const source of sources) {
      byKey.set(source.key, [...(byKey.get(source.key) ?? []), id]);
      // The first project to name a repo keeps it; the others get a question.
      if (source.kind === "repo" && !projectOfRepo.has(source.key)) {
        projectOfRepo.set(source.key, id);
      }
    }
    const owners = [
      ...new Set([legacy.storageOwnerId, ...(legacy.coOwnerIds ?? [])]),
    ];
    ownersOf.set(id, new Set(owners));
    legacyIds.set(legacy.id, [...(legacyIds.get(legacy.id) ?? []), id]);
    const viewers = [...new Set(legacy.collaboratorIds ?? [])].filter(
      (uid) => !owners.includes(uid),
    );
    projects.push({
      id,
      legacyId: legacy.id,
      name: legacy.title.trim().slice(0, 120),
      owners,
      viewers,
      sources,
      flags,
    });
    if (flags.length) {
      note(
        "projects",
        legacy.id,
        "needs-person",
        `Archive or rename: ${flags.join(", ")}`,
      );
    } else {
      note("projects", legacy.id, "mapped", "");
    }
  }
  const sourceConflicts = [...byKey.entries()]
    .filter(([, ids]) => new Set(ids).size > 1)
    .map(([key, ids]) => ({ key, projects: [...new Set(ids)] }));
  for (const conflict of sourceConflicts) {
    reasons.push({
      kind: "sources",
      id: conflict.key,
      bucket: "needs-person",
      reason: `One source on ${conflict.projects.length} projects; pick one or merge`,
    });
  }

  // A row reaches a project only through someone who owns it: their own
  // project, one they co-own, or a repo attached to one they own.
  const route = (
    ownerId: string,
    projectId: string | null | undefined,
    repo: string | null | undefined,
  ): Placement => {
    const direct = projectId
      ? (legacyToRecord.get(`${ownerId}/${projectId}`) ??
        (legacyIds.get(projectId) ?? []).find((id) =>
          ownersOf.get(id)?.has(ownerId),
        ))
      : undefined;
    const viaRepo = repo
      ? projectOfRepo.get(safeKey("repo", repo) ?? "")
      : undefined;
    const target =
      direct ??
      (viaRepo && ownersOf.get(viaRepo)?.has(ownerId) ? viaRepo : undefined);
    return target ? { to: "project", projectId: target } : { to: "unsorted" };
  };

  let previouslyPublicEntries = 0;
  const entryPlacements = input.workEntries.map((entry) => {
    if (entry.visibility === "public") {
      previouslyPublicEntries += 1;
    }
    const placement = route(entry.ownerId, entry.projectId, entry.repoName);
    if (placement.to === "project") {
      note("workEntries", entry.id, "mapped", "");
    } else {
      note(
        "workEntries",
        entry.id,
        "unattached",
        "No project; kept in the owner's Unsorted activity for one triage pass",
      );
    }
    return placement;
  });
  const checkPlacements = input.checks.map((check) => {
    const placement = route(check.ownerId, null, check.repo);
    if (placement.to === "project") {
      note("checks", `${check.repo}~${check.analysis}`, "mapped", "");
    } else {
      note(
        "checks",
        `${check.repo}~${check.analysis}`,
        "unattached",
        "Repo is on no project its owner owns",
      );
    }
    return placement;
  });
  const handoffPlacements = input.handoffs.map((handoff): Placement => {
    if (handoff.status === "cancelled") {
      note(
        "handoffs",
        handoff.id,
        "skipped",
        "Cancelled; nothing open to carry",
      );
      return { to: "skip" };
    }
    const placement = route(handoff.ownerId, null, handoff.repo);
    if (placement.to === "project") {
      note("handoffs", handoff.id, "mapped", "");
    } else {
      note(
        "handoffs",
        handoff.id,
        "unattached",
        "Repo is on no project its owner owns",
      );
    }
    return placement;
  });
  return {
    projects,
    placements: {
      workEntries: entryPlacements,
      checks: checkPlacements,
      handoffs: handoffPlacements,
    },
    ledger,
    reasons,
    previouslyPublicEntries,
    sourceConflicts,
  };
}

/** Every row lands in exactly one bucket: the integrity check a migration must pass. */
export function ledgerBalances(
  plan: BackfillPlan,
  input: LegacyInput,
): boolean {
  const total = (bucket: Readonly<Record<Bucket, number>>) =>
    Object.values(bucket).reduce((a, b) => a + b, 0);
  return (
    total(plan.ledger.projects) === input.projects.length &&
    total(plan.ledger.workEntries) === input.workEntries.length &&
    total(plan.ledger.checks) === input.checks.length &&
    total(plan.ledger.handoffs) === input.handoffs.length &&
    total(plan.ledger.gridRepos) ===
      input.grids.reduce((n, g) => n + g.repos.length, 0)
  );
}
