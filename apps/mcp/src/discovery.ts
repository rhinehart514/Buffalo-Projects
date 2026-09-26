import { relative } from "node:path";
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
  sourceKeyForRoot,
} from "./security.js";
import {
  findProjectsInputSchema,
  previewProjectWritesInputSchema,
} from "./schemas.js";

interface IgnoreKeysResponse {
  keys?: unknown;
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

export async function existingProjectSignals() {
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
  const roots =
    input.roots ??
    process.env["BUFFALO_SCAN_ROOTS"]?.split(",").map((root) => root.trim()) ??
    (process.env["BUFFALO_SCAN_CWD"] ? [process.env["BUFFALO_SCAN_CWD"]] : []);
  if (roots.length === 0 || roots.some((root) => !root.trim())) {
    throw new Error(
      "Provide explicit, non-empty scan roots before scanning local projects.",
    );
  }
  const resolved = roots.map(realScanRoot);
  const refusedRoots = resolved.flatMap((root, index) =>
    root.error
      ? [
          {
            root: `root-${index + 1}`,
            reason: root.error,
          },
        ]
      : [],
  );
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
          localRoot: relative(scan.root, scan.target) || ".",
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
        : "Scanned only the roots explicitly configured for local discovery.",
      scannedRoots: allowedRoots.map((_, index) => `root-${index + 1}`),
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

export type MachineProjectInventory = Awaited<
  ReturnType<typeof findMachineProjects>
>;

export interface DiscoveryDependencies {
  findMachineProjects?: typeof findMachineProjects;
}
