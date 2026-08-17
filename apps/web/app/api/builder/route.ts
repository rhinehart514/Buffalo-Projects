import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { createExternalProjectRef } from "@/services/contributionAttributionService";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import {
  getBuilder,
  createBuilder,
  toClientSafeBuilder,
  updateBuilder,
} from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { createProject } from "@/services/projectService";
import { createManualWorkEntry } from "@/services/workEntryService";
import type {
  AITool,
  Availability,
  BuilderDiscoverySettings,
  BuilderMode,
  DiscoveryOrgType,
  Track,
} from "@/types/domain";
import { logger } from "@/utils/logger";

const AVAILABILITY_VALUES: readonly Availability[] = [
  "internship",
  "full-time",
  "freelance",
  "not-looking",
];

const AI_TOOL_VALUES: readonly AITool[] = [
  "claude",
  "chatgpt",
  "gemini",
  "copilot",
  "cursor",
  "v0",
  "replit",
  "lovable",
  "n8n",
  "zapier",
  "make",
  "other",
];

const MAX_TAGS = 10;
const MAX_SEEKING = 7;
const OPEN_TO_VALUES = ["hiring", "collab", "mentoring", "feedback"] as const;
const DISCOVERY_ORG_TYPES = [
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
] as const satisfies readonly DiscoveryOrgType[];
const DISCOVERY_SEARCHABLE_FIELDS = [
  "skills",
  "school",
  "location",
  "graduationYear",
  "metrics",
] as const satisfies readonly (keyof BuilderDiscoverySettings["searchableFields"])[];
const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "dashboard",
  "settings",
  "join",
  "apply",
  "signin",
  "signup",
  "program",
  "opportunities",
  "cohorts",
  "about",
  "help",
  "support",
  "buffalo",
]);

function sanitizeHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

function defaultDiscoverySettings(): BuilderDiscoverySettings {
  return {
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
}

function sanitizeDiscoverySettings(
  raw: unknown,
  existing?: BuilderDiscoverySettings,
): BuilderDiscoverySettings | NextResponse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return NextResponse.json(
      { error: "discovery must be an object" },
      { status: 400 },
    );
  }

  const input = raw as Record<string, unknown>;
  const base = {
    ...defaultDiscoverySettings(),
    ...existing,
    searchableFields: {
      ...defaultDiscoverySettings().searchableFields,
      ...existing?.searchableFields,
    },
  };

  let enabled = base.enabled;
  if ("enabled" in input) {
    if (typeof input["enabled"] !== "boolean") {
      return NextResponse.json(
        { error: "discovery.enabled must be a boolean" },
        { status: 400 },
      );
    }
    enabled = input["enabled"];
  }

  let allowedOrgTypes = base.allowedOrgTypes;
  if ("allowedOrgTypes" in input) {
    if (!Array.isArray(input["allowedOrgTypes"])) {
      return NextResponse.json(
        { error: "discovery.allowedOrgTypes must be an array" },
        { status: 400 },
      );
    }
    allowedOrgTypes = Array.from(
      new Set(
        input["allowedOrgTypes"].filter(
          (type): type is DiscoveryOrgType =>
            typeof type === "string" &&
            DISCOVERY_ORG_TYPES.includes(type as DiscoveryOrgType),
        ),
      ),
    );
  }

  let searchableFields = base.searchableFields;
  if ("searchableFields" in input) {
    if (
      !input["searchableFields"] ||
      typeof input["searchableFields"] !== "object" ||
      Array.isArray(input["searchableFields"])
    ) {
      return NextResponse.json(
        { error: "discovery.searchableFields must be an object" },
        { status: 400 },
      );
    }
    const rawFields = input["searchableFields"] as Record<string, unknown>;
    searchableFields = { ...base.searchableFields };
    for (const field of DISCOVERY_SEARCHABLE_FIELDS) {
      if (field in rawFields) {
        if (typeof rawFields[field] !== "boolean") {
          return NextResponse.json(
            { error: `discovery.searchableFields.${field} must be a boolean` },
            { status: 400 },
          );
        }
        searchableFields[field] = rawFields[field];
      }
    }
  }

  return {
    ...base,
    enabled,
    allowedOrgTypes,
    searchableFields,
  };
}

async function ensureHandleAvailable(
  handle: string,
  currentUid: string,
): Promise<NextResponse | null> {
  if (!HANDLE_REGEX.test(handle)) {
    return NextResponse.json(
      {
        error:
          "handle must be 3-30 characters, lowercase alphanumeric and hyphens only",
      },
      { status: 400 },
    );
  }
  if (RESERVED_HANDLES.has(handle)) {
    return NextResponse.json({ error: "Handle is reserved" }, { status: 400 });
  }
  const snap = await adminDb
    .collection("builders")
    .where("handle", "==", handle)
    .limit(1)
    .get();
  if (!snap.empty && snap.docs[0]!.id !== currentUid) {
    return NextResponse.json(
      { error: "Handle is already taken" },
      { status: 409 },
    );
  }
  return null;
}

interface ParsedArtifactPayload {
  type?: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  sourceUrl?: string;
  rawInput?: string;
  metadata?: {
    topics?: string[];
  };
}

async function createFirstWorkEntryFromArtifact(args: {
  builderId: string;
  projectId?: string;
  externalProjectRefId?: string;
  artifact?: ParsedArtifactPayload;
  title: string;
  description?: string;
  contributionStatus?: "owned" | "self_logged_external";
}): Promise<Awaited<ReturnType<typeof createManualWorkEntry>>> {
  const artifact = args.artifact;
  const rawInput = artifact?.rawInput?.trim();
  return createManualWorkEntry(args.builderId, {
    title: args.title.slice(0, 200),
    projectId: args.projectId,
    externalProjectRefId: args.externalProjectRefId,
    annotation: args.description,
    visibility: "private",
    rawEventSource: "artifact_parse",
    rawTitle: args.title,
    rawSummary: rawInput || args.description,
    rawUrl: artifact?.sourceUrl,
    providerData: {
      artifact: {
        type: artifact?.type,
        title: artifact?.title,
        description: artifact?.description,
        sourceUrl: artifact?.sourceUrl,
        metadata: artifact?.metadata,
      },
      rawInput,
    },
    extractionConfidence: artifact?.sourceUrl ? "high" : "medium",
    contributionStatus: args.contributionStatus ?? "owned",
  });
}

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      // Check for accepted application to pre-fill onboarding
      const url = new URL(request.url);
      if (url.searchParams.get("check_application") === "1") {
        const { adminDb } = await import("@/services/firebaseAdmin");
        const appSnap = await adminDb
          .collection("applications")
          .where("email", "==", decoded.email)
          .where("status", "==", "accepted")
          .limit(1)
          .get();
        if (!appSnap.empty) {
          const appData = appSnap.docs[0]!.data() as {
            name?: string;
            track?: string;
            whatToBuild?: string;
          };
          return NextResponse.json({
            builder: null,
            application: {
              name: appData.name ?? "",
              track: appData.track ?? "builder",
              whatToBuild: appData.whatToBuild ?? "",
            },
          });
        }
      }
      return NextResponse.json({ builder: null });
    }
    return NextResponse.json({
      builder: toClientSafeBuilder(builder),
    });
  } catch (err) {
    logger.error("Error fetching builder:", err);
    return NextResponse.json(
      { error: "Failed to fetch builder" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      handle?: string;
      projectTitle?: string;
      projectDescription?: string;
      artifact?: ParsedArtifactPayload;
      track?: string;
      mode?: string;
      podId?: string;
      cohort?: string;
      tags?: string[];
      seekingTypes?: string[];
      school?: string;
      major?: string;
      gradYear?: number;
      targetRoles?: string[];
      aiTools?: string[];
      availability?: string;
      ownershipIntent?: string;
      avatarUrl?: string;
      // Account-first onboarding: create the builder + reserve the handle now,
      // and defer real work items to the authenticated work step (which loops
      // /api/builder/projects). Without this the POST always mints a placeholder
      // "My Project" default that the multi-import step would have to clean up.
      skipDefaultProject?: boolean;
    };

    const requestedHandle = body.handle?.trim()
      ? sanitizeHandle(body.handle)
      : undefined;
    if (requestedHandle) {
      const handleError = await ensureHandleAvailable(
        requestedHandle,
        decoded.uid,
      );
      if (handleError) {
        return handleError;
      }
    }

    const MAX_LEN = 500;
    if (
      (body.projectTitle && body.projectTitle.length > MAX_LEN) ||
      (body.projectDescription && body.projectDescription.length > 2000)
    ) {
      return NextResponse.json({ error: "Field too long" }, { status: 400 });
    }

    const track: Track = body.track === "operator" ? "operator" : "builder";
    const mode: BuilderMode = "solo";

    const artifact = body.artifact;
    const ownershipIntent =
      body.ownershipIntent === "contributed" ? "contributed" : "owned";
    const artifactTitle = artifact?.title?.trim() ?? "";
    const artifactDescription = artifact?.description?.trim() ?? "";
    const artifactSourceUrl = artifact?.sourceUrl?.trim() ?? "";
    const projectTitle = body.projectTitle?.trim() || artifactTitle;
    const projectDescription =
      body.projectDescription?.trim() || artifactDescription || undefined;
    const artifactTopics = (artifact?.metadata?.topics ?? [])
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0)
      .slice(0, 5);

    const aiTools = (body.aiTools ?? [])
      .filter((t): t is AITool => AI_TOOL_VALUES.includes(t as AITool))
      .slice(0, 12);
    const availability: Availability | undefined =
      body.availability &&
      AVAILABILITY_VALUES.includes(body.availability as Availability)
        ? (body.availability as Availability)
        : undefined;
    const targetRoles = (body.targetRoles ?? [])
      .filter((r): r is string => typeof r === "string" && r.trim().length > 0)
      .map((r) => r.trim())
      .slice(0, 5);
    const avatarUrl =
      typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "";

    const existing = await getBuilder(decoded.uid);
    if (existing) {
      const existingHandle = existing.handle?.trim() || undefined;
      const effectiveHandle = requestedHandle ?? existingHandle;
      if (!effectiveHandle) {
        return NextResponse.json(
          { error: "handle is required to finish this account" },
          { status: 400 },
        );
      }

      const updates: Record<string, unknown> = {};
      if (requestedHandle && requestedHandle !== existingHandle) {
        updates["handle"] = requestedHandle;
      }
      if (avatarUrl && !existing.avatarUrl) {
        updates["avatarUrl"] = avatarUrl;
      }

      let defaultProject: Awaited<ReturnType<typeof createProject>> | null =
        null;
      let externalProjectRef: Awaited<
        ReturnType<typeof createExternalProjectRef>
      > | null = null;
      let firstWorkEntry: Awaited<
        ReturnType<typeof createManualWorkEntry>
      > | null = null;
      if (ownershipIntent === "contributed") {
        externalProjectRef = await createExternalProjectRef(decoded.uid, {
          title: projectTitle || "Contributed work",
          description: projectDescription,
          sourceUrl: artifactSourceUrl,
          githubRepoUrl:
            artifactSourceUrl && artifact?.type === "github"
              ? artifactSourceUrl
              : undefined,
        });
        firstWorkEntry = await createFirstWorkEntryFromArtifact({
          builderId: decoded.uid,
          externalProjectRefId: externalProjectRef.id,
          artifact,
          title: projectTitle || externalProjectRef.title,
          description: projectDescription,
          contributionStatus: "self_logged_external",
        });
      } else if (!existing.defaultProjectId) {
        defaultProject = await createProject(decoded.uid, {
          title: projectTitle || "My Project",
          description: projectDescription,
          privacy: "private",
          projectUrl:
            artifactSourceUrl && artifact?.type !== "github"
              ? artifactSourceUrl
              : undefined,
          githubRepoUrl:
            artifactSourceUrl && artifact?.type === "github"
              ? artifactSourceUrl
              : undefined,
          coverImageUrl: artifact?.imageUrl,
          primarySkills: artifactTopics.length ? artifactTopics : undefined,
        });
        updates["defaultProjectId"] = defaultProject.id;
        firstWorkEntry = await createFirstWorkEntryFromArtifact({
          builderId: decoded.uid,
          projectId: defaultProject.id,
          artifact,
          title: projectTitle || defaultProject.title,
          description: projectDescription,
        });
      }

      if (Object.keys(updates).length > 0) {
        await updateBuilder(decoded.uid, updates);
      }

      return NextResponse.json({
        builder: toClientSafeBuilder({
          ...existing,
          ...updates,
        } as typeof existing),
        ...(defaultProject ? { defaultProject } : {}),
        ...(externalProjectRef ? { externalProjectRef } : {}),
        ...(firstWorkEntry ? { firstWorkEntry } : {}),
      });
    }

    if (!body.name?.trim() && !requestedHandle && !artifactTitle) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    const fallbackName =
      requestedHandle ||
      artifactTitle ||
      decoded.email?.split("@")[0] ||
      "Builder";
    const builderName = body.name?.trim() || fallbackName;

    const builder = await createBuilder({
      uid: decoded.uid,
      name: builderName,
      ...(requestedHandle ? { handle: requestedHandle } : {}),
      email: decoded.email ?? "",
      track,
      mode,
      tags: (body.tags ?? [])
        .slice(0, 10)
        .map((t: string) => t.trim().toLowerCase()),
      seekingTypes: (body.seekingTypes ?? []).slice(0, 7),
      ...(body.school?.trim() ? { schoolName: body.school.trim() } : {}),
      ...(body.major?.trim() ? { major: body.major.trim() } : {}),
      ...(typeof body.gradYear === "number" &&
      body.gradYear >= 2020 &&
      body.gradYear <= 2040
        ? { gradYear: body.gradYear }
        : {}),
      ...(targetRoles.length ? { targetRoles } : {}),
      ...(aiTools.length ? { aiTools } : {}),
      ...(availability ? { availability } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    });

    // Day-One funnel: account created. First node of the funnel — fired here so
    // it covers every new-account path (account-first skipDefaultProject, owned,
    // and contributed) before the branch-specific early returns below.
    await recordDiscoveryEvent("account_created", {
      builderId: decoded.uid,
      handle: builder.handle ?? null,
      track,
      ...(builder.schoolName ? { school: builder.schoolName } : {}),
    });

    // Account-first: stop after the builder + handle exist. The work step
    // creates each selected project itself (one default via this same POST with
    // an artifact, the rest via /api/builder/projects).
    if (body.skipDefaultProject && ownershipIntent !== "contributed") {
      return NextResponse.json(
        { builder: toClientSafeBuilder(builder) },
        { status: 201 },
      );
    }

    if (ownershipIntent === "contributed") {
      const externalProjectRef = await createExternalProjectRef(decoded.uid, {
        title: projectTitle || "Contributed work",
        description: projectDescription,
        sourceUrl: artifactSourceUrl,
        githubRepoUrl:
          artifactSourceUrl && artifact?.type === "github"
            ? artifactSourceUrl
            : undefined,
      });
      const firstWorkEntry = await createFirstWorkEntryFromArtifact({
        builderId: decoded.uid,
        externalProjectRefId: externalProjectRef.id,
        artifact,
        title: projectTitle || externalProjectRef.title,
        description: projectDescription,
        contributionStatus: "self_logged_external",
      });

      return NextResponse.json(
        {
          builder: toClientSafeBuilder(builder),
          externalProjectRef,
          firstWorkEntry,
        },
        { status: 201 },
      );
    }

    const defaultProject = await createProject(decoded.uid, {
      title: projectTitle || "My Project",
      description: projectDescription,
      privacy: "private",
      projectUrl:
        artifactSourceUrl && artifact?.type !== "github"
          ? artifactSourceUrl
          : undefined,
      githubRepoUrl:
        artifactSourceUrl && artifact?.type === "github"
          ? artifactSourceUrl
          : undefined,
      coverImageUrl: artifact?.imageUrl,
      primarySkills: artifactTopics.length ? artifactTopics : undefined,
    });
    const firstWorkEntry = await createFirstWorkEntryFromArtifact({
      builderId: decoded.uid,
      projectId: defaultProject.id,
      artifact,
      title: projectTitle || defaultProject.title,
      description: projectDescription,
    });
    await updateBuilder(decoded.uid, { defaultProjectId: defaultProject.id });

    return NextResponse.json(
      { builder: toClientSafeBuilder(builder), defaultProject, firstWorkEntry },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error creating builder:", err);
    return NextResponse.json(
      { error: "Failed to create builder profile" },
      { status: 500 },
    );
  }
}

// ── Allowed fields for PUT updates ────────────────────────────────

const ALLOWED_STRING_FIELDS = [
  "name",
  "oneLiner",
  "bio",
  "projectUrl",
  "githubUsername",
  "githubRepoUrl",
  "avatarUrl",
  "metricLabel",
  "metricValue",
  "school",
  "major",
] as const;

export async function PUT(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const existing = await getBuilder(decoded.uid);
    if (!existing) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    // ── String fields ───────────────────────────────────────────────
    for (const field of ALLOWED_STRING_FIELDS) {
      if (field in body) {
        const val = body[field];
        if (val !== undefined && val !== null) {
          if (typeof val !== "string") {
            return NextResponse.json(
              { error: `${field} must be a string` },
              { status: 400 },
            );
          }
          const trimmed = val.trim();
          if (trimmed.length > 500) {
            return NextResponse.json(
              { error: `${field} must be under 500 characters` },
              { status: 400 },
            );
          }
          updates[field] = trimmed;
        }
      }
    }

    // ── Handle (with uniqueness check) ──────────────────────────────
    if ("handle" in body && body["handle"] !== undefined) {
      if (typeof body["handle"] !== "string") {
        return NextResponse.json(
          { error: "handle must be a string" },
          { status: 400 },
        );
      }
      const handle = sanitizeHandle(body["handle"]);
      if (!HANDLE_REGEX.test(handle)) {
        return NextResponse.json(
          {
            error:
              "handle must be 3-30 characters, lowercase alphanumeric and hyphens only",
          },
          { status: 400 },
        );
      }
      if (handle !== existing.handle) {
        const snap = await adminDb
          .collection("builders")
          .where("handle", "==", handle)
          .limit(1)
          .get();
        if (!snap.empty && snap.docs[0]!.id !== decoded.uid) {
          return NextResponse.json(
            { error: "Handle is already taken" },
            { status: 409 },
          );
        }
        updates["handle"] = handle;
      }
    }

    // ── Tags (string array, max 10) ─────────────────────────────────
    if ("tags" in body) {
      if (!Array.isArray(body["tags"])) {
        return NextResponse.json(
          { error: "tags must be an array" },
          { status: 400 },
        );
      }
      updates["tags"] = (body["tags"] as unknown[])
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0)
        .slice(0, MAX_TAGS);
    }

    // ── Seeking types (string array, max 7) ─────────────────────────
    if ("seekingTypes" in body) {
      if (!Array.isArray(body["seekingTypes"])) {
        return NextResponse.json(
          { error: "seekingTypes must be an array" },
          { status: 400 },
        );
      }
      updates["seekingTypes"] = (body["seekingTypes"] as unknown[])
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
        .slice(0, MAX_SEEKING);
    }

    // ── Social links (object) ───────────────────────────────────────
    if ("socialLinks" in body && body["socialLinks"] !== undefined) {
      if (
        typeof body["socialLinks"] !== "object" ||
        Array.isArray(body["socialLinks"])
      ) {
        return NextResponse.json(
          { error: "socialLinks must be an object" },
          { status: 400 },
        );
      }
      const raw = body["socialLinks"] as Record<string, unknown>;
      const allowed = ["twitter", "linkedin", "github", "website"] as const;
      const links: Record<string, string> = {};
      for (const key of allowed) {
        if (key in raw) {
          const v = raw[key];
          if (typeof v === "string") {
            links[key] = v.trim().slice(0, 500);
          }
        }
      }
      updates["socialLinks"] = links;
    }

    // ── Privacy ────────────────────────────────────────────────────────
    if ("privacy" in body || "profilePublic" in body) {
      const validPrivacy = ["private", "link", "public"] as const;
      const requestedPrivacy = body["privacy"];

      if (
        typeof requestedPrivacy === "string" &&
        validPrivacy.includes(requestedPrivacy as (typeof validPrivacy)[number])
      ) {
        updates["privacy"] = requestedPrivacy;

        // Auto-generate share token for link-sharing if not already set
        if (requestedPrivacy === "link" && !existing.shareToken) {
          const { generateShareToken } = await import("@/lib/privacy");
          updates["shareToken"] = generateShareToken();
        }
      } else if ("profilePublic" in body) {
        // Legacy boolean support - convert to privacy field
        const isPublic = body["profilePublic"] === true;
        updates["privacy"] = isPublic ? "public" : "private";
      }
    }

    // ── Section order ────────────────────────────────────────────────
    if ("sectionOrder" in body) {
      if (!Array.isArray(body["sectionOrder"])) {
        return NextResponse.json(
          { error: "sectionOrder must be an array" },
          { status: 400 },
        );
      }
      const validSections = [
        "languages",
        "top-repos",
        "projects",
        "vouches",
        "journey",
        "github-activity",
        "metrics",
        "opportunities",
      ];
      const order = (body["sectionOrder"] as unknown[]).filter(
        (s): s is string => {
          if (typeof s !== "string") {
            return false;
          }
          // Allow both "section" and "-section" (hidden marker)
          const id = s.startsWith("-") ? s.slice(1) : s;
          return validSections.includes(id);
        },
      );
      updates["sectionOrder"] = order;
    }

    // ── Curated public-record theme ──────────────────────────────────
    if ("theme" in body) {
      const validThemes = ["midnight", "graphite", "indigo"];
      if (
        typeof body["theme"] !== "string" ||
        !validThemes.includes(body["theme"])
      ) {
        return NextResponse.json(
          { error: "theme must be one of: midnight, graphite, indigo" },
          { status: 400 },
        );
      }
      updates["theme"] = body["theme"];
    }

    // ── Student identity fields ────────────────────────────────────
    if ("gradYear" in body) {
      const v = body["gradYear"];
      if (v === null || v === undefined) {
        // skip
      } else if (typeof v !== "number" || v < 2020 || v > 2040) {
        return NextResponse.json(
          { error: "gradYear must be a number between 2020 and 2040" },
          { status: 400 },
        );
      } else {
        updates["gradYear"] = v;
      }
    }

    if ("targetRoles" in body) {
      if (!Array.isArray(body["targetRoles"])) {
        return NextResponse.json(
          { error: "targetRoles must be an array" },
          { status: 400 },
        );
      }
      updates["targetRoles"] = (body["targetRoles"] as unknown[])
        .filter((r): r is string => typeof r === "string")
        .map((r) => r.trim())
        .filter((r) => r.length > 0 && r.length <= 80)
        .slice(0, 5);
    }

    if ("aiTools" in body) {
      if (!Array.isArray(body["aiTools"])) {
        return NextResponse.json(
          { error: "aiTools must be an array" },
          { status: 400 },
        );
      }
      updates["aiTools"] = (body["aiTools"] as unknown[])
        .filter(
          (t): t is AITool =>
            typeof t === "string" && AI_TOOL_VALUES.includes(t as AITool),
        )
        .slice(0, 12);
    }

    if ("availability" in body && body["availability"] !== undefined) {
      const v = body["availability"];
      if (
        typeof v !== "string" ||
        !AVAILABILITY_VALUES.includes(v as Availability)
      ) {
        return NextResponse.json(
          { error: "availability invalid" },
          { status: 400 },
        );
      }
      updates["availability"] = v;
    }

    // ── GitHub sync repos (string array of html_url) ────────────────
    if ("githubSyncRepos" in body) {
      if (!Array.isArray(body["githubSyncRepos"])) {
        return NextResponse.json(
          { error: "githubSyncRepos must be an array" },
          { status: 400 },
        );
      }
      updates["githubSyncRepos"] = (body["githubSyncRepos"] as unknown[])
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 500)
        .slice(0, 200);
    }

    if ("githubAutoLog" in body) {
      if (typeof body["githubAutoLog"] !== "boolean") {
        return NextResponse.json(
          { error: "githubAutoLog must be a boolean" },
          { status: 400 },
        );
      }
      updates["githubAutoLog"] = body["githubAutoLog"];
    }

    // ── Open-to flags (hiring, collaboration, mentoring, feedback) ──
    if ("openTo" in body) {
      if (!Array.isArray(body["openTo"])) {
        return NextResponse.json(
          { error: "openTo must be an array" },
          { status: 400 },
        );
      }
      updates["openTo"] = Array.from(
        new Set(
          (body["openTo"] as unknown[]).filter(
            (value): value is (typeof OPEN_TO_VALUES)[number] =>
              typeof value === "string" &&
              OPEN_TO_VALUES.includes(value as (typeof OPEN_TO_VALUES)[number]),
          ),
        ),
      );
    }

    // ── Privacy toggles (directory / log visibility) ────────────────
    if ("showInDirectory" in body) {
      if (typeof body["showInDirectory"] !== "boolean") {
        return NextResponse.json(
          { error: "showInDirectory must be a boolean" },
          { status: 400 },
        );
      }
      updates["showInDirectory"] = body["showInDirectory"];
    }

    if ("logVisible" in body) {
      if (typeof body["logVisible"] !== "boolean") {
        return NextResponse.json(
          { error: "logVisible must be a boolean" },
          { status: 400 },
        );
      }
      updates["logVisible"] = body["logVisible"];
    }

    // ── AI discovery preferences ───────────────────────────────────
    if ("discovery" in body) {
      const discovery = sanitizeDiscoverySettings(
        body["discovery"],
        existing.discovery,
      );
      if (discovery instanceof NextResponse) {
        return discovery;
      }
      updates["discovery"] = discovery;
    }

    // ── Metric timestamp ────────────────────────────────────────────
    if (
      updates["metricLabel"] !== undefined ||
      updates["metricValue"] !== undefined
    ) {
      updates["metricUpdatedAt"] = new Date();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ builder: toClientSafeBuilder(existing) });
    }

    await updateBuilder(decoded.uid, updates);
    const updated = await getBuilder(decoded.uid);
    return NextResponse.json({
      builder: updated ? toClientSafeBuilder(updated) : null,
    });
  } catch (err) {
    logger.error("Error updating builder:", err);
    return NextResponse.json(
      { error: "Failed to update builder profile" },
      { status: 500 },
    );
  }
}
