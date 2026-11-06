import {
  DEFAULT_PROFILE_THEME,
  PROFILE_THEMES,
  type ProfileTheme,
} from "@/constants/profileThemes";
import type {
  AITool,
  Availability,
  Builder,
  BuilderDiscoverySettings,
  DiscoveryOrgType,
} from "@/domain/builderContract";
import {
  BuilderUrlValidationError,
  normalizeBuilderWebUrl,
} from "@/domain/builderUrlSafety";

/**
 * The optional profile fields `PUT /api/builder` accepts beyond the
 * introduction itself. The editor keeps a string-shaped draft so a half-typed
 * year or link never throws; `detailsPatch` turns it into exactly the changed
 * fields, validated the same way the server validates them.
 */

export const BIO_MAX = 500;
export const TARGET_ROLES_MAX = 5;
export const TARGET_ROLE_MAX_LENGTH = 80;
export const GRAD_YEAR_MIN = 2020;
export const GRAD_YEAR_MAX = 2040;

export const SOCIAL_LINK_FIELDS = [
  { key: "website", label: "Website", placeholder: "https://yoursite.com" },
  { key: "github", label: "GitHub", placeholder: "https://github.com/you" },
  {
    key: "linkedin",
    label: "LinkedIn",
    placeholder: "https://linkedin.com/in/you",
  },
  { key: "twitter", label: "X", placeholder: "https://x.com/you" },
] as const;
export type SocialLinkKey = (typeof SOCIAL_LINK_FIELDS)[number]["key"];

export const OPEN_TO_OPTIONS = [
  { value: "collab", label: "Collaborating" },
  { value: "hiring", label: "Job offers" },
  { value: "mentoring", label: "Mentoring" },
  { value: "feedback", label: "Giving feedback" },
] as const;
type OpenTo = (typeof OPEN_TO_OPTIONS)[number]["value"];

export const AVAILABILITY_OPTIONS = [
  { value: "internship", label: "An internship" },
  { value: "full-time", label: "Full-time work" },
  { value: "freelance", label: "Freelance work" },
  { value: "not-looking", label: "Not looking" },
] as const satisfies readonly { value: Availability; label: string }[];

export const AI_TOOL_OPTIONS = [
  { value: "claude", label: "Claude" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "gemini", label: "Gemini" },
  { value: "copilot", label: "Copilot" },
  { value: "cursor", label: "Cursor" },
  { value: "v0", label: "v0" },
  { value: "replit", label: "Replit" },
  { value: "lovable", label: "Lovable" },
  { value: "n8n", label: "n8n" },
  { value: "zapier", label: "Zapier" },
  { value: "make", label: "Make" },
  { value: "other", label: "Other" },
] as const satisfies readonly { value: AITool; label: string }[];

export const THEME_OPTIONS = [
  { value: "midnight", label: "Midnight" },
  { value: "graphite", label: "Graphite" },
  { value: "lake", label: "Lake" },
] as const satisfies readonly { value: ProfileTheme; label: string }[];

export const DISCOVERY_ORG_OPTIONS = [
  { value: "recruiter", label: "Recruiters" },
  { value: "accelerator", label: "Accelerators" },
  { value: "investor", label: "Investors" },
  { value: "grant", label: "Grant programs" },
  { value: "mentor", label: "Mentors" },
] as const satisfies readonly { value: DiscoveryOrgType; label: string }[];

export const DISCOVERY_FIELD_OPTIONS = [
  { value: "skills", label: "Skills" },
  { value: "school", label: "School" },
  { value: "location", label: "Location" },
  { value: "graduationYear", label: "Graduation year" },
  { value: "metrics", label: "Your metric" },
] as const;
type DiscoveryField = (typeof DISCOVERY_FIELD_OPTIONS)[number]["value"];

/** Server defaults, mirrored so an untouched form reads as "not changed". */
const DEFAULT_DISCOVERY: BuilderDiscoverySettings = {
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

export interface DiscoveryDraft {
  enabled: boolean;
  allowedOrgTypes: DiscoveryOrgType[];
  searchableFields: Record<DiscoveryField, boolean>;
}

export interface ProfileDetailsDraft {
  bio: string;
  links: Record<SocialLinkKey, string>;
  school: string;
  gradYear: string;
  openTo: OpenTo[];
  availability: Availability | "";
  targetRoles: string;
  aiTools: AITool[];
  metricLabel: string;
  metricValue: string;
  theme: ProfileTheme;
  showInDirectory: boolean;
  discovery: DiscoveryDraft;
}

/** The changed fields, ready for one non-identity `PUT /api/builder`. */
export interface ProfileDetailsPatch {
  bio?: string;
  socialLinks?: Record<SocialLinkKey, string>;
  school?: string;
  gradYear?: number;
  openTo?: OpenTo[];
  availability?: Availability;
  targetRoles?: string[];
  aiTools?: AITool[];
  metricLabel?: string;
  metricValue?: string;
  theme?: ProfileTheme;
  showInDirectory?: boolean;
  discovery?: DiscoveryDraft;
}

export type DetailsResult =
  | { ok: true; patch: ProfileDetailsPatch }
  | { ok: false; error: string };

function isTheme(value: string | undefined): value is ProfileTheme {
  return PROFILE_THEMES.some((theme) => theme === value);
}

function discoveryDraft(
  stored: BuilderDiscoverySettings | undefined,
): DiscoveryDraft {
  return {
    enabled: stored?.enabled ?? DEFAULT_DISCOVERY.enabled,
    allowedOrgTypes: [
      ...(stored?.allowedOrgTypes ?? DEFAULT_DISCOVERY.allowedOrgTypes),
    ],
    searchableFields: {
      ...DEFAULT_DISCOVERY.searchableFields,
      ...stored?.searchableFields,
    },
  };
}

export function draftFromBuilder(builder: Builder): ProfileDetailsDraft {
  const links = builder.socialLinks ?? {};
  return {
    bio: builder.bio ?? "",
    links: {
      website: links.website ?? "",
      github: links.github ?? "",
      linkedin: links.linkedin ?? "",
      twitter: links.twitter ?? "",
    },
    school: builder.schoolName ?? "",
    gradYear: builder.gradYear ? String(builder.gradYear) : "",
    openTo: [...(builder.openTo ?? [])],
    availability: builder.availability ?? "",
    targetRoles: (builder.targetRoles ?? []).join(", "),
    aiTools: [...(builder.aiTools ?? [])],
    metricLabel: builder.metricLabel ?? "",
    metricValue: builder.metricValue ?? "",
    theme: isTheme(builder.theme) ? builder.theme : DEFAULT_PROFILE_THEME,
    showInDirectory: builder.showInDirectory !== false,
    discovery: discoveryDraft(builder.discovery),
  };
}

function splitList(value: string): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function sameList(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length &&
    [...left].sort().join("\u0000") === [...right].sort().join("\u0000")
  );
}

/**
 * Accept what people paste ("github.com/me") by assuming https, then apply the
 * server's own URL rule so the editor and API never disagree.
 */
export function normalizeLinkInput(key: SocialLinkKey, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, "")}`;
  return normalizeBuilderWebUrl(`socialLinks.${key}`, withScheme);
}

const LINK_LABEL: Record<SocialLinkKey, string> = {
  website: "Website",
  github: "GitHub",
  linkedin: "LinkedIn",
  twitter: "X",
};

export function detailsPatch(
  draft: ProfileDetailsDraft,
  builder: Builder,
): DetailsResult {
  const saved = draftFromBuilder(builder);
  const patch: ProfileDetailsPatch = {};

  const bio = draft.bio.trim();
  if (bio.length > BIO_MAX) {
    return {
      ok: false,
      error: `About must be ${BIO_MAX} characters or fewer.`,
    };
  }
  if (bio !== saved.bio) {
    patch.bio = bio;
  }

  const links: Record<SocialLinkKey, string> = { ...saved.links };
  let linksChanged = false;
  for (const { key } of SOCIAL_LINK_FIELDS) {
    if (draft.links[key].trim() === saved.links[key]) {
      continue;
    }
    try {
      links[key] = normalizeLinkInput(key, draft.links[key]);
    } catch (error) {
      if (error instanceof BuilderUrlValidationError) {
        return {
          ok: false,
          error: `${LINK_LABEL[key]} needs to be a web address, like https://example.com.`,
        };
      }
      throw error;
    }
    linksChanged ||= links[key] !== saved.links[key];
  }
  if (linksChanged) {
    patch.socialLinks = links;
  }

  const school = draft.school.trim();
  if (school.length > 500) {
    return { ok: false, error: "School must be under 500 characters." };
  }
  if (school !== saved.school) {
    patch.school = school;
  }

  const gradYear = draft.gradYear.trim();
  if (gradYear !== saved.gradYear) {
    const year = Number(gradYear);
    if (
      !gradYear ||
      !Number.isInteger(year) ||
      year < GRAD_YEAR_MIN ||
      year > GRAD_YEAR_MAX
    ) {
      return {
        ok: false,
        error: gradYear
          ? `Graduation year must be between ${GRAD_YEAR_MIN} and ${GRAD_YEAR_MAX}.`
          : "A saved graduation year can be changed but not removed yet.",
      };
    }
    patch.gradYear = year;
  }

  if (!sameList(draft.openTo, saved.openTo)) {
    patch.openTo = [...draft.openTo];
  }
  if (draft.availability !== saved.availability) {
    if (!draft.availability) {
      return {
        ok: false,
        error: "Choose what you’re looking for, or “Not looking”.",
      };
    }
    patch.availability = draft.availability;
  }

  const roles = splitList(draft.targetRoles);
  if (roles.length > TARGET_ROLES_MAX) {
    return {
      ok: false,
      error: `List up to ${TARGET_ROLES_MAX} roles you’re aiming for.`,
    };
  }
  if (roles.some((role) => role.length > TARGET_ROLE_MAX_LENGTH)) {
    return {
      ok: false,
      error: `Keep each role under ${TARGET_ROLE_MAX_LENGTH} characters.`,
    };
  }
  if (!sameList(roles, splitList(saved.targetRoles))) {
    patch.targetRoles = roles;
  }

  if (!sameList(draft.aiTools, saved.aiTools)) {
    patch.aiTools = [...draft.aiTools];
  }

  const metricLabel = draft.metricLabel.trim();
  const metricValue = draft.metricValue.trim();
  if (metricLabel.length > 500 || metricValue.length > 500) {
    return { ok: false, error: "Keep your metric under 500 characters." };
  }
  if (Boolean(metricLabel) !== Boolean(metricValue)) {
    return {
      ok: false,
      error: "A metric needs both a number and what it measures.",
    };
  }
  if (metricLabel !== saved.metricLabel) {
    patch.metricLabel = metricLabel;
  }
  if (metricValue !== saved.metricValue) {
    patch.metricValue = metricValue;
  }

  if (draft.theme !== saved.theme) {
    patch.theme = draft.theme;
  }
  if (draft.showInDirectory !== saved.showInDirectory) {
    patch.showInDirectory = draft.showInDirectory;
  }

  const discovery = draft.discovery;
  if (
    discovery.enabled !== saved.discovery.enabled ||
    !sameList(discovery.allowedOrgTypes, saved.discovery.allowedOrgTypes) ||
    DISCOVERY_FIELD_OPTIONS.some(
      ({ value }) =>
        discovery.searchableFields[value] !==
        saved.discovery.searchableFields[value],
    )
  ) {
    if (discovery.enabled && discovery.allowedOrgTypes.length === 0) {
      return {
        ok: false,
        error:
          "Choose at least one kind of organization, or turn discovery off.",
      };
    }
    patch.discovery = {
      enabled: discovery.enabled,
      allowedOrgTypes: [...discovery.allowedOrgTypes],
      searchableFields: { ...discovery.searchableFields },
    };
  }

  return { ok: true, patch };
}

export function hasDetailsChanges(
  draft: ProfileDetailsDraft,
  builder: Builder,
): boolean {
  const result = detailsPatch(draft, builder);
  return !result.ok || Object.keys(result.patch).length > 0;
}
