const BUILDER_PROFILE_URL_FIELDS = [
  "projectUrl",
  "githubRepoUrl",
  "avatarUrl",
] as const;

const BUILDER_SOCIAL_URL_FIELDS = [
  "twitter",
  "linkedin",
  "github",
  "website",
] as const;

export type BuilderProfileUrlField =
  | (typeof BUILDER_PROFILE_URL_FIELDS)[number]
  | `socialLinks.${(typeof BUILDER_SOCIAL_URL_FIELDS)[number]}`
  | "linkedinProfile.profileUrl"
  | `githubStats.topRepos[${number}].url`;

export class BuilderUrlValidationError extends TypeError {
  constructor(
    readonly field: BuilderProfileUrlField,
    message = `${field} must be an absolute http(s) URL or an empty string`,
  ) {
    super(message);
    this.name = "BuilderUrlValidationError";
  }
}

function hasWebScheme(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * Normalize a new Builder URL write. Empty strings deliberately clear an
 * optional URL; every non-empty value must be an absolute web URL.
 */
export function normalizeBuilderWebUrl(
  field: BuilderProfileUrlField,
  value: unknown,
): string {
  if (typeof value !== "string") {
    throw new BuilderUrlValidationError(field);
  }
  const normalized = value.trim();
  if (normalized.length > 500) {
    throw new BuilderUrlValidationError(
      field,
      `${field} must be under 500 characters`,
    );
  }
  if (normalized === "") {
    return "";
  }
  if (!hasWebScheme(normalized)) {
    throw new BuilderUrlValidationError(field);
  }
  return normalized;
}

/** Unsafe legacy URLs are omitted from reads without hiding the Builder. */
export function readLegacyBuilderWebUrl(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const normalized = value.trim();
  return normalized !== "" &&
    normalized.length <= 500 &&
    hasWebScheme(normalized)
    ? normalized
    : undefined;
}

/** Validate and project URL-bearing fields at the generic patch boundary. */
export function normalizeBuilderUrlPatch(
  source: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};

  for (const field of BUILDER_PROFILE_URL_FIELDS) {
    if (Object.hasOwn(source, field)) {
      normalized[field] = normalizeBuilderWebUrl(field, source[field]);
    }
  }

  if (Object.hasOwn(source, "socialLinks")) {
    const value = source["socialLinks"];
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("socialLinks must be an object");
    }
    const links = value as Record<string, unknown>;
    const unsupportedKeys = Object.keys(links).filter(
      (key) =>
        !BUILDER_SOCIAL_URL_FIELDS.includes(
          key as (typeof BUILDER_SOCIAL_URL_FIELDS)[number],
        ),
    );
    if (unsupportedKeys.length > 0) {
      throw new TypeError(
        `Unsupported Builder social link fields: ${unsupportedKeys.sort().join(", ")}`,
      );
    }

    // A read model carries absent or unsafe legacy links as `undefined`;
    // spreading it back into a patch must not fail the whole write.
    normalized["socialLinks"] = Object.fromEntries(
      BUILDER_SOCIAL_URL_FIELDS.flatMap((field) =>
        Object.hasOwn(links, field) && links[field] !== undefined
          ? [
              [
                field,
                normalizeBuilderWebUrl(`socialLinks.${field}`, links[field]),
              ],
            ]
          : [],
      ),
    );
  }

  if (Object.hasOwn(source, "githubStats")) {
    const value = source["githubStats"];
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("githubStats must be an object");
    }
    const stats = value as Record<string, unknown>;
    if (!Array.isArray(stats["topRepos"])) {
      throw new TypeError("githubStats.topRepos must be an array");
    }
    const topRepos = stats["topRepos"].map((repo, index) => {
      if (!repo || typeof repo !== "object" || Array.isArray(repo)) {
        throw new TypeError(`githubStats.topRepos[${index}] must be an object`);
      }
      const record = repo as Record<string, unknown>;
      return {
        ...record,
        url: normalizeBuilderWebUrl(
          `githubStats.topRepos[${index}].url`,
          record["url"],
        ),
      };
    });
    normalized["githubStats"] = { ...stats, topRepos };
  }

  return normalized;
}
