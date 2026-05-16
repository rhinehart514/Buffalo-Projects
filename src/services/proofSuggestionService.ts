import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";

import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { adminDb } from "@/services/firebaseAdmin";
import { getProject, updateProject } from "@/services/projectService";
import { createManualWorkEntry } from "@/services/workEntryService";
import type {
  Project,
  ProofSuggestion,
  ProofSuggestionKind,
} from "@/types/accelerator";

type SuggestionDraft = Omit<
  ProofSuggestion,
  "id" | "builderId" | "status" | "createdAt" | "reviewedAt"
>;

type SuggestionPatch = Partial<
  Pick<
    ProofSuggestion,
    "title" | "claim" | "projectId" | "evidenceUrls" | "skills" | "kind"
  >
>;

function suggestionsRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("proofSuggestions");
}

function toDate(value: unknown): Date | undefined {
  return (value as { toDate?: () => Date } | undefined)?.toDate?.();
}

function toSuggestion(
  doc: DocumentSnapshot,
  builderId: string,
): ProofSuggestion {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    projectId: data["projectId"] as string | undefined,
    kind: (data["kind"] as ProofSuggestionKind | undefined) ?? "claim",
    source: "now_input",
    status:
      (data["status"] as ProofSuggestion["status"] | undefined) ?? "pending",
    title: (data["title"] as string | undefined) ?? "Project suggestion",
    claim: (data["claim"] as string | undefined) ?? "",
    evidenceUrls: (data["evidenceUrls"] as string[] | undefined) ?? [],
    skills: (data["skills"] as string[] | undefined) ?? [],
    confidence:
      (data["confidence"] as ProofSuggestion["confidence"] | undefined) ??
      "medium",
    provenance: (data["provenance"] as string | undefined) ?? "Now input",
    rawInput: data["rawInput"] as string | undefined,
    approvedWorkEntryId: data["approvedWorkEntryId"] as string | undefined,
    createdAt: toDate(data["createdAt"]) ?? new Date(),
    reviewedAt: toDate(data["reviewedAt"]),
  };
}

function cleanText(value: string, max = 280): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function unique(values: string[], max: number): string[] {
  return Array.from(
    new Set(values.map((value) => cleanText(value, 120)).filter(Boolean)),
  ).slice(0, max);
}

export function extractEvidenceUrls(input: string): string[] {
  return unique(
    (input.match(/https?:\/\/[^\s<>"']+/g) ?? [])
      .map((url) => url.replace(/[),.;!?]+$/g, ""))
      .filter((url) => {
        try {
          new URL(url);
          return true;
        } catch {
          return false;
        }
      }),
    8,
  );
}

function detectSkills(input: string): string[] {
  const text = input.toLowerCase();
  const candidates: Array<[string, string[]]> = [
    ["React", ["react", "jsx", "component"]],
    ["Next.js", ["next.js", "nextjs", "app router"]],
    ["TypeScript", ["typescript", "tsc", "type-safe", "types"]],
    ["Firebase", ["firebase", "firestore", "auth"]],
    ["GitHub", ["github", "repo", "pull request", "commit"]],
    ["API design", ["api", "endpoint", "webhook"]],
    ["AI systems", ["ai", "agent", "mcp", "llm", "prompt"]],
    ["Product design", ["figma", "ux", "prototype", "design"]],
    ["Deployment", ["deploy", "vercel", "production", "launch"]],
    ["Data", ["sql", "analytics", "metric", "dashboard"]],
    ["Growth", ["users", "customer", "conversion", "marketing"]],
  ];
  return candidates
    .filter(([, needles]) => needles.some((needle) => text.includes(needle)))
    .map(([label]) => label)
    .slice(0, 6);
}

function findProject(input: string, projects: Project[]): Project | undefined {
  const text = input.toLowerCase();
  const urls = extractEvidenceUrls(input).map((url) =>
    url.replace(/\/$/, "").toLowerCase(),
  );

  return projects.find((project) => {
    const repo = project.githubRepoUrl?.replace(/\/$/, "").toLowerCase();
    const live = project.projectUrl?.replace(/\/$/, "").toLowerCase();
    if ((repo && urls.includes(repo)) || (live && urls.includes(live))) {
      return true;
    }
    const words = project.title
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 3);
    return words.length > 0 && words.some((word) => text.includes(word));
  });
}

function detectKind(input: string, mode?: string): ProofSuggestionKind {
  const text = input.toLowerCase();
  if (mode === "use") {
    return "use";
  }
  if (extractEvidenceUrls(input).length > 0) {
    return "evidence";
  }
  if (
    /\b(shipped|built|launched|deployed|released|fixed|added|improved)\b/.test(
      text,
    )
  ) {
    return "milestone";
  }
  return "claim";
}

export function buildProofSuggestionDraft(args: {
  input: string;
  projects: Project[];
  projectId?: string;
  mode?: string;
}): SuggestionDraft {
  const rawInput = cleanText(args.input, 4000);
  const project =
    args.projects.find((item) => item.id === args.projectId) ??
    findProject(rawInput, args.projects);
  const evidenceUrls = extractEvidenceUrls(rawInput);
  const kind = detectKind(rawInput, args.mode);
  const firstSentence = cleanText(
    rawInput.split(/[.!?]\s/)[0] ?? rawInput,
    160,
  );
  const title =
    kind === "use"
      ? "Package project for use"
      : firstSentence || "Review this project";
  const claim =
    kind === "use"
      ? cleanText(rawInput, 500)
      : cleanText(rawInput, 500) ||
        "This suggests a concrete piece of work that can strengthen the public page.";
  const skills = detectSkills(rawInput);
  const confidence =
    project && evidenceUrls.length > 0 ? "high" : project ? "medium" : "low";

  return {
    projectId: project?.id,
    kind,
    source: evidenceUrls.length > 0 ? "url" : "now_input",
    title,
    claim,
    evidenceUrls,
    skills,
    confidence,
    provenance:
      evidenceUrls.length > 0 ? "Now input with source URL" : "Now input",
    rawInput,
  };
}

export async function createProofSuggestion(
  builderId: string,
  draft: SuggestionDraft,
): Promise<ProofSuggestion> {
  const now = new Date();
  const payload: Record<string, unknown> = {
    ...draft,
    builderId,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
  };
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) {
      delete payload[key];
    }
  });

  const ref = await suggestionsRef(builderId).add(payload);
  return {
    id: ref.id,
    builderId,
    status: "pending",
    createdAt: now,
    ...draft,
  };
}

export async function getProofSuggestions(
  builderId: string,
  opts?: { status?: ProofSuggestion["status"]; limit?: number },
): Promise<ProofSuggestion[]> {
  let query = suggestionsRef(builderId).limit(Math.min(opts?.limit ?? 50, 100));
  if (opts?.status) {
    query = query.where("status", "==", opts.status);
  }
  const snap = await query.get();
  return snap.docs
    .map((doc) => toSuggestion(doc, builderId))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function updateProofSuggestion(
  builderId: string,
  suggestionId: string,
  patch: SuggestionPatch,
): Promise<ProofSuggestion | null> {
  const cleanPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) {
    cleanPatch["title"] = cleanText(patch.title, 160);
  }
  if (patch.claim !== undefined) {
    cleanPatch["claim"] = cleanText(patch.claim, 700);
  }
  if (patch.projectId !== undefined) {
    cleanPatch["projectId"] = patch.projectId || FieldValue.delete();
  }
  if (patch.evidenceUrls !== undefined) {
    cleanPatch["evidenceUrls"] = sanitizeEvidenceUrls(patch.evidenceUrls, 8);
  }
  if (patch.skills !== undefined) {
    cleanPatch["skills"] = unique(patch.skills, 8);
  }
  if (patch.kind !== undefined) {
    cleanPatch["kind"] = patch.kind;
  }

  if (Object.keys(cleanPatch).length > 0) {
    await suggestionsRef(builderId).doc(suggestionId).update(cleanPatch);
  }

  const doc = await suggestionsRef(builderId).doc(suggestionId).get();
  return doc.exists ? toSuggestion(doc, builderId) : null;
}

export async function rejectProofSuggestion(
  builderId: string,
  suggestionId: string,
): Promise<ProofSuggestion | null> {
  await suggestionsRef(builderId).doc(suggestionId).update({
    status: "rejected",
    reviewedAt: FieldValue.serverTimestamp(),
  });
  const doc = await suggestionsRef(builderId).doc(suggestionId).get();
  return doc.exists ? toSuggestion(doc, builderId) : null;
}

export async function approveProofSuggestion(
  builderId: string,
  suggestionId: string,
): Promise<{ suggestion: ProofSuggestion | null; entryId?: string }> {
  const ref = suggestionsRef(builderId).doc(suggestionId);
  const doc = await ref.get();
  if (!doc.exists) {
    return { suggestion: null };
  }

  const suggestion = toSuggestion(doc, builderId);
  const evidenceUrls = sanitizeEvidenceUrls(suggestion.evidenceUrls, 10);
  const entry = await createManualWorkEntry(builderId, {
    title: suggestion.title,
    projectId: suggestion.projectId,
    annotation: JSON.stringify({
      claim: suggestion.claim,
      evidenceUrls,
      skills: suggestion.skills,
      provenance: suggestion.provenance,
    }),
  });

  if (suggestion.projectId) {
    const project = await getProject(builderId, suggestion.projectId);
    if (project) {
      await updateProject(builderId, project.id, {
        proofStatements: unique(
          [...(project.proofStatements ?? []), suggestion.claim],
          12,
        ),
        primarySkills: unique(
          [...(project.primarySkills ?? []), ...suggestion.skills],
          12,
        ),
        evidenceBindings: {
          ...(project.evidenceBindings ?? {}),
          customUrls: sanitizeEvidenceUrls(
            [...(project.evidenceBindings?.customUrls ?? []), ...evidenceUrls],
            10,
          ),
        },
      });
    }
  }

  await ref.update({
    status: "approved",
    approvedWorkEntryId: entry.id,
    reviewedAt: FieldValue.serverTimestamp(),
  });
  const updated = await ref.get();
  return {
    suggestion: updated.exists ? toSuggestion(updated, builderId) : null,
    entryId: entry.id,
  };
}
