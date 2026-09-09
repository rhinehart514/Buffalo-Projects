import { createHash } from "node:crypto";
import { discoverProjectRoots, scanCodebase } from "@buffalo/scanner";
import { z } from "zod";

import {
  hostedFetch,
  hostedProjectRepository,
  maybeHostedReadConfig,
} from "./hosted.js";
import {
  normalizeHostUrl,
  realScanRoot,
  redactedRootLabel,
  sourceKeyForRoot,
} from "./security.js";
import { accountCapabilityBoundary } from "./constants.js";
import {
  buildEvidenceGraphInputSchema,
  buildResumeBriefInputSchema,
  findProjectsInputSchema,
  previewProjectWritesInputSchema,
  refreshProjectsInputSchema,
} from "./schemas.js";

interface IgnoreKeysResponse {
  keys?: unknown;
}

interface SuggestedProjectUpdates {
  description?: string;
  primarySkills?: string[];
  githubRepoUrl?: string;
  evidenceUrls?: string[];
}

// Discovery is shared with the CLI via @buffalo/scanner so the two never drift on
// "which folders here are projects?". When a root has no project-shaped
// children at all, fall back to scanning the root itself.
function projectLikeDirs(root: string): string[] {
  const found = discoverProjectRoots(root);
  return found.length > 0 ? found : [root];
}

export async function readRemoteIgnoreKeys(): Promise<string[]> {
  if (!maybeHostedReadConfig()) {
    return [];
  }
  try {
    const response = await hostedFetch("/api/builder/me/scan-ignore");
    if (!response.ok) {
      return [];
    }
    const data: IgnoreKeysResponse = await response.json();
    return Array.isArray(data.keys)
      ? data.keys.filter((key): key is string => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

export function projectWritePreview(
  projects: z.infer<typeof previewProjectWritesInputSchema>["projects"],
) {
  return {
    count: projects.length,
    privacy: "link",
    willSend: projects.map((project) => ({
      title: project.title,
      description: project.description ?? "",
      primarySkills: project.primarySkills ?? [],
      githubRepoUrl: project.githubRepoUrl ?? null,
      evidenceUrls: project.evidenceUrls ?? [],
      sourceKey: project.sourceKey ?? null,
    })),
    willNotSend: [
      "absolute local filesystem paths",
      "file contents",
      "environment variables",
      "secrets or hidden credential folders",
    ],
  };
}

function topCounts(values: string[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([value]) => value);
}

function audienceFrame(
  audience: z.infer<typeof buildResumeBriefInputSchema>["audience"],
) {
  if (audience === "technical-reviewer") {
    return "technical reviewer";
  }
  if (audience === "investor") {
    return "ecosystem or opportunity reviewer";
  }
  return audience ?? "general";
}

async function existingProjectSignals() {
  try {
    const projects = await hostedProjectRepository().list();
    return {
      projects,
      existingRepoUrls: projects
        .map((p) => p.githubRepoUrl)
        .filter((u): u is string => Boolean(u)),
      existingTitles: projects.map((p) => p.title),
    };
  } catch {
    return { projects: [], existingRepoUrls: [], existingTitles: [] };
  }
}

export async function findMachineProjects(
  input: z.infer<typeof findProjectsInputSchema>,
) {
  const roots = input.roots ??
    process.env["BUFFALO_SCAN_ROOTS"]
      ?.split(",")
      .map((root) => root.trim()) ?? [
      process.env["BUFFALO_SCAN_CWD"] ?? process.cwd(),
    ];
  const resolved = roots.map(realScanRoot);
  const refusedRoots = resolved
    .filter((root) => root.error)
    .map((root) => ({
      root: redactedRootLabel(root.path),
      reason: root.error,
    }));
  const allowedRoots = resolved
    .filter((root) => !root.error)
    .map((root) => root.path);
  const remoteIgnoreKeys = await readRemoteIgnoreKeys();
  const ignoreKeys = [
    ...new Set([...(input.ignoreKeys ?? []), ...remoteIgnoreKeys]),
  ];
  const { existingRepoUrls, existingTitles } = await existingProjectSignals();

  const scans = [];
  for (const root of allowedRoots) {
    for (const target of projectLikeDirs(root)) {
      try {
        const result = await scanCodebase({
          cwd: target,
          sinceDays: input.sinceDays,
          maxCandidates: input.maxCandidatesPerRoot ?? 25,
          existingRepoUrls,
          existingTitles,
          ignoreKeys,
        });
        scans.push({
          root,
          target,
          result,
        });
      } catch {
        scans.push({
          root,
          target,
          result: null,
        });
      }
    }
  }

  const seen = new Set<string>();
  const candidates = scans.flatMap((scan) => {
    if (!scan.result) {
      return [];
    }
    return scan.result.candidates
      .map((candidate) => {
        const rootKey = sourceKeyForRoot(scan.target);
        const key = `${rootKey}:${candidate.key}`;
        const dedupeKey = [
          normalizeHostUrl(candidate.githubRepoUrl) ?? "no-repo",
          candidate.key,
          candidate.sourcePaths.join(","),
        ].join(":");
        if (seen.has(dedupeKey)) {
          return null;
        }
        seen.add(dedupeKey);
        return {
          ...candidate,
          key,
          sourceKey: key,
          localRoot: redactedRootLabel(scan.target),
          addProjectInput: {
            title: candidate.title,
            description: candidate.resumeSummary ?? candidate.summary,
            primarySkills: candidate.skills,
            githubRepoUrl: candidate.githubRepoUrl,
            evidenceUrls: candidate.evidenceUrls,
            sourceKey: key,
          },
        };
      })
      .filter((candidate): candidate is NonNullable<typeof candidate> =>
        Boolean(candidate),
      );
  });
  candidates.sort((a, b) => b.activity - a.activity);
  const capped = candidates.slice(0, input.maxCandidates ?? 50);
  const skippedByReason = new Map<string, number>();
  for (const skip of scans.flatMap((scan) => scan.result?.skipped ?? [])) {
    skippedByReason.set(
      skip.reason,
      (skippedByReason.get(skip.reason) ?? 0) + skip.count,
    );
  }
  const skipped = [...skippedByReason.entries()].map(([reason, count]) => ({
    reason,
    count,
  }));
  if (candidates.length > capped.length) {
    skipped.push({
      reason: "over-cap",
      count: candidates.length - capped.length,
    });
  }
  return {
    scannedAt: new Date().toISOString(),
    approval: {
      note: input.roots
        ? "Scanned only the approved roots provided in this call."
        : "No roots were provided; scanned BUFFALO_SCAN_ROOTS/BUFFALO_SCAN_CWD or the MCP server cwd only.",
      scannedRoots: allowedRoots.map(redactedRootLabel),
      refusedRoots,
      ignoredKeysLoaded: ignoreKeys.length,
    },
    candidates: capped,
    skipped,
    preview: projectWritePreview(
      capped.map((candidate) => candidate.addProjectInput),
    ),
    nextStep:
      "Show this preview to the builder. Only call buffalo.add_projects for candidates they explicitly approve.",
  };
}

type MachineProjectInventory = Awaited<ReturnType<typeof findMachineProjects>>;

interface DiscoveryDependencies {
  findMachineProjects?: typeof findMachineProjects;
}

function buildResumeBriefFromInventory(
  inventory: MachineProjectInventory,
  audienceInput: z.infer<typeof buildResumeBriefInputSchema>["audience"],
) {
  const candidates = inventory.candidates;
  const skills = topCounts(
    candidates.flatMap((candidate) => candidate.skills),
    12,
  );
  const languages = topCounts(
    candidates.flatMap((candidate) => candidate.languages),
    6,
  );
  const totalRecentCommits = candidates.reduce(
    (sum, candidate) => sum + candidate.recency.commitCount,
    0,
  );
  const activeProjects = candidates.filter(
    (candidate) => candidate.recency.commitCount > 0,
  ).length;
  const audience = audienceFrame(audienceInput);
  const strongest = candidates.slice(0, 6);
  // Aggregate the real accomplishment signal (commit subjects) across the
  // strongest projects, deduped — this is what the co-pilot synthesizes from.
  const recentWork = [
    ...new Set(strongest.flatMap((candidate) => candidate.recentWork ?? [])),
  ].slice(0, 10);
  const headline =
    skills.length > 0
      ? `Builder shipping ${activeProjects || candidates.length} active project${
          (activeProjects || candidates.length) === 1 ? "" : "s"
        } across ${joinForBrief(skills.slice(0, 4))}.`
      : `Builder with ${candidates.length} local project candidate${
          candidates.length === 1 ? "" : "s"
        } ready to organize.`;
  const profileSummary = [
    headline,
    totalRecentCommits > 0
      ? `Local evidence shows ${totalRecentCommits} recent commit${
          totalRecentCommits === 1 ? "" : "s"
        } across approved roots.`
      : "Local evidence is present, but recent commit activity was not detected in the scan window.",
    `The brief is shaped for a ${audience} and uses synthesized metadata rather than raw source files.`,
  ].join(" ");

  return {
    scannedAt: inventory.scannedAt,
    audience,
    headline,
    profileSummary,
    coreSkills: skills,
    languages,
    recentWork,
    projectHighlights: strongest.map((candidate) => ({
      title: candidate.title,
      summary: candidate.resumeSummary ?? candidate.summary,
      bullets: candidate.resumeBullets ?? [],
      // Raw synthesis fuel: actual shipped work + README prose. The co-pilot
      // turns these into polished, accomplishment-first bullets (see synthesis).
      recentWork: candidate.recentWork ?? [],
      readmeExcerpt: candidate.localSignals?.readmeExcerpt ?? null,
      evidence: {
        githubRepoUrl: candidate.githubRepoUrl ?? null,
        evidenceUrls: candidate.evidenceUrls,
        recentCommits: candidate.recency.commitCount,
      },
      sourceKey: candidate.sourceKey,
      localRoot: candidate.localRoot,
    })),
    resumeBullets: [
      skills.length ? `Builds with ${joinForBrief(skills.slice(0, 6))}.` : null,
      activeProjects
        ? `Maintains ${activeProjects} recently active project${
            activeProjects === 1 ? "" : "s"
          } across approved local roots.`
        : null,
      totalRecentCommits
        ? `Shows ${totalRecentCommits} recent commit${
            totalRecentCommits === 1 ? "" : "s"
          } of shipping activity.`
        : null,
      strongest.some(
        (candidate) => candidate.githubRepoUrl || candidate.evidenceUrls.length,
      )
        ? "Connects work to inspectable repositories or external evidence."
        : null,
    ].filter((bullet): bullet is string => Boolean(bullet)),
    privacy: {
      scannedRoots: inventory.approval.scannedRoots,
      refusedRoots: inventory.approval.refusedRoots,
      readPolicy:
        "Uses approved roots and bounded project metadata. Does not return raw source files, secrets, environment variables, or absolute local filesystem paths.",
      writePolicy:
        "This tool is read-only. Use buffalo.preview_project_writes before any project creation.",
    },
    capabilityBoundary: accountCapabilityBoundary,
    synthesis: {
      role: "You are turning raw local signal into a builder's resume/proof bullets.",
      instruction:
        "For each project highlight, use recentWork (real commit subjects), readmeExcerpt, and skills to write 3-5 punchy bullets that LEAD with what was built and its outcome/impact. Group related commits into one accomplishment. Do NOT pad with commit counts, alphabetical tech lists, or filler like 'has a test workflow'. Keep each bullet to one concrete, verifiable line. Never invent metrics or claims the signal does not support. Finish with a one-sentence headline of what this builder ships. The `bullets` already on each highlight are a deterministic fallback — replace them with your synthesis.",
      rules: [
        "Accomplishment first: 'Built X that does Y', not 'made N commits'.",
        "Only claims grounded in recentWork / readmeExcerpt / evidence — no fabrication.",
        "One line per bullet; cut generic tech-stack and workflow filler.",
      ],
    },
    nextStep:
      "Synthesize accomplishment-first bullets per the `synthesis` block using each highlight's recentWork + readmeExcerpt, show them to the builder, then use approved projectHighlights to update Buffalo project descriptions or resume copy.",
  };
}

export async function buildResumeBrief(
  input: z.infer<typeof buildResumeBriefInputSchema>,
  dependencies: DiscoveryDependencies = {},
) {
  const findProjects =
    dependencies.findMachineProjects ?? findMachineProjects;
  const inventory = await findProjects(input);
  return buildResumeBriefFromInventory(inventory, input.audience);
}

function evidenceId(value: string): string {
  return `ev_${createHash("sha256").update(value).digest("hex").slice(0, 12)}`;
}

function candidateEvidenceItems(
  candidate: Awaited<
    ReturnType<typeof findMachineProjects>
  >["candidates"][number],
) {
  const items = [];
  if (candidate.githubRepoUrl) {
    items.push({
      id: evidenceId(
        `${candidate.sourceKey}:github:${candidate.githubRepoUrl}`,
      ),
      type: "github-repo",
      label: "GitHub repository",
      url: candidate.githubRepoUrl,
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      public: true,
    });
  }
  for (const url of candidate.evidenceUrls) {
    items.push({
      id: evidenceId(`${candidate.sourceKey}:url:${url}`),
      type: "external-url",
      label: "External evidence link",
      url,
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      public: true,
    });
  }
  if (candidate.recency.commitCount > 0) {
    items.push({
      id: evidenceId(
        `${candidate.sourceKey}:commits:${candidate.recency.commitCount}`,
      ),
      type: "local-git-signal",
      label: `${candidate.recency.commitCount} recent commit${
        candidate.recency.commitCount === 1 ? "" : "s"
      }`,
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      public: false,
    });
  }
  const sourceFileCount = candidate.localSignals?.sourceFileCount ?? 0;
  if (sourceFileCount > 0) {
    items.push({
      id: evidenceId(`${candidate.sourceKey}:source-files:${sourceFileCount}`),
      type: "local-structure-signal",
      label: `${sourceFileCount} source file${sourceFileCount === 1 ? "" : "s"}`,
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      public: false,
    });
  }
  for (const manifest of candidate.localSignals?.manifests ?? []) {
    items.push({
      id: evidenceId(`${candidate.sourceKey}:manifest:${manifest}`),
      type: "local-manifest-signal",
      label: manifest,
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      public: false,
    });
  }
  return items;
}

function confidenceForCandidate(
  candidate: Awaited<
    ReturnType<typeof findMachineProjects>
  >["candidates"][number],
) {
  const publicEvidence =
    (candidate.githubRepoUrl ? 1 : 0) + candidate.evidenceUrls.length;
  const sourceFiles = candidate.localSignals?.sourceFileCount ?? 0;
  if (publicEvidence > 0 && candidate.recency.commitCount >= 5) {
    return "high";
  }
  if (
    publicEvidence > 0 ||
    candidate.recency.commitCount > 0 ||
    sourceFiles >= 5
  ) {
    return "medium";
  }
  return "low";
}

function projectProofGaps(
  candidate: Awaited<
    ReturnType<typeof findMachineProjects>
  >["candidates"][number],
) {
  const gaps: Array<{
    id: string;
    projectTitle: string;
    sourceKey: string;
    severity: "high" | "medium" | "low";
    gapType:
      | "public-evidence"
      | "outcome"
      | "role"
      | "recency"
      | "validation"
      | "summary";
    message: string;
    nextAction: string;
    whyItMatters: string;
  }> = [];
  const hasPublicEvidence =
    Boolean(candidate.githubRepoUrl) || candidate.evidenceUrls.length > 0;
  const summary =
    `${candidate.summary} ${candidate.resumeSummary ?? ""}`.toLowerCase();
  const bullets = (candidate.resumeBullets ?? []).join(" ").toLowerCase();
  const text = `${summary} ${bullets}`;
  const sourceFiles = candidate.localSignals?.sourceFileCount ?? 0;

  if (!hasPublicEvidence) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:public-evidence`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "high",
      gapType: "public-evidence",
      message:
        "This project has local signals but no public proof link attached.",
      nextAction:
        "Add a GitHub repo, live demo, screenshot, write-up, or other inspectable evidence URL before using it externally.",
      whyItMatters:
        "External reviewers need something they can inspect without seeing local files.",
    });
  }

  if (
    !/\b(user|users|customer|customers|student|students|team|teams|saved|grew|launched|shipped|reduced|increased|used by)\b/.test(
      text,
    )
  ) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:outcome`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "medium",
      gapType: "outcome",
      message:
        "The project summary does not clearly state who benefited or what changed.",
      nextAction:
        "Add one outcome sentence: who used it, what improved, what shipped, or what decision it enabled.",
      whyItMatters:
        "Opportunity reviewers can evaluate shipped impact faster when the outcome is explicit.",
    });
  }

  if (
    !/\b(i|my|owned|led|built|designed|implemented|shipped|maintained|created)\b/.test(
      text,
    )
  ) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:role`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "medium",
      gapType: "role",
      message:
        "The builder's specific role is not obvious from the safe summary.",
      nextAction:
        "Add a role line that names what the builder personally owned, built, or decided.",
      whyItMatters:
        "Evidence is stronger when reviewers can separate individual contribution from project context.",
    });
  }

  if (candidate.recency.commitCount === 0 && sourceFiles > 0) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:recency`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "low",
      gapType: "recency",
      message:
        "The scan found project structure but no recent commit activity in the selected window.",
      nextAction:
        "Log a recent work entry or widen the scan window if this project is still active.",
      whyItMatters:
        "Work velocity is clearer when recent activity and milestones are visible.",
    });
  }

  if (hasPublicEvidence && candidate.recency.commitCount > 0) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:validation`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "low",
      gapType: "validation",
      message:
        "This project has evidence; the next credibility layer is validation.",
      nextAction:
        "Ask a mentor, teammate, user, or organizer to vouch for a specific claim after the project is added.",
      whyItMatters:
        "Vouches turn self-reported work into externally validated work.",
    });
  }

  if ((candidate.resumeSummary ?? candidate.summary).length < 80) {
    gaps.push({
      id: evidenceId(`${candidate.sourceKey}:gap:summary`),
      projectTitle: candidate.title,
      sourceKey: candidate.sourceKey,
      severity: "low",
      gapType: "summary",
      message: "The project summary is thin.",
      nextAction:
        "Expand the summary with the problem, shipped artifact, stack, and current status.",
      whyItMatters:
        "A denser summary helps agents and people route attention without guessing.",
    });
  }

  return gaps;
}

export async function buildEvidenceGraph(
  input: z.infer<typeof buildEvidenceGraphInputSchema>,
  dependencies: DiscoveryDependencies = {},
) {
  const findProjects =
    dependencies.findMachineProjects ?? findMachineProjects;
  const inventory = await findProjects(input);
  const evidence = inventory.candidates.flatMap(candidateEvidenceItems);
  const skills = topCounts(
    inventory.candidates.flatMap((candidate) => candidate.skills),
    30,
  ).map((skill) => {
    const projects = inventory.candidates.filter((candidate) =>
      candidate.skills.includes(skill),
    );
    const evidenceCount = projects
      .flatMap(candidateEvidenceItems)
      .filter((item) => item.public || item.type.includes("local")).length;
    return {
      name: skill,
      projectCount: projects.length,
      evidenceCount,
      confidence: projects.some(
        (project) => confidenceForCandidate(project) === "high",
      )
        ? "high"
        : projects.some(
              (project) => confidenceForCandidate(project) === "medium",
            )
          ? "medium"
          : "low",
      projects: projects.map((project) => ({
        title: project.title,
        sourceKey: project.sourceKey,
      })),
    };
  });
  const projects = inventory.candidates.map((candidate) => {
    const projectEvidence = candidateEvidenceItems(candidate);
    return {
      title: candidate.title,
      sourceKey: candidate.sourceKey,
      localRoot: candidate.localRoot,
      summary: candidate.resumeSummary ?? candidate.summary,
      skills: candidate.skills,
      languages: candidate.languages,
      confidence: confidenceForCandidate(candidate),
      claims: [
        {
          id: evidenceId(`${candidate.sourceKey}:claim:summary`),
          text: candidate.resumeSummary ?? candidate.summary,
          confidence: confidenceForCandidate(candidate),
          evidenceIds: projectEvidence.map((item) => item.id),
        },
        ...candidate.skills.slice(0, 8).map((skill) => ({
          id: evidenceId(`${candidate.sourceKey}:claim:skill:${skill}`),
          text: `Shows ${skill} through ${candidate.title}.`,
          confidence: confidenceForCandidate(candidate),
          evidenceIds: projectEvidence.map((item) => item.id),
        })),
      ],
      evidenceIds: projectEvidence.map((item) => item.id),
      workSignals: {
        recentCommits: candidate.recency.commitCount,
        lastCommitAt: candidate.recency.lastCommitAt,
        sourceFileCount: candidate.localSignals?.sourceFileCount ?? 0,
        manifests: candidate.localSignals?.manifests ?? [],
        scripts: candidate.localSignals?.scripts ?? [],
      },
      publicEvidenceCount: projectEvidence.filter((item) => item.public).length,
    };
  });
  const proofGaps = inventory.candidates.flatMap(projectProofGaps);
  const resumeBrief = input.includeResumeBrief
    ? buildResumeBriefFromInventory(inventory, undefined)
    : undefined;

  return {
    graphVersion: "builder-evidence-graph/v0",
    scannedAt: inventory.scannedAt,
    summary: {
      projectCount: projects.length,
      skillCount: skills.length,
      evidenceCount: evidence.length,
      publicEvidenceCount: evidence.filter((item) => item.public).length,
      proofGapCount: proofGaps.length,
    },
    projects,
    skills,
    evidence,
    proofGaps,
    resumeBrief,
    privacy: {
      scannedRoots: inventory.approval.scannedRoots,
      refusedRoots: inventory.approval.refusedRoots,
      readPolicy:
        "Uses approved roots and bounded project metadata. Does not return raw source files, secrets, environment variables, or absolute local filesystem paths.",
      writePolicy:
        "This tool is read-only. Use buffalo.preview_project_writes and explicit builder approval before creating or updating projects.",
    },
    capabilityBoundary: accountCapabilityBoundary,
    nextStep:
      "Review the graph with the builder, resolve high-severity proof gaps, then add approved projects or work entries.",
  };
}

function joinForBrief(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export async function refreshProjectSuggestions(
  input: z.infer<typeof refreshProjectsInputSchema>,
) {
  const { projects } = await existingProjectSignals();
  const targetProjects = input.projectId
    ? projects.filter((project) => project.id === input.projectId)
    : projects;
  const inventory = await findMachineProjects(input);
  const candidates = inventory.candidates;
  const matches = targetProjects
    .map((project) => {
      const projectRepo = normalizeHostUrl(project.githubRepoUrl);
      const projectTitle = project.title.trim().toLowerCase();
      const candidate = candidates.find((item) => {
        const candidateRepo = normalizeHostUrl(item.githubRepoUrl);
        return (
          (projectRepo && candidateRepo && projectRepo === candidateRepo) ||
          item.title.trim().toLowerCase() === projectTitle
        );
      });
      if (!candidate) {
        return null;
      }
      const suggestedUpdates: SuggestedProjectUpdates = {};
      if (!project.description?.trim() && candidate.summary) {
        suggestedUpdates["description"] = candidate.summary;
      }
      if (
        (project.primarySkills?.length ?? 0) === 0 &&
        candidate.skills.length
      ) {
        suggestedUpdates["primarySkills"] = candidate.skills;
      }
      if (!project.githubRepoUrl && candidate.githubRepoUrl) {
        suggestedUpdates["githubRepoUrl"] = candidate.githubRepoUrl;
      }
      const existingEvidence = new Set(
        project.evidenceBindings?.customUrls ?? [],
      );
      const newEvidence = candidate.evidenceUrls.filter(
        (url) => !existingEvidence.has(url),
      );
      if (newEvidence.length) {
        suggestedUpdates["evidenceUrls"] = newEvidence;
      }
      return {
        projectId: project.id,
        title: project.title,
        matchedCandidate: {
          sourceKey: candidate.sourceKey,
          localRoot: candidate.localRoot,
          activity: candidate.activity,
          recency: candidate.recency,
        },
        suggestedUpdates,
        suggestedWorkEntry:
          candidate.recency.commitCount > 0
            ? {
                title: `Updated ${project.title}`,
                projectId: project.id,
                note: `${candidate.recency.commitCount} recent commit(s) detected in ${candidate.localRoot}. Confirm what shipped before saving.`,
                visibility: "private",
              }
            : null,
      };
    })
    .filter((match): match is NonNullable<typeof match> => Boolean(match));

  const matchedProjectIds = new Set(matches.map((match) => match.projectId));
  return {
    scannedAt: inventory.scannedAt,
    approval: inventory.approval,
    matches,
    unmatchedProjects: targetProjects
      .filter((project) => !matchedProjectIds.has(project.id))
      .map((project) => ({
        projectId: project.id,
        title: project.title,
        reason: "No matching local candidate found by repo URL or title.",
      })),
    newCandidates: candidates
      .filter((candidate) => !candidate.dedupe)
      .map((candidate) => candidate.addProjectInput),
    nextStep:
      "Review suggestedUpdates and suggestedWorkEntry with the builder before calling buffalo.update_project or buffalo.log_work.",
  };
}
