import "server-only";

// The first read after someone continues with GitHub: their public profile
// fills what their Builder page leaves empty, and their most active public
// repositories (plus the address they pasted) become private projects already
// full of what those sources show. Nothing is published; running it again
// adds nothing new.

import type { SourceKind } from "@buffalo/schema";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RecordRuleBroken, sha256, sourceKey } from "../core";
import { attachOrRelease, releaseTakenCopies } from "../sourceClaimStore";
import {
  attachSource,
  attachedRepos,
  createProject,
  findProjectBySource,
  loadRepoCandidates,
  personGrant,
  RECORD_COLLECTIONS,
  saveRepoCandidates,
  type RepoCandidate,
} from "../store";

import {
  countRecentCommits,
  GitHubLimited,
  readGitHubProfile,
  readGitHubRepo,
  readGitHubRepos,
  repoFullName,
  type GitHubProfile,
  type GitHubRepo,
  type GitHubRepoDetail,
} from "./github";
import { isWnyLocation, WNY_PLACE_LINE } from "./place";
import {
  askLine,
  checkProof,
  proofAsk,
  proofLine,
  repoAskLine,
  settleRepoProof,
  type ProofAsk,
} from "./proof";
import { classifyAddress, refusedAtPaste, type PublicSource } from "./public";
import {
  readPublicInto,
  readSiteInto,
  writeRepoRead,
  type ReadDeps,
} from "./write";

import { patchBuilder, type BuilderPatch } from "@/builders/service";
import { checkableAddress } from "@/projectRecord/check/addressCheck";
import { githubRepoOf } from "@/projectRecord/check/linkAddress";

/** Said when someone else's project confirmed an address first. */
const CONFIRMED_ELSEWHERE =
  "Someone confirmed that address on their project first, so it can’t be added here";

/** Projects made at once: the pasted address and this many of the most active. */
const TOP_REPOS = 3;
/** Repositories whose last 30 days are counted to find the most active. */
const RANKED = 10;

/** Where a place on the Builder came from, kept beside the Builder. */
export interface PlaceEvidence {
  readonly text: string;
  readonly source: string;
  readonly checkedAt: string;
}

const storedBuilderSchema = z.looseObject({
  name: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  bio: z.string().optional().nullable(),
  githubUsername: z.string().optional().nullable(),
  socialLinks: z
    .looseObject({
      github: z.string().optional().nullable(),
      website: z.string().optional().nullable(),
      twitter: z.string().optional().nullable(),
      linkedin: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
  placeEvidence: z
    .object({ text: z.string(), source: z.string(), checkedAt: z.string() })
    .optional()
    .nullable(),
});

const empty = (value: string | null | undefined) => !value?.trim();

/**
 * Fill only what the Builder left empty, from what GitHub's profile says.
 * A place counts only when it is clearly in WNY, and then only as one line
 * with its source; otherwise nothing is said about place.
 */
async function applyProfile(
  db: Firestore,
  uid: string,
  profile: GitHubProfile,
  now: Date,
  deps: ReadDeps,
): Promise<void> {
  const ref = db.collection("builders").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    return;
  }
  const stored = storedBuilderSchema.safeParse(snap.data()).data ?? {};
  const patch: BuilderPatch = {};
  if (empty(stored.name) && profile.name) {
    patch.name = profile.name;
  }
  if (empty(stored.avatarUrl) && profile.avatarUrl) {
    patch.avatarUrl = profile.avatarUrl;
  }
  if (empty(stored.bio) && profile.bio) {
    patch.bio = profile.bio;
  }
  if (empty(stored.githubUsername)) {
    patch.githubUsername = profile.login;
  }
  const links = stored.socialLinks ?? {};
  const website = empty(links.website) ? profile.site : null;
  const github = empty(links.github) ? profile.url : null;
  if (website || github) {
    const socialLinks: NonNullable<BuilderPatch["socialLinks"]> = {};
    for (const key of ["twitter", "linkedin", "github", "website"] as const) {
      const kept = links[key]?.trim();
      if (kept) {
        socialLinks[key] = kept;
      }
    }
    if (website) {
      socialLinks.website = website;
    }
    if (github) {
      socialLinks.github = github;
    }
    patch.socialLinks = socialLinks;
  }
  if (Object.keys(patch).length) {
    try {
      await (deps.patchBuilder ?? patchBuilder)(uid, patch);
    } catch (error) {
      console.error("[record-read] builder profile not filled", error);
    }
  }
  if (isWnyLocation(profile.location)) {
    const evidence: PlaceEvidence = {
      text: WNY_PLACE_LINE,
      source: profile.url,
      checkedAt: now.toISOString(),
    };
    await ref.set({ placeEvidence: evidence }, { merge: true });
  } else if (stored.placeEvidence?.source === profile.url) {
    // GitHub no longer says WNY: the line it stood behind goes.
    await ref.update({ placeEvidence: FieldValue.delete() });
  }
}

/** The project a repository already belongs to for this person, else a new private one with everything read. */
async function ensureRepoProject(
  db: Firestore,
  uid: string,
  fullName: string,
  now: Date,
  deps: ReadDeps,
  listed?: GitHubRepo,
): Promise<{ projectId: string | null; limited: boolean }> {
  const grant = personGrant(uid);
  const ref = `https://github.com/${fullName}`;
  const found = await findProjectBySource(db, grant, "repo", ref);
  if (found) {
    return { projectId: found.project.id, limited: false };
  }
  // Someone else's project already holds it: never take it, never say whose.
  if ((await attachedRepos(db, [fullName])).size) {
    return { projectId: null, limited: false };
  }
  // Read first: a repository GitHub won't show never becomes an empty project.
  let repo: GitHubRepoDetail;
  try {
    repo = await readGitHubRepo(fullName, { ...deps, now, listed });
  } catch (error) {
    if (error instanceof GitHubLimited) {
      return { projectId: null, limited: true };
    }
    throw error;
  }
  const project = await createProject(
    db,
    grant,
    {
      name: repo.name.slice(0, 120),
      line: (repo.description ?? "").slice(0, 240),
      status: "active",
      clientId: `github:${repo.fullName.toLowerCase()}`,
    },
    now,
  );
  const source = await attachSource(
    db,
    grant,
    project.id,
    { kind: "repo", ref, label: repo.fullName, countsPublicly: true },
    now,
  );
  await writeRepoRead(db, uid, project.id, source, repo, now);
  if (repo.homepage) {
    await ensureSite(db, uid, project.id, repo.homepage, now, deps);
  }
  return { projectId: project.id, limited: repo.limited };
}

/** Attach a site to a project and read it now; the nightly read keeps it current. */
async function ensureSite(
  db: Firestore,
  uid: string,
  projectId: string,
  address: string,
  now: Date,
  deps: ReadDeps,
): Promise<void> {
  const grant = personGrant(uid);
  let source;
  try {
    source = await attachSource(
      db,
      grant,
      projectId,
      { kind: "site", ref: address, countsPublicly: true },
      now,
    );
  } catch (error) {
    if (error instanceof RecordRuleBroken && error.code === "taken") {
      return;
    }
    throw error;
  }
  await readSiteInto(db, uid, projectId, source, now, deps);
}

/** A pasted address that isn't a repository: its own private project. */
async function ensureSiteProject(
  db: Firestore,
  uid: string,
  url: URL,
  now: Date,
  deps: ReadDeps,
): Promise<string | null> {
  const grant = personGrant(uid);
  const found = await findProjectBySource(db, grant, "site", url.href);
  if (found) {
    return found.project.id;
  }
  const project = await createProject(
    db,
    grant,
    {
      name: url.hostname.replace(/^www\./u, "").slice(0, 120),
      line: "",
      status: "active",
      clientId: `site:${url.hostname.replace(/^www\./u, "").toLowerCase()}`,
    },
    now,
  );
  await ensureSite(db, uid, project.id, url.href, now, deps);
  return project.id;
}

/**
 * A channel, package, store, events page or campaign pasted on its own: its
 * own private project, named by the address until its page shows the code
 * (`checkProof`). Pasting it again checks again.
 */
async function ensurePublicProject(
  db: Firestore,
  uid: string,
  known: PublicSource,
  now: Date,
  deps: ReadDeps,
): Promise<{ projectId: string; line: string | null } | null> {
  const grant = personGrant(uid);
  const found = await findProjectBySource(db, grant, known.kind, known.ref);
  if (found) {
    return {
      projectId: found.project.id,
      line: found.source.proof
        ? proofLine(
            await checkProof(
              db,
              grant,
              found.project.id,
              found.source,
              now,
              deps,
            ),
          )
        : null,
    };
  }
  const held = await db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(sourceKey(known.kind, known.ref)))
    .get();
  if (held.exists) {
    // Someone's project confirmed it: any copy of this person's is taken off.
    await releaseTakenCopies(db, grant, known.kind, known.ref, now);
    return null;
  }
  const project = await createProject(
    db,
    grant,
    {
      name: known.label.slice(0, 120),
      line: "",
      status: "active",
      clientId: `${known.kind}:${known.ref.toLowerCase()}`.slice(0, 120),
    },
    now,
  );
  const source = await attachSource(
    db,
    grant,
    project.id,
    {
      kind: known.kind,
      ref: known.ref,
      label: known.label,
      countsPublicly: true,
    },
    now,
  );
  if (!source.proof) {
    return { projectId: project.id, line: null };
  }
  // Just attached, its code is new: say where it goes. Attached again to a
  // project made before, its page may show the code by now.
  const ask = proofAsk(source);
  return {
    projectId: project.id,
    line:
      source.proof.askedAt === now.toISOString() || !ask
        ? ask && askLine(ask)
        : proofLine(await checkProof(db, grant, project.id, source, now, deps)),
  };
}

/** Rank by commits in the last 30 days, counting only the most recently pushed. */
async function rank(
  repos: readonly GitHubRepo[],
  deps: ReadDeps,
  now: Date,
): Promise<{ candidates: RepoCandidate[]; limited: boolean }> {
  const candidates: RepoCandidate[] = repos.map((repo) => ({
    fullName: repo.fullName,
    name: repo.name,
    url: repo.url,
    commits30d: null,
    pushedAt: repo.pushedAt,
  }));
  let limited = false;
  for (const candidate of candidates.slice(0, RANKED)) {
    try {
      candidate.commits30d = await countRecentCommits(candidate.fullName, {
        ...deps,
        now,
      });
    } catch (error) {
      if (error instanceof GitHubLimited) {
        limited = true;
        break;
      }
      throw error;
    }
  }
  candidates.sort(
    (a, b) =>
      (b.commits30d ?? -1) - (a.commits30d ?? -1) ||
      (b.pushedAt ?? "").localeCompare(a.pushedAt ?? ""),
  );
  return { candidates, limited };
}

/**
 * Claim what GitHub shows for a person who just continued with GitHub. Makes
 * private projects for the pasted address and the three most active public
 * repositories; the rest wait as one-tap candidates. Idempotent.
 */
export async function claimFromGitHub(
  db: Firestore,
  input: { uid: string; login: string; address?: string },
  now: Date,
  deps: ReadDeps = {},
): Promise<{ projectIds: string[] }> {
  const { uid } = input;
  const projectIds: string[] = [];
  const add = (id: string | null) => {
    if (id && !projectIds.includes(id)) {
      projectIds.push(id);
    }
  };
  let limited = false;

  let profile: GitHubProfile | null = null;
  try {
    profile = await readGitHubProfile(input.login, { ...deps, now });
  } catch (error) {
    limited = error instanceof GitHubLimited;
    console.error("[record-read] GitHub profile not read", error);
  }
  if (profile) {
    await applyProfile(db, uid, profile, now, deps);
  }

  const pasted = input.address ? checkableAddress(input.address) : null;
  const pastedRepo = pasted ? githubRepoOf(pasted) : null;
  if (pastedRepo) {
    const fullName = repoFullName(`${pastedRepo.owner}/${pastedRepo.repo}`);
    if (fullName) {
      const made = await ensureRepoProject(db, uid, fullName, now, deps);
      add(made.projectId);
      limited ||= made.limited;
    }
  } else if (pasted) {
    add(await ensureSiteProject(db, uid, pasted, now, deps));
  }

  let repos: GitHubRepo[] = [];
  if (!limited) {
    try {
      repos = await readGitHubRepos(input.login, { ...deps, now });
    } catch (error) {
      if (!(error instanceof GitHubLimited)) {
        throw error;
      }
      limited = true;
    }
  }
  const ranked = limited
    ? { candidates: [], limited }
    : await rank(repos, deps, now);
  limited ||= ranked.limited;

  let made = 0;
  for (const candidate of ranked.candidates) {
    if (made >= TOP_REPOS || limited) {
      break;
    }
    if (!candidate.commits30d) {
      continue;
    }
    const listed = repos.find((r) => r.fullName === candidate.fullName);
    const result = await ensureRepoProject(
      db,
      uid,
      candidate.fullName,
      now,
      deps,
      listed,
    );
    add(result.projectId);
    limited ||= result.limited;
    // One someone else's project holds is skipped, not counted.
    made += result.projectId ? 1 : 0;
  }

  if (ranked.candidates.length) {
    await saveRepoCandidates(db, uid, {
      login: profile?.login ?? input.login,
      readAt: now.toISOString(),
      candidates: ranked.candidates.slice(0, 100),
    });
  }
  return { projectIds };
}

/** The repositories offered to add with one tap: not yet on any project, most active first. */
export async function listRepoCandidates(
  db: Firestore,
  uid: string,
): Promise<RepoCandidate[]> {
  const stored = await loadRepoCandidates(db, uid);
  if (!stored) {
    return [];
  }
  const taken = await attachedRepos(
    db,
    stored.candidates.map((c) => c.fullName),
  );
  return stored.candidates.filter((c) => !taken.has(c.fullName));
}

/**
 * Add one public repository as a private project, read in full. Any public
 * repository works, not only a candidate; one already on someone else's
 * project is refused without saying whose.
 */
export async function addRepoProject(
  db: Firestore,
  uid: string,
  repoFullName_: string,
  now: Date,
  deps: ReadDeps = {},
): Promise<{ projectId: string }> {
  const fullName = repoFullName(repoFullName_);
  if (!fullName) {
    throw new RecordRuleBroken("invalid", "Use owner/name or a repository URL");
  }
  const made = await ensureRepoProject(db, uid, fullName, now, deps);
  if (!made.projectId && made.limited) {
    throw new GitHubLimited();
  }
  if (!made.projectId) {
    throw new RecordRuleBroken(
      "taken",
      "That repository already belongs to another project",
    );
  }
  return { projectId: made.projectId };
}

/**
 * Add whatever was pasted: a GitHub repository goes through
 * `addRepoProject`; any other public address becomes its own private
 * project with its site read and checked nightly.
 */
export async function addAddressProject(
  db: Firestore,
  uid: string,
  address: string,
  now: Date,
  deps: ReadDeps = {},
): Promise<{ projectId: string; line?: string }> {
  // "owner/name", as the one-tap repository suggestions send it.
  if (/^[\w.-]+\/[\w.-]+$/u.test(address.trim())) {
    return addRepoProject(db, uid, address.trim(), now, deps);
  }
  const url = checkableAddress(address);
  if (!url) {
    throw new RecordRuleBroken(
      "invalid",
      "Paste a repository or a public address",
    );
  }
  const repo = githubRepoOf(url);
  if (repo) {
    return addRepoProject(db, uid, `${repo.owner}/${repo.repo}`, now, deps);
  }
  const known = await classifyAddress(url, {
    fetcher: deps.publicFetcher,
    robots: deps.robots,
  });
  const refused = refusedAtPaste(known);
  if (refused) {
    throw new RecordRuleBroken("invalid", refused);
  }
  if (!known) {
    const projectId = await ensureSiteProject(db, uid, url, now, deps);
    if (!projectId) {
      throw new RecordRuleBroken(
        "taken",
        "That address already belongs to another project",
      );
    }
    return { projectId };
  }
  const made = await ensurePublicProject(db, uid, known, now, deps);
  if (!made) {
    throw new RecordRuleBroken("taken", CONFIRMED_ELSEWHERE);
  }
  return made.line
    ? { projectId: made.projectId, line: made.line }
    : { projectId: made.projectId };
}

/**
 * Attach a repository or site to a project its owner already has, and read it
 * now. This is how an Idea becomes Building: the repo's commits are what move
 * it, never the act of pasting. A source on someone else's project is refused
 * without saying whose; one already on this project is a no-op.
 */
export async function attachAddress(
  db: Firestore,
  uid: string,
  projectId: string,
  address: string,
  now: Date,
  deps: ReadDeps = {},
): Promise<{
  kind: SourceKind;
  label: string;
  /** What it still asks before it is read: an outside service's page waits on its code. */
  confirm: ProofAsk | null;
  /** One plain line saying what happened, when there is more to say than its name. */
  line: string | null;
}> {
  const grant = personGrant(uid);
  const typed = address.trim();
  let fullName: string | null = null;
  let site: URL | null = null;
  if (/^[\w.-]+\/[\w.-]+$/u.test(typed)) {
    fullName = repoFullName(typed);
  } else {
    const url = checkableAddress(typed);
    const repo = url ? githubRepoOf(url) : null;
    fullName = repo ? `${repo.owner}/${repo.repo}` : null;
    site = repo ? null : url;
  }
  const known = site
    ? await classifyAddress(site, {
        fetcher: deps.publicFetcher,
        robots: deps.robots,
      })
    : null;
  const refused = refusedAtPaste(known);
  if (refused) {
    throw new RecordRuleBroken("invalid", refused);
  }
  if (known) {
    const fresh = now.toISOString();
    const source = await attachOrRelease(
      db,
      grant,
      projectId,
      {
        kind: known.kind,
        ref: known.ref,
        label: known.label,
        countsPublicly: true,
      },
      now,
    );
    if (!source.proof) {
      await readPublicInto(db, uid, projectId, source, now, deps);
      return {
        kind: known.kind,
        label: source.label,
        confirm: null,
        line: null,
      };
    }
    // Just attached: its code is new, so there is nothing to look for yet.
    // Attached before: this is Check again.
    const check =
      source.proof.askedAt === fresh
        ? null
        : await checkProof(db, grant, projectId, source, now, deps);
    return {
      kind: known.kind,
      label: source.label,
      confirm:
        check === null || check.status === "waiting" ? proofAsk(source) : null,
      line: check ? proofLine(check) : null,
    };
  }
  if (site) {
    const source = await attachSource(
      db,
      grant,
      projectId,
      { kind: "site", ref: site.href, countsPublicly: true },
      now,
    );
    await readSiteInto(db, uid, projectId, source, now, deps);
    return {
      kind: "site",
      label: site.hostname.replace(/^www\./u, ""),
      confirm: null,
      line: null,
    };
  }
  if (!fullName) {
    throw new RecordRuleBroken(
      "invalid",
      "Paste a repository or a public address",
    );
  }
  // Read first: a repository GitHub won't show is never attached.
  const read = await readGitHubRepo(fullName, { ...deps, now });
  const source = await attachSource(
    db,
    grant,
    projectId,
    {
      kind: "repo",
      ref: `https://github.com/${read.fullName}`,
      label: read.fullName,
      countsPublicly: true,
    },
    now,
  );
  await writeRepoRead(db, uid, projectId, source, read, now);
  if (read.homepage) {
    await ensureSite(db, uid, projectId, read.homepage, now, deps);
  }
  // Not signed in as the account it sits under: read, and it asks for its
  // code. Pasting it again is Check again.
  const settled = await settleRepoProof(
    db,
    grant,
    projectId,
    source,
    read.description,
    now,
  );
  if (settled.status === "taken") {
    throw new RecordRuleBroken(
      "taken",
      "Someone confirmed that address on their own project first, so it was taken off this one",
    );
  }
  const confirm = settled.status === "waiting" ? settled.ask : null;
  return {
    kind: "repo",
    label: read.fullName,
    confirm,
    line: confirm ? repoAskLine(confirm) : null,
  };
}
