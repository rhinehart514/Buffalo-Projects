import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { z } from "zod";

import {
  getBuilder,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { createMessage, extractJson, MODELS } from "@/services/openaiClient";
import type {
  Builder,
  BuilderDiscoverySettings,
  BuffaloSchool,
  DiscoveryOrgType,
  Project,
  Vouch,
} from "@/types/domain";
import { BUFFALO_SCHOOL_LABELS } from "@/types/domain";
import { logger } from "@/utils/logger";

const DISCOVERY_ORG_TYPES = [
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
] as const satisfies readonly DiscoveryOrgType[];

export type DiscoveryProjectStage =
  | "idea"
  | "building"
  | "launched"
  | "scaling";

const DISCOVERY_PROJECT_STAGES = [
  "idea",
  "building",
  "launched",
  "scaling",
] as const satisfies readonly DiscoveryProjectStage[];

const discoveryOrgTypeSchema = z.enum([
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
]);
const discoveryProjectStageSchema = z.enum([
  "idea",
  "building",
  "launched",
  "scaling",
]);
const buffaloSchoolSchema = z.enum([
  "ub",
  "buff-state",
  "canisius",
  "dyouville",
  "daemen",
  "hilbert",
  "niagara",
  "trocaire",
  "ecc",
  "bryant-stratton",
  "other",
]);
const searchIndexProjectSchema = z.object({
  id: z.string(),
  slug: z.string().nullable().optional(),
  title: z.string(),
  stage: discoveryProjectStageSchema.nullable().optional(),
  description: z.string().nullable().optional(),
  skills: z.array(z.string()),
  evidenceTypes: z.array(z.string()),
});
const searchableFieldsSchema = z.object({
  skills: z.boolean(),
  school: z.boolean(),
  location: z.boolean(),
  graduationYear: z.boolean(),
  metrics: z.boolean(),
});
const searchIndexCandidateSchema = z.object({
  handle: z.string(),
  name: z.string(),
  oneLiner: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  school: z.string().nullable().optional(),
  schoolSlug: buffaloSchoolSchema.nullable().optional(),
  region: z.enum(["wny", "other"]).nullable().optional(),
  major: z.string().nullable().optional(),
  graduationYear: z.number().nullable().optional(),
  location: z.string().nullable().optional(),
  skills: z.array(z.string()),
  targetRoles: z.array(z.string()).optional(),
  projectStages: z.array(discoveryProjectStageSchema),
  evidenceTypes: z.array(z.string()),
  discoveryEnabled: z.boolean().optional(),
  allowedOrgTypes: z.array(discoveryOrgTypeSchema).optional(),
  searchableFields: searchableFieldsSchema.optional(),
  projectCount: z.number().optional(),
  publicProjectCount: z.number(),
  vouchCount: z.number(),
  proofDensityScore: z.number(),
  searchableText: z.string().optional(),
  projects: z.array(searchIndexProjectSchema),
});
const defaultSearchableFields: BuilderDiscoverySettings["searchableFields"] = {
  skills: true,
  school: true,
  location: true,
  graduationYear: true,
  metrics: false,
};

export interface DiscoveryParsedFilters {
  skills?: string[];
  graduationYear?: number;
  location?: string;
  /** Free-text school filter (matches `BuilderSearchIndexDoc.school`). */
  school?: string;
  /** Canonical Buffalo-area school slug. Used by `/at/[school]`. */
  schoolSlug?: BuffaloSchool;
  /** `wny` filters to greater-Buffalo builders. Used by `/in/buffalo`. */
  region?: "wny";
  projectStage?: DiscoveryProjectStage[];
  evidenceTypes?: string[];
  minVouches?: number;
  minProjects?: number;
  hasLiveDemo?: boolean;
}

export interface BuilderSearchIndexDoc {
  builderId: string;
  handle: string;
  name: string;
  oneLiner?: string | null;
  avatarUrl?: string | null;
  /** Display label for the school (free-text or enum label). */
  school?: string | null;
  /** Canonical Buffalo-area school slug, or null. */
  schoolSlug?: BuffaloSchool | null;
  /** Builder-anchored region; "wny" for greater-Buffalo. */
  region?: "wny" | "other" | null;
  major?: string | null;
  graduationYear?: number | null;
  location?: string | null;
  skills: string[];
  targetRoles: string[];
  projectStages: DiscoveryProjectStage[];
  evidenceTypes: string[];
  discoveryEnabled: boolean;
  allowedOrgTypes: DiscoveryOrgType[];
  searchableFields: BuilderDiscoverySettings["searchableFields"];
  projectCount: number;
  publicProjectCount: number;
  vouchCount: number;
  proofDensityScore: number;
  searchableText: string;
  projects: Array<{
    id: string;
    slug?: string | null;
    title: string;
    stage?: DiscoveryProjectStage | null;
    description?: string | null;
    skills: string[];
    evidenceTypes: string[];
  }>;
  lastActiveAt?: Date | null;
  updatedAt?: Date | null;
}

export interface SearchBuildersInput extends DiscoveryParsedFilters {
  query?: string;
  orgType?: DiscoveryOrgType;
  limit?: number;
  offset?: number;
}

export interface DiscoverySearchResult {
  total: number;
  builders: Array<{
    id: string;
    handle: string;
    name: string;
    oneLiner?: string | null;
    avatarUrl?: string | null;
    school?: string | null;
    schoolSlug?: BuffaloSchool | null;
    region?: "wny" | "other" | null;
    graduationYear?: number | null;
    location?: string | null;
    skills: string[];
    projectCount: number;
    vouchCount: number;
    proofDensityScore: number;
    matchReasons: string[];
    evidenceTypes: string[];
    projects: BuilderSearchIndexDoc["projects"];
  }>;
  parsedFilters: DiscoveryParsedFilters;
}

export type DiscoveryBuilderProfile = DiscoverySearchResult["builders"][number];

function uniq(values: Array<string | undefined | null>): string[] {
  return Array.from(
    new Set(
      values
        .filter((value): value is string => Boolean(value?.trim()))
        .map((value) => value.trim().toLowerCase()),
    ),
  );
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

export function parseDiscoveryQueryHeuristic(
  query: string,
): DiscoveryParsedFilters {
  const text = query.toLowerCase();
  const filters: DiscoveryParsedFilters = {};

  const yearMatch = text.match(/\b(20[2-4]\d)\b/);
  if (yearMatch?.[1]) {
    filters.graduationYear = Number(yearMatch[1]);
  }

  const minVouchMatch = text.match(/(?:at least|min(?:imum)?)\s+(\d+)\s+vouch/);
  if (minVouchMatch?.[1]) {
    filters.minVouches = Number(minVouchMatch[1]);
  }

  const minProjectMatch = text.match(
    /(?:at least|min(?:imum)?)\s+(\d+)\s+project/,
  );
  if (minProjectMatch?.[1]) {
    filters.minProjects = Number(minProjectMatch[1]);
  }

  const stages = DISCOVERY_PROJECT_STAGES.filter((stage) =>
    text.includes(stage),
  );
  if (text.includes("shipped") || text.includes("live product")) {
    stages.push("launched");
  }
  if (stages.length) {
    filters.projectStage = Array.from(new Set(stages));
  }

  const evidenceTypes: string[] = [];
  if (text.includes("github") || text.includes("repo")) {
    evidenceTypes.push("github");
  }
  if (text.includes("vouch") || text.includes("reference")) {
    evidenceTypes.push("vouch");
  }
  if (text.includes("revenue") || text.includes("sales")) {
    evidenceTypes.push("revenue");
  }
  if (text.includes("users") || text.includes("customers")) {
    evidenceTypes.push("users");
  }
  if (text.includes("demo") || text.includes("live")) {
    evidenceTypes.push("liveDemo");
    filters.hasLiveDemo = true;
  }
  if (evidenceTypes.length) {
    filters.evidenceTypes = Array.from(new Set(evidenceTypes));
  }

  const knownSkills = [
    "ai",
    "analytics",
    "backend",
    "computer science",
    "design",
    "firebase",
    "founder",
    "frontend",
    "full-stack",
    "github",
    "growth",
    "next.js",
    "python",
    "react",
    "sales",
    "typescript",
  ];
  const skills = knownSkills.filter((skill) => text.includes(skill));
  if (/\bcs\b/.test(text)) {
    skills.push("computer science");
  }
  if (skills.length) {
    filters.skills = Array.from(new Set(skills));
  }

  const locationMatch = text.match(
    /\b(?:in|near|around)\s+([a-z][a-z\s,-]{2,40})/,
  );
  if (locationMatch?.[1]) {
    filters.location = locationMatch[1]
      .replace(/\b(with|who|that|and|or)\b.*$/, "")
      .trim();
  }

  return filters;
}

async function parseDiscoveryQuery(
  query: string,
): Promise<DiscoveryParsedFilters> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {};
  }

  try {
    const result = await createMessage({
      model: MODELS.FAST,
      maxTokens: 600,
      systemPrompt:
        "Extract structured discovery filters for Buffalo Projects builder search. Return only compact JSON with optional keys: skills string[], graduationYear number, location string, school string, projectStage string[], evidenceTypes string[], minVouches number, minProjects number, hasLiveDemo boolean.",
      userMessage: trimmed,
    });
    return normalizeParsedFilters(
      extractJson<DiscoveryParsedFilters>(result.content),
    );
  } catch (err) {
    logger.warn("Discovery query AI parsing failed; using heuristic parser", {
      error: err instanceof Error ? err.message : String(err),
    });
    return parseDiscoveryQueryHeuristic(trimmed);
  }
}

function normalizeParsedFilters(
  filters: DiscoveryParsedFilters,
): DiscoveryParsedFilters {
  return {
    ...(filters.skills?.length
      ? { skills: uniq(filters.skills).slice(0, 12) }
      : {}),
    ...(typeof filters.graduationYear === "number" &&
    filters.graduationYear >= 2020 &&
    filters.graduationYear <= 2040
      ? { graduationYear: filters.graduationYear }
      : {}),
    ...(filters.location?.trim() ? { location: filters.location.trim() } : {}),
    ...(filters.school?.trim() ? { school: filters.school.trim() } : {}),
    ...(filters.schoolSlug && filters.schoolSlug in BUFFALO_SCHOOL_LABELS
      ? { schoolSlug: filters.schoolSlug }
      : {}),
    ...(filters.region === "wny" ? { region: "wny" as const } : {}),
    ...(filters.projectStage?.length
      ? {
          projectStage: filters.projectStage.filter(
            (stage): stage is DiscoveryProjectStage =>
              DISCOVERY_PROJECT_STAGES.includes(stage),
          ),
        }
      : {}),
    ...(filters.evidenceTypes?.length
      ? { evidenceTypes: uniq(filters.evidenceTypes).slice(0, 12) }
      : {}),
    ...(typeof filters.minVouches === "number" && filters.minVouches > 0
      ? { minVouches: Math.min(Math.floor(filters.minVouches), 50) }
      : {}),
    ...(typeof filters.minProjects === "number" && filters.minProjects > 0
      ? { minProjects: Math.min(Math.floor(filters.minProjects), 50) }
      : {}),
    ...(filters.hasLiveDemo ? { hasLiveDemo: true } : {}),
  };
}

function parseSearchIndexDoc(
  builderId: string,
  value: DocumentData,
): BuilderSearchIndexDoc | null {
  const parsed = searchIndexCandidateSchema.safeParse(value);
  if (!parsed.success) {
    return null;
  }
  const index = parsed.data;
  return {
    builderId,
    handle: index.handle,
    name: index.name,
    oneLiner: index.oneLiner ?? null,
    avatarUrl: index.avatarUrl ?? null,
    school: index.school ?? null,
    schoolSlug: index.schoolSlug ?? null,
    region: index.region ?? null,
    major: index.major ?? null,
    graduationYear: index.graduationYear ?? null,
    location: index.location ?? null,
    skills: index.skills,
    targetRoles: index.targetRoles ?? [],
    projectStages: index.projectStages,
    evidenceTypes: index.evidenceTypes,
    discoveryEnabled: index.discoveryEnabled ?? false,
    allowedOrgTypes: index.allowedOrgTypes ?? [],
    searchableFields: index.searchableFields ?? defaultSearchableFields,
    projectCount: index.projectCount ?? index.publicProjectCount,
    publicProjectCount: index.publicProjectCount,
    vouchCount: index.vouchCount,
    proofDensityScore: index.proofDensityScore,
    searchableText: index.searchableText ?? `${index.name} ${index.handle}`,
    projects: index.projects,
  };
}

function getProjectEvidenceTypes(project: Project): string[] {
  const evidenceTypes: string[] = [];
  if (project.githubRepoUrl || project.evidenceBindings?.githubRepo) {
    evidenceTypes.push("github");
  }
  if (project.projectUrl || project.projectUrlStatus === "live") {
    evidenceTypes.push("liveDemo");
  }
  if (project.metricLabel || project.metricValue) {
    const metricText =
      `${project.metricLabel ?? ""} ${project.metricValue ?? ""}`.toLowerCase();
    if (metricText.includes("revenue") || metricText.includes("$")) {
      evidenceTypes.push("revenue");
    }
    if (metricText.includes("user") || metricText.includes("customer")) {
      evidenceTypes.push("users");
    }
    evidenceTypes.push("metrics");
  }
  if (project.proofStatements?.length) {
    evidenceTypes.push("proofStatement");
  }
  return Array.from(new Set(evidenceTypes));
}

function normalizeProjectStage(
  stage: Project["stage"],
): DiscoveryProjectStage | null {
  if (!stage) {
    return null;
  }
  if (stage === "launching" || stage === "testing") {
    return "launched";
  }
  if (stage === "research" || stage === "planning") {
    return "idea";
  }
  if (stage === "idea" || stage === "building" || stage === "scaling") {
    return stage;
  }
  return null;
}

function calculateProofDensity(projects: Project[], vouches: Vouch[]): number {
  const publicProjects = projects.filter(
    (project) => project.privacy === "public",
  );
  const githubCount = projects.filter(
    (project) => project.githubRepoUrl || project.evidenceBindings?.githubRepo,
  ).length;
  const liveCount = projects.filter(
    (project) => project.projectUrl || project.projectUrlStatus === "live",
  ).length;
  const statementCount = projects.reduce(
    (sum, project) => sum + (project.proofStatements?.length ?? 0),
    0,
  );

  return (
    publicProjects.length * 8 +
    githubCount * 6 +
    liveCount * 6 +
    Math.min(vouches.length, 10) * 5 +
    Math.min(statementCount, 12) * 2
  );
}

export function buildBuilderSearchIndexDoc(
  builder: Builder,
  projects: Project[],
  vouches: Vouch[],
): BuilderSearchIndexDoc {
  const discovery = builder.discovery ?? {
    enabled: false,
    allowedOrgTypes: ["recruiter", "accelerator"],
    searchableFields: {
      skills: true,
      school: true,
      location: true,
      graduationYear: true,
      metrics: false,
    },
  };
  const publicProjects = projects.filter(
    (project) => project.privacy === "public",
  );
  const indexedProjects = publicProjects.map((project) => {
    const evidenceTypes = getProjectEvidenceTypes(project);
    return {
      id: project.id,
      slug: project.slug ?? null,
      title: project.title,
      stage: normalizeProjectStage(project.stage),
      description: project.description,
      skills: uniq([...(project.primarySkills ?? []), project.category]),
      evidenceTypes,
    };
  });
  const skills = uniq([
    ...(builder.tags ?? []),
    ...(builder.targetRoles ?? []),
    ...(builder.aiTools ?? []),
    ...indexedProjects.flatMap((project) => project.skills),
  ]);
  const evidenceTypes = Array.from(
    new Set([
      ...indexedProjects.flatMap((project) => project.evidenceTypes),
      ...(vouches.length ? ["vouch"] : []),
    ]),
  );
  const projectStages = Array.from(
    new Set(
      indexedProjects
        .map((project) => project.stage)
        .filter((stage): stage is DiscoveryProjectStage => Boolean(stage)),
    ),
  );
  const schoolLabel =
    builder.schoolName ??
    (builder.school ? BUFFALO_SCHOOL_LABELS[builder.school] : undefined);
  const locationLabel =
    builder.location?.city ??
    (builder as unknown as { location?: string }).location;
  const searchableParts = [
    builder.name,
    builder.handle,
    builder.oneLiner,
    builder.bio,
    discovery.searchableFields.school ? schoolLabel : undefined,
    builder.major,
    discovery.searchableFields.location ? locationLabel : undefined,
    discovery.searchableFields.skills ? skills.join(" ") : undefined,
    indexedProjects.map((project) => project.title).join(" "),
    indexedProjects.map((project) => project.description).join(" "),
  ];

  return {
    builderId: builder.uid,
    handle: builder.handle,
    name: builder.name,
    oneLiner: builder.oneLiner ?? builder.bio ?? null,
    avatarUrl: builder.avatarUrl ?? null,
    school: discovery.searchableFields.school ? (schoolLabel ?? null) : null,
    schoolSlug: discovery.searchableFields.school
      ? (builder.school ?? null)
      : null,
    region: builder.location?.region ?? null,
    major: builder.major ?? null,
    graduationYear: discovery.searchableFields.graduationYear
      ? (builder.gradYear ?? null)
      : null,
    location: discovery.searchableFields.location
      ? (locationLabel ?? null)
      : null,
    skills: discovery.searchableFields.skills ? skills : [],
    targetRoles: builder.targetRoles ?? [],
    projectStages,
    evidenceTypes,
    discoveryEnabled: discovery.enabled,
    allowedOrgTypes: discovery.allowedOrgTypes.filter((type) =>
      DISCOVERY_ORG_TYPES.includes(type),
    ),
    searchableFields: discovery.searchableFields,
    projectCount: projects.length,
    publicProjectCount: publicProjects.length,
    vouchCount: vouches.length,
    proofDensityScore: calculateProofDensity(projects, vouches),
    searchableText: searchableParts.filter(Boolean).join(" ").toLowerCase(),
    projects: indexedProjects.slice(0, 6),
    lastActiveAt: toDate(builder.lastActiveAt) ?? null,
    updatedAt: new Date(),
  };
}

async function reindexBuilderForDiscovery(
  builderId: string,
): Promise<BuilderSearchIndexDoc | null> {
  const builder = await getBuilder(builderId);
  if (!builder) {
    await adminDb.collection("builderSearchIndex").doc(builderId).delete();
    return null;
  }
  const [projects, vouches] = await Promise.all([
    getBuilderProjects(builderId).catch(() => []),
    getVouchesForBuilder(builderId).catch(() => []),
  ]);
  const indexDoc = buildBuilderSearchIndexDoc(builder, projects, vouches);
  await adminDb
    .collection("builderSearchIndex")
    .doc(builderId)
    .set(
      {
        ...indexDoc,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  return indexDoc;
}

export async function safeReindexBuilderForDiscovery(
  builderId: string,
): Promise<void> {
  try {
    await reindexBuilderForDiscovery(builderId);
  } catch (err) {
    logger.warn("Failed to update builderSearchIndex", {
      builderId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

function matchesText(index: BuilderSearchIndexDoc, query?: string): boolean {
  if (!query?.trim()) {
    return true;
  }
  const terms = uniq(query.split(/\s+/)).filter((term) => term.length > 2);
  if (!terms.length) {
    return true;
  }
  return terms.some((term) => index.searchableText.includes(term));
}

function getMatchReasons(
  index: BuilderSearchIndexDoc,
  filters: DiscoveryParsedFilters,
): string[] {
  const reasons: string[] = [];
  if (
    filters.skills?.some((skill) =>
      index.skills.some((indexed) => indexed.includes(skill)),
    )
  ) {
    reasons.push("Matched skills from projects and profile");
  }
  if (
    filters.graduationYear &&
    index.graduationYear === filters.graduationYear
  ) {
    reasons.push(`Graduates ${filters.graduationYear}`);
  }
  if (
    filters.projectStage?.some((stage) => index.projectStages.includes(stage))
  ) {
    reasons.push("Has projects at the requested stage");
  }
  if (
    filters.evidenceTypes?.some((type) => index.evidenceTypes.includes(type))
  ) {
    reasons.push("Has requested evidence signals");
  }
  if (filters.minVouches && index.vouchCount >= filters.minVouches) {
    reasons.push(`${index.vouchCount} vouches`);
  }
  if (filters.minProjects && index.publicProjectCount >= filters.minProjects) {
    reasons.push(`${index.publicProjectCount} public projects`);
  }
  if (!reasons.length) {
    reasons.push("Matched query text and proof density");
  }
  return reasons.slice(0, 4);
}

function matchesFilters(
  index: BuilderSearchIndexDoc,
  filters: DiscoveryParsedFilters,
): boolean {
  if (
    filters.skills?.length &&
    !filters.skills.some((skill) =>
      index.skills.some((indexed) => indexed.includes(skill)),
    )
  ) {
    return false;
  }
  if (
    filters.graduationYear &&
    index.graduationYear !== filters.graduationYear
  ) {
    return false;
  }
  if (
    filters.location &&
    !index.location?.toLowerCase().includes(filters.location.toLowerCase())
  ) {
    return false;
  }
  if (
    filters.school &&
    !index.school?.toLowerCase().includes(filters.school.toLowerCase())
  ) {
    return false;
  }
  if (filters.schoolSlug && index.schoolSlug !== filters.schoolSlug) {
    return false;
  }
  if (filters.region === "wny" && index.region !== "wny") {
    return false;
  }
  if (
    filters.projectStage?.length &&
    !filters.projectStage.some((stage) => index.projectStages.includes(stage))
  ) {
    return false;
  }
  if (
    filters.evidenceTypes?.length &&
    !filters.evidenceTypes.some((type) => index.evidenceTypes.includes(type))
  ) {
    return false;
  }
  if (filters.minVouches && index.vouchCount < filters.minVouches) {
    return false;
  }
  if (filters.minProjects && index.publicProjectCount < filters.minProjects) {
    return false;
  }
  if (filters.hasLiveDemo && !index.evidenceTypes.includes("liveDemo")) {
    return false;
  }
  return true;
}

export async function searchBuildersForDiscovery(
  input: SearchBuildersInput,
): Promise<DiscoverySearchResult> {
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const offset = Math.max(input.offset ?? 0, 0);
  const parsedFilters = normalizeParsedFilters({
    ...(input.query ? await parseDiscoveryQuery(input.query) : {}),
    ...input,
  });
  const orgType = input.orgType ?? "recruiter";

  const query = adminDb
    .collection("builderSearchIndex")
    .where("discoveryEnabled", "==", true)
    .where("allowedOrgTypes", "array-contains", orgType);

  const snap = await query.limit(300).get();
  const indexes = snap.docs.flatMap((doc) => {
    const index = parseSearchIndexDoc(doc.id, doc.data());
    return index ? [index] : [];
  });

  const filtered = indexes
    .filter((index) => matchesText(index, input.query))
    .filter((index) => matchesFilters(index, parsedFilters))
    .sort((a, b) => b.proofDensityScore - a.proofDensityScore);

  return {
    total: filtered.length,
    parsedFilters,
    builders: filtered.slice(offset, offset + limit).map((index) => ({
      id: index.builderId,
      handle: index.handle,
      name: index.name,
      oneLiner: index.oneLiner,
      avatarUrl: index.avatarUrl,
      school: index.school,
      schoolSlug: index.schoolSlug ?? null,
      region: index.region ?? null,
      graduationYear: index.graduationYear,
      location: index.location,
      skills: index.skills.slice(0, 12),
      projectCount: index.publicProjectCount,
      vouchCount: index.vouchCount,
      proofDensityScore: index.proofDensityScore,
      matchReasons: getMatchReasons(index, parsedFilters),
      evidenceTypes: index.evidenceTypes,
      projects: index.projects,
    })),
  };
}

export async function getDiscoveryBuilderProfileByHandle(
  handle: string,
  orgType: DiscoveryOrgType = "recruiter",
): Promise<DiscoveryBuilderProfile | null> {
  const normalizedHandle = handle.trim().toLowerCase();
  if (!normalizedHandle) {
    return null;
  }

  const snap = await adminDb
    .collection("builderSearchIndex")
    .where("handle", "==", normalizedHandle)
    .where("discoveryEnabled", "==", true)
    .where("allowedOrgTypes", "array-contains", orgType)
    .limit(1)
    .get();

  if (snap.empty) {
    return null;
  }

  const doc = snap.docs[0]!;
  const index = parseSearchIndexDoc(doc.id, doc.data());
  if (!index) {
    return null;
  }
  return {
    id: index.builderId,
    handle: index.handle,
    name: index.name,
    oneLiner: index.oneLiner,
    avatarUrl: index.avatarUrl,
    school: index.school,
    schoolSlug: index.schoolSlug ?? null,
    region: index.region ?? null,
    graduationYear: index.graduationYear,
    location: index.location,
    skills: index.skills.slice(0, 12),
    projectCount: index.publicProjectCount,
    vouchCount: index.vouchCount,
    proofDensityScore: index.proofDensityScore,
    matchReasons: ["Consented to discovery for your organization type"],
    evidenceTypes: index.evidenceTypes,
    projects: index.projects,
  };
}
