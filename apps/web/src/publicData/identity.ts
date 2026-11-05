import { z } from "zod";

export type PublicEntityKind = "organization" | "place" | "source";

export const OrganizationIdentitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
});

export const PlaceIdentitySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const SourceIdentitySchema = z.object({
  id: z.string().min(1),
  ownerName: z.string().min(1),
  canonicalUrl: z.string().min(1),
});

export type OrganizationIdentity = z.infer<typeof OrganizationIdentitySchema>;
export type PlaceIdentity = z.infer<typeof PlaceIdentitySchema>;
export type SourceIdentity = z.infer<typeof SourceIdentitySchema>;

/** Evidence boundary used to keep an unreviewed identity local to its source. */
export interface PublicIdentityEvidence {
  sourceId: string;
}

export interface OrganizationIdentityRegistryEntry {
  /** Durable operator-chosen key. It must not change when the display name does. */
  key: string;
  name: string;
  aliases?: readonly string[];
}

export interface PlaceIdentityRegistryEntry {
  /** Durable operator-chosen key. It must not change when the label does. */
  key: string;
  label: string;
  aliases?: readonly string[];
}

export interface SourceIdentityRegistryEntry {
  /** Durable operator-chosen key. It must not change when the source URL does. */
  key: string;
  ownerName: string;
  canonicalUrl: string;
  aliases?: readonly string[];
}

export interface PublicIdentityRegistryDefinition {
  organizations?: readonly OrganizationIdentityRegistryEntry[];
  places?: readonly PlaceIdentityRegistryEntry[];
  sources?: readonly SourceIdentityRegistryEntry[];
}

export interface PublicIdentityRegistry {
  organizations: ReadonlyMap<string, OrganizationIdentityRegistryEntry>;
  places: ReadonlyMap<string, PlaceIdentityRegistryEntry>;
  sources: ReadonlyMap<string, SourceIdentityRegistryEntry>;
}

export function canonicalIdentityKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function stableIdentityHash(value: string): string {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36);
}

function stableEntityId(kind: PublicEntityKind, value: string): string {
  const identity = canonicalIdentityKey(value) || value.trim().toLowerCase();
  const readable = identity.replace(/\s+/g, "-").slice(0, 52) || kind;
  return `${kind}:${readable}-${stableIdentityHash(identity)}`;
}

function indexedRegistry<T extends { key: string }>(
  kind: PublicEntityKind,
  entries: readonly T[],
  aliases: (entry: T) => readonly string[],
  normalize: (value: string) => string = canonicalIdentityKey,
): ReadonlyMap<string, T> {
  const byAlias = new Map<string, T>();
  const keys = new Set<string>();
  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) {
      throw new Error(`${kind} identity requires a durable key`);
    }
    if (keys.has(key)) {
      throw new Error(`Duplicate ${kind} identity key: ${key}`);
    }
    keys.add(key);
    for (const alias of aliases(entry)) {
      const normalized = normalize(alias);
      if (!normalized) {
        throw new Error(`${kind} identity requires non-empty aliases`);
      }
      const existing = byAlias.get(normalized);
      if (existing && existing.key !== entry.key) {
        throw new Error(`Ambiguous ${kind} identity alias: ${alias}`);
      }
      byAlias.set(normalized, entry);
    }
  }
  return byAlias;
}

/**
 * Builds the explicit part of the public identity layer. Registered keys are
 * durable across display-name, label, and URL changes; unregistered records
 * continue to receive deterministic fallback identities.
 */
export function createPublicIdentityRegistry(
  definition: PublicIdentityRegistryDefinition,
): PublicIdentityRegistry {
  return {
    organizations: indexedRegistry(
      "organization",
      definition.organizations ?? [],
      (entry) => [entry.name, ...(entry.aliases ?? [])],
    ),
    places: indexedRegistry("place", definition.places ?? [], (entry) => [
      entry.label,
      ...(entry.aliases ?? []),
    ]),
    sources: indexedRegistry(
      "source",
      definition.sources ?? [],
      (entry) => [entry.canonicalUrl, ...(entry.aliases ?? [])],
      canonicalSourceUrl,
    ),
  };
}

/** Reviewed aliases currently present in the source records. */
export const PUBLIC_IDENTITY_REGISTRY = createPublicIdentityRegistry({
  organizations: [
    {
      // The library's LibCal event pages all identify this same host.
      key: "buffalo-and-erie-county-public-library",
      name: "Buffalo and Erie County Public Library",
    },
    {
      key: "ub-hacking",
      name: "UB Hacking",
      aliases: ["UBHacking"],
    },
    {
      key: "469-franklin-makerspace",
      name: "469 Franklin Makerspace",
      aliases: ["469 Franklin"],
    },
  ],
  places: [
    {
      key: "469-franklin",
      label: "469 Franklin Street",
      aliases: ["469 Franklin", "469 Franklin St.", "469 Franklin Makerspace"],
    },
  ],
});

/**
 * Organizations are identified by their canonical name across every source,
 * so one host's Meetup, Luma, and website listings land on one record. The
 * registry maps reviewed aliases and renames onto a durable key.
 */
export function organizationIdentity(
  name: string,
  registry: PublicIdentityRegistry = PUBLIC_IDENTITY_REGISTRY,
): OrganizationIdentity {
  const normalizedName = name.trim();
  if (!normalizedName) {
    throw new Error("Organization identity requires a name");
  }
  const registered = registry.organizations.get(
    canonicalIdentityKey(normalizedName),
  );
  if (registered) {
    return {
      id: stableEntityId("organization", registered.key),
      name: registered.name,
    };
  }
  return {
    id: stableEntityId("organization", normalizedName),
    name: normalizedName,
  };
}

export function placeIdentity(
  label: string,
  evidence: PublicIdentityEvidence,
  registry: PublicIdentityRegistry = PUBLIC_IDENTITY_REGISTRY,
): PlaceIdentity {
  const normalizedLabel = label.trim();
  if (!normalizedLabel) {
    throw new Error("Place identity requires a label");
  }
  const registered = registry.places.get(canonicalIdentityKey(normalizedLabel));
  if (registered) {
    return {
      id: stableEntityId("place", registered.key),
      label: registered.label,
    };
  }
  const sourceId = evidence.sourceId.trim();
  if (!sourceId) {
    throw new Error("Provisional place identity requires a source id");
  }
  return {
    id: stableEntityId("place", `${sourceId} ${normalizedLabel}`),
    label: normalizedLabel,
  };
}

function canonicalSourceUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Source identity requires a valid URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Source identity requires an HTTP or HTTPS URL");
  }
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "");
  return url.toString().replace(/\/$/, "");
}

export function sourceIdentity(
  ownerName: string,
  sourceUrl: string,
  registry: PublicIdentityRegistry = PUBLIC_IDENTITY_REGISTRY,
): SourceIdentity {
  const owner = ownerName.trim();
  if (!owner) {
    throw new Error("Source identity requires an owner name");
  }
  const canonicalUrl = canonicalSourceUrl(sourceUrl);
  const reviewedOwner = registry.organizations.get(canonicalIdentityKey(owner));
  const registered = registry.sources.get(canonicalUrl);
  if (registered) {
    const registeredOwner = registry.organizations.get(
      canonicalIdentityKey(registered.ownerName),
    );
    return {
      id: stableEntityId("source", registered.key),
      ownerName: registeredOwner?.name ?? registered.ownerName.trim(),
      canonicalUrl: canonicalSourceUrl(registered.canonicalUrl),
    };
  }
  return {
    id: stableEntityId(
      "source",
      `${reviewedOwner?.key ?? owner} ${canonicalUrl}`,
    ),
    ownerName: reviewedOwner?.name ?? owner,
    canonicalUrl,
  };
}

export function isReviewedOrganizationIdentity(
  name: string,
  registry: PublicIdentityRegistry = PUBLIC_IDENTITY_REGISTRY,
): boolean {
  return registry.organizations.has(canonicalIdentityKey(name));
}
