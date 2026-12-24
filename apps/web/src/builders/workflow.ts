import { z } from "zod";

import {
  BuilderIdentityError,
  changeBuilderHandle,
  clearBuilderPublication,
} from "@/builders/identity";
import {
  type BuilderPatch,
  getBuilder,
  createBuilder,
  patchBuilder,
  toClientSafeBuilder,
} from "@/builders/service";
import { availabilitySchema, aiToolSchema } from "@/domain/builderContract";
import type {
  AITool,
  Availability,
  BuilderDiscoverySettings,
  BuilderMode,
  Track,
} from "@/domain/builderContract";
import {
  BuilderUrlValidationError,
  normalizeBuilderUrlPatch,
  normalizeBuilderWebUrl,
} from "@/domain/builderUrlSafety";
import { suggestHandle } from "@/lib/handle";
import { logger } from "@/utils/logger";

export interface BuilderWorkflowIdentity {
  readonly uid: string;
  readonly email?: string | null;
  readonly emailVerified?: boolean;
}
interface BuilderWorkflowResult<T> {
  readonly body: T;
  readonly status: number;
}
function workflowResult<T>(
  body: T,
  options: { status?: number } = {},
): BuilderWorkflowResult<T> {
  return { body, status: options.status ?? 200 };
}

const AVAILABILITY_VALUES = availabilitySchema.options;

const AI_TOOL_VALUES = aiToolSchema.options;

const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 40;
const MAX_NAME_LENGTH = 100;
const MAX_SEEKING = 7;
const SEEKING_TYPE_VALUES = [
  "internship",
  "job",
  "grant",
  "mentorship",
  "collaboration",
  "event",
  "resource",
] as const;
type SeekingType = (typeof SEEKING_TYPE_VALUES)[number];

type ListParse =
  | { readonly ok: true; readonly values: string[] }
  | { readonly ok: false; readonly error: string };

/** Lowercased, trimmed, de-empty tags; any tag over the length cap fails. */
function parseTags(raw: readonly unknown[]): ListParse {
  const tags = raw
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);
  if (tags.some((t) => t.length > MAX_TAG_LENGTH)) {
    return {
      ok: false,
      error: `Each tag must be ${MAX_TAG_LENGTH} characters or fewer`,
    };
  }
  return { ok: true, values: tags.slice(0, MAX_TAGS) };
}

/** Seeking types must come from the fixed vocabulary. */
function parseSeekingTypes(raw: readonly unknown[]): ListParse {
  const values = raw
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (values.some((t) => !SEEKING_TYPE_VALUES.includes(t as SeekingType))) {
    return {
      ok: false,
      error: `seekingTypes must be one of: ${SEEKING_TYPE_VALUES.join(", ")}`,
    };
  }
  return {
    ok: true,
    values: Array.from(new Set(values)).slice(0, MAX_SEEKING),
  };
}
const OPEN_TO_VALUES = ["hiring", "collab", "mentoring", "feedback"] as const;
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

const discoveryOffSchema = z.object({ enabled: z.literal(false) });

/**
 * Organization search is gone (12/8: nothing about a builder is public), so
 * the only discovery write left is turning an older opt-in off. Anything else
 * is refused; the stored org types and fields are kept as they were.
 */
function turnOffDiscovery(
  raw: unknown,
  existing?: BuilderDiscoverySettings,
): BuilderDiscoverySettings | BuilderWorkflowResult<{ error: string }> {
  if (!discoveryOffSchema.safeParse(raw).success) {
    return workflowResult(
      {
        error:
          "Organization search is gone. The only accepted value is discovery.enabled false.",
      },
      { status: 400 },
    );
  }
  return { ...defaultDiscoverySettings(), ...existing, enabled: false };
}

export const builderCreateBodySchema = z.object({
  name: z.string().optional(),
  handle: z.string().optional(),
  projectTitle: z.string().optional(),
  projectDescription: z.string().optional(),
  artifact: z
    .object({
      type: z.string().optional(),
      title: z.string().optional(),
      description: z.string().optional(),
      imageUrl: z.string().optional(),
      sourceUrl: z.string().optional(),
      rawInput: z.string().optional(),
      metadata: z.object({ topics: z.array(z.string()).optional() }).optional(),
    })
    .optional(),
  track: z.string().optional(),
  mode: z.string().optional(),
  tags: z.array(z.string()).optional(),
  seekingTypes: z.array(z.string()).optional(),
  school: z.string().optional(),
  major: z.string().optional(),
  gradYear: z.number().optional(),
  targetRoles: z.array(z.string()).optional(),
  aiTools: z.array(z.string()).optional(),
  availability: z.string().optional(),
  ownershipIntent: z.string().optional(),
  avatarUrl: z.string().optional(),
  skipDefaultProject: z.boolean().optional(),
});

export async function onboardBuilder(
  decoded: BuilderWorkflowIdentity,
  body: z.infer<typeof builderCreateBodySchema>,
) {
  try {
    // The retired contributed-work flow never established owner acceptance.
    // Fail closed for an old client that still sends it.
    if (body.ownershipIntent === "contributed") {
      return workflowResult(
        { error: "Contributed-work onboarding is no longer available" },
        { status: 410 },
      );
    }
    if (body.ownershipIntent && body.ownershipIntent !== "owned") {
      return workflowResult(
        { error: "ownershipIntent must be owned" },
        { status: 400 },
      );
    }

    const requestedHandle = body.handle?.trim()
      ? sanitizeHandle(body.handle)
      : undefined;

    const MAX_LEN = 500;
    if (
      (body.projectTitle && body.projectTitle.length > MAX_LEN) ||
      (body.projectDescription && body.projectDescription.length > 2000)
    ) {
      return workflowResult({ error: "Field too long" }, { status: 400 });
    }

    if (body.name && body.name.trim().length > MAX_NAME_LENGTH) {
      return workflowResult(
        { error: `name must be ${MAX_NAME_LENGTH} characters or fewer` },
        { status: 400 },
      );
    }
    const createTags = parseTags(body.tags ?? []);
    if (!createTags.ok) {
      return workflowResult({ error: createTags.error }, { status: 400 });
    }
    const createSeekingTypes = parseSeekingTypes(body.seekingTypes ?? []);
    if (!createSeekingTypes.ok) {
      return workflowResult(
        { error: createSeekingTypes.error },
        { status: 400 },
      );
    }

    const track: Track = body.track === "operator" ? "operator" : "builder";
    const mode: BuilderMode = "solo";

    const artifactTitle = body.artifact?.title?.trim() ?? "";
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
      body.avatarUrl === undefined
        ? ""
        : normalizeBuilderWebUrl("avatarUrl", body.avatarUrl);

    const existing = await getBuilder(decoded.uid);
    if (existing) {
      const existingHandle = existing.handle?.trim() || undefined;
      const effectiveHandle = requestedHandle ?? existingHandle;
      if (!effectiveHandle) {
        return workflowResult(
          { error: "handle is required to finish this account" },
          { status: 400 },
        );
      }

      const updates: BuilderPatch = {};
      if (requestedHandle && requestedHandle !== existingHandle) {
        await changeBuilderHandle(decoded.uid, requestedHandle);
      }
      if (avatarUrl && !existing.avatarUrl) {
        updates["avatarUrl"] = avatarUrl;
      }

      if (Object.keys(updates).length > 0) {
        await patchBuilder(decoded.uid, updates);
      }

      return workflowResult({
        builder: toClientSafeBuilder({
          ...existing,
          ...updates,
          handle: effectiveHandle,
        } as typeof existing),
      });
    }

    if (!body.name?.trim() && !requestedHandle && !artifactTitle) {
      return workflowResult({ error: "name is required" }, { status: 400 });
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
      // An unverified address may belong to someone else; never store it.
      email: decoded.emailVerified && decoded.email ? decoded.email : "",
      track,
      mode,
      tags: createTags.values,
      seekingTypes: createSeekingTypes.values,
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

    // Account-first: projects live in the record, made where the builder
    // pastes a repo or site, never here.
    return workflowResult(
      { builder: toClientSafeBuilder(builder) },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof BuilderUrlValidationError) {
      return workflowResult({ error: err.message }, { status: 400 });
    }
    if (err instanceof BuilderIdentityError) {
      const status =
        err.code === "HANDLE_TAKEN"
          ? 409
          : err.code === "BUILDER_EXISTS"
            ? 409
            : 400;
      return workflowResult({ error: err.message }, { status });
    }
    logger.error("Error creating builder:", err);
    return workflowResult(
      { error: "Failed to create builder profile" },
      { status: 500 },
    );
  }
}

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
  "major",
] as const;

export const builderUpdateBodySchema = z.record(z.string(), z.unknown());

export async function updateBuilderProfile(
  decoded: BuilderWorkflowIdentity,
  body: z.infer<typeof builderUpdateBodySchema>,
) {
  try {
    const existing = await getBuilder(decoded.uid);
    if (!existing) {
      return workflowResult(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const updates: BuilderPatch = {};
    let requestedHandle: string | undefined;
    let clearPublication = false;

    for (const field of ALLOWED_STRING_FIELDS) {
      if (field in body) {
        const val = body[field];
        if (val !== undefined && val !== null) {
          if (typeof val !== "string") {
            return workflowResult(
              { error: `${field} must be a string` },
              { status: 400 },
            );
          }
          const trimmed = val.trim();
          if (field === "name" && trimmed.length > MAX_NAME_LENGTH) {
            return workflowResult(
              { error: `name must be ${MAX_NAME_LENGTH} characters or fewer` },
              { status: 400 },
            );
          }
          if (trimmed.length > 500) {
            return workflowResult(
              { error: `${field} must be under 500 characters` },
              { status: 400 },
            );
          }
          updates[field] =
            field === "projectUrl" ||
            field === "githubRepoUrl" ||
            field === "avatarUrl"
              ? normalizeBuilderWebUrl(field, trimmed)
              : trimmed;
        }
      }
    }

    // The compatibility API accepts `school`, but free-text affiliation is
    // canonically stored as `schoolName`; `school` is the BuffaloSchool enum.
    if ("school" in body && body["school"] !== undefined) {
      if (typeof body["school"] !== "string") {
        return workflowResult(
          { error: "school must be a string" },
          { status: 400 },
        );
      }
      const schoolName = body["school"].trim();
      if (schoolName.length > 500) {
        return workflowResult(
          { error: "school must be under 500 characters" },
          { status: 400 },
        );
      }
      updates["schoolName"] = schoolName;
    }

    if ("handle" in body && body["handle"] !== undefined) {
      if (typeof body["handle"] !== "string") {
        return workflowResult(
          { error: "handle must be a string" },
          { status: 400 },
        );
      }
      // Resubmitting the current handle (for example from /join) is not an
      // identity transition and must not block other profile fields.
      if (
        !existing.handle ||
        suggestHandle(body["handle"]) !== existing.handle
      ) {
        requestedHandle = body["handle"];
      }
    }

    if ("tags" in body) {
      if (!Array.isArray(body["tags"])) {
        return workflowResult(
          { error: "tags must be an array" },
          { status: 400 },
        );
      }
      const tags = parseTags(body["tags"] as unknown[]);
      if (!tags.ok) {
        return workflowResult({ error: tags.error }, { status: 400 });
      }
      updates["tags"] = tags.values;
    }

    if ("seekingTypes" in body) {
      if (!Array.isArray(body["seekingTypes"])) {
        return workflowResult(
          { error: "seekingTypes must be an array" },
          { status: 400 },
        );
      }
      const seekingTypes = parseSeekingTypes(body["seekingTypes"] as unknown[]);
      if (!seekingTypes.ok) {
        return workflowResult({ error: seekingTypes.error }, { status: 400 });
      }
      updates["seekingTypes"] = seekingTypes.values;
    }

    if ("socialLinks" in body && body["socialLinks"] !== undefined) {
      if (
        !body["socialLinks"] ||
        typeof body["socialLinks"] !== "object" ||
        Array.isArray(body["socialLinks"])
      ) {
        return workflowResult(
          { error: "socialLinks must be an object" },
          { status: 400 },
        );
      }
      const raw = body["socialLinks"] as Record<string, unknown>;
      const allowed = ["twitter", "linkedin", "github", "website"] as const;
      const unsupportedKeys = Object.keys(raw).filter(
        (key) => !allowed.includes(key as (typeof allowed)[number]),
      );
      if (unsupportedKeys.length > 0) {
        return workflowResult(
          {
            error: `Unsupported socialLinks fields: ${unsupportedKeys.join(", ")}`,
          },
          { status: 400 },
        );
      }
      updates["socialLinks"] = normalizeBuilderUrlPatch({ socialLinks: raw })[
        "socialLinks"
      ] as BuilderPatch["socialLinks"];
    }

    // Nothing about a builder is public (12/8): an older "link" or "public"
    // choice can only be cleared, never set.
    if ("privacy" in body || "profilePublic" in body) {
      const clears =
        ("privacy" in body ? body["privacy"] === "private" : true) &&
        ("profilePublic" in body ? body["profilePublic"] === false : true);
      if (!clears) {
        return workflowResult(
          {
            error:
              "Builder pages are private. The only accepted value is privacy: private.",
          },
          { status: 400 },
        );
      }
      clearPublication = true;
    }

    if ("theme" in body) {
      const validThemes = ["midnight", "graphite", "lake", "indigo"] as const;
      if (
        typeof body["theme"] !== "string" ||
        !validThemes.includes(body["theme"] as (typeof validThemes)[number])
      ) {
        return workflowResult(
          { error: "theme must be one of: midnight, graphite, lake, indigo" },
          { status: 400 },
        );
      }
      // Accept the legacy transport value without keeping it in the visual system.
      updates["theme"] =
        body["theme"] === "indigo"
          ? "lake"
          : (body["theme"] as "midnight" | "graphite" | "lake");
    }

    if ("gradYear" in body) {
      const v = body["gradYear"];
      if (v === null || v === undefined) {
        // A null or missing gradYear leaves the stored value unchanged.
      } else if (typeof v !== "number" || v < 2020 || v > 2040) {
        return workflowResult(
          { error: "gradYear must be a number between 2020 and 2040" },
          { status: 400 },
        );
      } else {
        updates["gradYear"] = v;
      }
    }

    if ("targetRoles" in body) {
      if (!Array.isArray(body["targetRoles"])) {
        return workflowResult(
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
        return workflowResult(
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
        return workflowResult(
          { error: "availability invalid" },
          { status: 400 },
        );
      }
      updates["availability"] = v as Availability;
    }

    if ("githubSyncRepos" in body || "githubAutoLog" in body) {
      return workflowResult(
        { error: "Automatic GitHub sync settings are no longer available" },
        { status: 410 },
      );
    }

    if ("openTo" in body) {
      if (!Array.isArray(body["openTo"])) {
        return workflowResult(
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

    if ("showInDirectory" in body) {
      if (typeof body["showInDirectory"] !== "boolean") {
        return workflowResult(
          { error: "showInDirectory must be a boolean" },
          { status: 400 },
        );
      }
      updates["showInDirectory"] = body["showInDirectory"];
    }

    if ("logVisible" in body) {
      if (typeof body["logVisible"] !== "boolean") {
        return workflowResult(
          { error: "logVisible must be a boolean" },
          { status: 400 },
        );
      }
      updates["logVisible"] = body["logVisible"];
    }

    if ("discovery" in body) {
      const discovery = turnOffDiscovery(body["discovery"], existing.discovery);
      if ("body" in discovery) {
        return discovery;
      }
      updates["discovery"] = discovery;
    }

    const identityTransitionCount =
      Number(requestedHandle !== undefined) + Number(clearPublication);
    if (
      identityTransitionCount > 1 ||
      (identityTransitionCount === 1 && Object.keys(updates).length > 0)
    ) {
      return workflowResult(
        {
          error:
            "Handle and privacy transitions must be submitted separately from other profile changes",
        },
        { status: 400 },
      );
    }

    if (
      Object.keys(updates).length === 0 &&
      requestedHandle === undefined &&
      !clearPublication
    ) {
      return workflowResult({ builder: toClientSafeBuilder(existing) });
    }

    if (Object.keys(updates).length > 0) {
      await patchBuilder(decoded.uid, updates);
    } else if (requestedHandle !== undefined) {
      await changeBuilderHandle(decoded.uid, requestedHandle);
    } else if (clearPublication) {
      await clearBuilderPublication(decoded.uid);
    }
    const updated = await getBuilder(decoded.uid);
    return workflowResult({
      builder: updated ? toClientSafeBuilder(updated) : null,
    });
  } catch (err) {
    if (err instanceof BuilderUrlValidationError) {
      return workflowResult({ error: err.message }, { status: 400 });
    }
    if (err instanceof BuilderIdentityError) {
      const status =
        err.code === "BUILDER_NOT_FOUND"
          ? 404
          : err.code === "HANDLE_TAKEN"
            ? 409
            : err.code === "HANDLE_RATE_LIMITED"
              ? 429
              : 400;
      return workflowResult({ error: err.message }, { status });
    }
    logger.error("Error updating builder:", err);
    return workflowResult(
      { error: "Failed to update builder profile" },
      { status: 500 },
    );
  }
}

/**
 * The smallest Builder a signed-in account needs before it can act: a name and
 * a handle from the email, no project. Opening an emailed link makes one; an
 * account that skipped it (a steward, an abandoned join, an agent-made
 * account) gets one the first time it does something only a Builder can do,
 * such as asking about a job. A taken handle is retried with a short suffix.
 */
export async function ensureMinimalBuilder(
  decoded: BuilderWorkflowIdentity,
  ports: {
    readonly onboard?: typeof onboardBuilder;
    readonly suffix?: () => string;
  } = {},
): Promise<boolean> {
  const onboard = ports.onboard ?? onboardBuilder;
  const suffix = ports.suffix ?? (() => Math.random().toString(36).slice(2, 6));
  const local =
    decoded.email?.split("@")[0]?.replace(/[^a-zA-Z0-9]+/g, "-") ?? "";
  const base = suggestHandle(local.length >= 3 ? local : `person-${suffix()}`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const handle = attempt === 0 ? base : `${base.slice(0, 24)}-${suffix()}`;
    const result = await onboard(decoded, {
      name: local || "Someone in Buffalo",
      handle,
      skipDefaultProject: true,
    });
    if (result.status < 300) {
      return true;
    }
    if (result.status !== 409) {
      return false;
    }
    // 409 is either a taken handle (retry) or a Builder made meanwhile (done).
    if (await getBuilder(decoded.uid)) {
      return true;
    }
  }
  return false;
}

export interface EnsureBuilderPorts {
  readonly hasBuilder?: ((uid: string) => Promise<boolean>) | undefined;
  /** Makes the minimal Builder; false when it couldn't. */
  readonly make?:
    | ((subject: BuilderWorkflowIdentity) => Promise<boolean>)
    | undefined;
}

/**
 * Make sure a signed-in account has a Builder: the one it has, left as it is,
 * or the minimal one. Whether this account may have one is the caller's check.
 */
export async function ensureBuilder(
  subject: BuilderWorkflowIdentity,
  {
    hasBuilder = async (uid) => Boolean(await getBuilder(uid)),
    make = (who) => ensureMinimalBuilder(who),
  }: EnsureBuilderPorts = {},
): Promise<"had" | "made" | "failed"> {
  if (await hasBuilder(subject.uid)) {
    return "had";
  }
  return (await make(subject)) ? "made" : "failed";
}
