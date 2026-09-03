import { z } from "zod";

import { canonicalizeProtectedResource } from "./auth";
import { canonicalizeNetworkJson, sha256NetworkJson } from "./commands";
import {
  NETWORK_EXPORT_CONTRACT_VERSION,
  NETWORK_FEED_CONTRACT_VERSION,
  cohortResourceRefSchema,
  networkIdSchema,
  networkResourceRefSchema,
  networkRevisionSchema,
  organizationResourceRefSchema,
  revisionNumberSchema,
  spaceResourceRefSchema,
  type NetworkResourceRef,
} from "./contracts";

const HTTPS_URL_PATTERN = /^https:\/\//iu;
const HEX_64_PATTERN = /^[a-f0-9]{64}$/u;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/u;

const exportOriginSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => HTTPS_URL_PATTERN.test(value), "Origin must use https");
const timestampSchema = z.string().datetime({ offset: true });

/** A portable record is data the exporting subject is authorized to carry. */
export const networkExportRecordSchema = z
  .object({
    type: z.enum([
      "organization",
      "space",
      "cohort",
      "source-connection",
      "participant",
      "meeting",
      "space-request",
      "authored-record",
    ]),
    id: networkIdSchema,
    data: z.record(z.string(), z.json()),
  })
  .strict();
export type NetworkExportRecord = z.infer<typeof networkExportRecordSchema>;

export const networkExportSchema = z
  .object({
    contractVersion: z.literal(NETWORK_EXPORT_CONTRACT_VERSION),
    resource: networkResourceRefSchema,
    origin: exportOriginSchema,
    exportedAt: timestampSchema,
    exportedBy: networkIdSchema,
    mode: z.enum([
      "organization-authored",
      "space-authored",
      "cohort-authorized",
    ]),
    records: z.array(networkExportRecordSchema).max(100_000),
    redactedFields: z.array(z.string().trim().min(1).max(240)).max(10_000),
    continuation: z
      .object({
        cursor: z.string().trim().min(1).max(500),
        hasMore: z.boolean(),
      })
      .strict()
      .nullable(),
  })
  .strict();
export type NetworkExport = z.infer<typeof networkExportSchema>;

const SENSITIVE_EXPORT_KEY =
  /(?:^|_)(?:uid|token|secret|password|credential|api_key|refresh_token|meeting_url|email)(?:$|_)/iu;

function normalizedDataKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/gu, "$1_$2")
    .replace(/[^A-Za-z0-9]+/gu, "_")
    .toLowerCase();
}

function collectSensitiveExportKeys(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This recursive guard inspects untrusted portable data for forbidden fields.
  value: unknown,
  path: string,
  issues: string[],
): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      collectSensitiveExportKeys(entry, `${path}[${index}]`, issues),
    );
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (SENSITIVE_EXPORT_KEY.test(normalizedDataKey(key))) {
      issues.push(`${path}.${key} must not be exported`);
    }
    collectSensitiveExportKeys(entry, `${path}.${key}`, issues);
  }
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard rejects sensitive fields before portable data crosses installations.
function assertPortableDataSafe(value: unknown, root: string): void {
  const issues: string[] = [];
  collectSensitiveExportKeys(value, root, issues);
  if (issues.length) {
    throw new Error(`Unsafe network data:\n- ${issues.join("\n- ")}`);
  }
}

/**
 * Parse an export and enforce the portable-data redaction boundary. This is a
 * second check after Zod so an importer cannot accidentally carry credentials
 * or participant contact data into another installation.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This importer parses portable data before it crosses installations.
export function parseNetworkExport(value: unknown): NetworkExport {
  const parsed = networkExportSchema.parse(value);
  assertPortableDataSafe(parsed.records, "records");
  if (
    parsed.mode === "organization-authored" &&
    parsed.resource.kind !== "organization"
  ) {
    throw new Error(
      "Organization-authored exports require an Organization resource",
    );
  }
  if (parsed.mode === "space-authored" && parsed.resource.kind !== "space") {
    throw new Error("Space-authored exports require a Space resource");
  }
  if (
    parsed.mode === "cohort-authorized" &&
    parsed.resource.kind !== "cohort"
  ) {
    throw new Error("Cohort-authorized exports require a Cohort resource");
  }
  return parsed;
}

export function digestNetworkExport(value: NetworkExport): string {
  return sha256NetworkJson(parseNetworkExport(value));
}

export const networkFeedPayloadSchema = z
  .object({
    contractVersion: z.literal(NETWORK_FEED_CONTRACT_VERSION),
    resource: z.union([organizationResourceRefSchema, spaceResourceRefSchema]),
    origin: exportOriginSchema,
    issuedAt: timestampSchema,
    expiresAt: timestampSchema,
    sequence: revisionNumberSchema,
    contentDigest: z.string().regex(HEX_64_PATTERN, "Invalid content digest"),
    document: z.record(z.string(), z.json()),
  })
  .strict();
export type NetworkFeedPayload = z.infer<typeof networkFeedPayloadSchema>;

export const networkFeedSignatureSchema = z
  .object({
    algorithm: z.literal("Ed25519"),
    keyId: z.string().trim().min(1).max(200),
    value: z
      .string()
      .min(1)
      .max(512)
      .regex(BASE64URL_PATTERN, "Invalid feed signature"),
  })
  .strict();

export const signedNetworkFeedSchema = z
  .object({
    payload: networkFeedPayloadSchema,
    signature: networkFeedSignatureSchema,
  })
  .strict();
export type SignedNetworkFeed = z.infer<typeof signedNetworkFeedSchema>;

export interface NetworkFeedSigner {
  readonly algorithm: "Ed25519";
  readonly keyId: string;
  sign(payload: Uint8Array): Promise<Uint8Array | string>;
}

export interface NetworkFeedVerifier {
  readonly algorithm: "Ed25519";
  verify(
    payload: Uint8Array,
    signature: Uint8Array,
    keyId: string,
  ): Promise<boolean>;
}

function asBase64Url(value: Uint8Array | string): string {
  if (typeof value === "string") {
    return value;
  }
  return Buffer.from(value).toString("base64url");
}

function decodeBase64Url(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, "base64url"));
}

export async function createSignedNetworkFeed(input: {
  readonly resource: NetworkResourceRef;
  readonly origin: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly sequence: number;
  readonly document: Record<string, unknown>;
  readonly signer: NetworkFeedSigner;
}): Promise<SignedNetworkFeed> {
  assertPortableDataSafe(input.document, "document");
  const payload = networkFeedPayloadSchema.parse({
    contractVersion: NETWORK_FEED_CONTRACT_VERSION,
    resource: input.resource,
    origin: input.origin,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt,
    sequence: input.sequence,
    contentDigest: sha256NetworkJson(input.document),
    document: input.document,
  });
  if (input.signer.algorithm !== "Ed25519") {
    throw new Error("Only Ed25519 feed signatures are supported");
  }
  const bytes = new TextEncoder().encode(canonicalizeNetworkJson(payload));
  const signature = await input.signer.sign(bytes);
  return signedNetworkFeedSchema.parse({
    payload,
    signature: {
      algorithm: input.signer.algorithm,
      keyId: input.signer.keyId,
      value: asBase64Url(signature),
    },
  });
}

export type NetworkFeedVerificationFailure =
  | "invalid_feed"
  | "resource_mismatch"
  | "origin_mismatch"
  | "digest_mismatch"
  | "expired"
  | "not_yet_valid"
  | "too_far_ahead"
  | "unsupported_algorithm"
  | "invalid_signature";

export interface NetworkFeedVerificationResult {
  readonly valid: boolean;
  readonly reason?: NetworkFeedVerificationFailure;
}

/** Verify feed shape, freshness, identity, digest, and signature in that order. */
export async function verifySignedNetworkFeed(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Signed feed data remains untrusted until schema and signature verification complete.
  rawFeed: unknown,
  input: {
    readonly resource: NetworkResourceRef;
    readonly origin: string;
    readonly verifier: NetworkFeedVerifier;
    readonly now?: Date;
    readonly maxLifetimeMs?: number;
    readonly maxFutureSkewMs?: number;
  },
): Promise<NetworkFeedVerificationResult> {
  const parsed = signedNetworkFeedSchema.safeParse(rawFeed);
  if (!parsed.success) {
    return { valid: false, reason: "invalid_feed" };
  }
  const feed = parsed.data;
  if (
    feed.signature.algorithm !== "Ed25519" ||
    input.verifier.algorithm !== "Ed25519"
  ) {
    return { valid: false, reason: "unsupported_algorithm" };
  }
  if (
    feed.payload.resource.kind !== input.resource.kind ||
    feed.payload.resource.id !== input.resource.id
  ) {
    return { valid: false, reason: "resource_mismatch" };
  }
  const expectedOrigin = canonicalizeProtectedResource(input.origin);
  const actualOrigin = canonicalizeProtectedResource(feed.payload.origin);
  if (!expectedOrigin || !actualOrigin || expectedOrigin !== actualOrigin) {
    return { valid: false, reason: "origin_mismatch" };
  }
  if (sha256NetworkJson(feed.payload.document) !== feed.payload.contentDigest) {
    return { valid: false, reason: "digest_mismatch" };
  }

  const nowMs = (input.now ?? new Date()).getTime();
  const issuedAt = Date.parse(feed.payload.issuedAt);
  const expiresAt = Date.parse(feed.payload.expiresAt);
  const maxLifetimeMs = input.maxLifetimeMs ?? 24 * 60 * 60 * 1_000;
  const maxFutureSkewMs = input.maxFutureSkewMs ?? 60_000;
  if (
    !Number.isFinite(issuedAt) ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= issuedAt ||
    expiresAt - issuedAt > maxLifetimeMs
  ) {
    return { valid: false, reason: "invalid_feed" };
  }
  if (issuedAt > nowMs + maxFutureSkewMs) {
    return { valid: false, reason: "too_far_ahead" };
  }
  if (expiresAt <= nowMs) {
    return { valid: false, reason: "expired" };
  }

  const bytes = new TextEncoder().encode(canonicalizeNetworkJson(feed.payload));
  const verified = await input.verifier.verify(
    bytes,
    decodeBase64Url(feed.signature.value),
    feed.signature.keyId,
  );
  return verified
    ? { valid: true }
    : { valid: false, reason: "invalid_signature" };
}

export const NETWORK_PORTABLE_MEDIA_TYPES = {
  export: "application/vnd.buffalo.network-export+json",
  feed: "application/vnd.buffalo.network-feed+json",
} as const;

export { cohortResourceRefSchema, networkRevisionSchema };
