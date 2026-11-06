import { z } from "zod";

export const mutationCommandSchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

const timestampSchema = z
  .string()
  .trim()
  .refine(
    (value) => Number.isFinite(Date.parse(value)),
    "must be a valid timestamp",
  );

const authorlessCapabilitySchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(1_000),
  })
  .strict();

const availabilityWindowSchema = z
  .object({
    startsAt: timestampSchema,
    endsAt: timestampSchema,
    label: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine(
    (window) => Date.parse(window.endsAt) > Date.parse(window.startsAt),
    "availability windows must end after they start",
  );

const authorlessAvailabilitySchema = z
  .object({
    summary: z.string().trim().min(1).max(1_000),
    timezone: z.string().trim().min(1).max(100).optional(),
    windows: z.array(availabilityWindowSchema).max(100).optional(),
  })
  .strict();

/** Only authored, mutable Space fields may cross the update boundary. */
export const spacePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(200).optional(),
    authoredDescription: z
      .string()
      .trim()
      .min(1)
      .max(10_000)
      .nullable()
      .optional(),
    canonicalWebsite: z.string().trim().url().nullable().optional(),
    publicAccessSummary: z
      .string()
      .trim()
      .min(1)
      .max(10_000)
      .nullable()
      .optional(),
    publicCapabilities: z.array(authorlessCapabilitySchema).max(100).optional(),
    publicAvailability: authorlessAvailabilitySchema.nullable().optional(),
    cohortRequests: z.enum(["closed", "invited", "open"]).optional(),
    allowedEmbedOrigins: z
      .array(z.string().trim().url())
      .max(50)
      .refine(
        (origins) => origins.every((origin) => isHttpsOrigin(origin)),
        "allowedEmbedOrigins must contain HTTPS origins without paths",
      )
      .optional(),
  })
  .strict()
  .refine(
    (patch) => Object.keys(patch).length > 0,
    "at least one Space field is required",
  );

export const spaceUpdateCommandSchema = mutationCommandSchema
  .merge(spacePatchSchema)
  .strict()
  .refine(
    (command) =>
      Object.keys(command).some(
        (key) => !["expectedRevision", "reason", "requestId"].includes(key),
      ),
    "at least one Space field is required",
  );

export const spaceRequestBodySchema = z
  .object({
    requestedStartsAt: timestampSchema,
    requestedEndsAt: timestampSchema,
    approximateGroupSize: z.number().int().positive().max(10_000),
    purposeSummary: z.string().trim().min(1).max(2_000),
    accessNeeds: z.string().trim().min(1).max(2_000).nullable().optional(),
    equipmentNeeds: z.string().trim().min(1).max(2_000).nullable().optional(),
    contact: z.string().trim().min(1).max(320),
    expiresAt: timestampSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (body) =>
      Date.parse(body.requestedEndsAt) > Date.parse(body.requestedStartsAt),
    "requested window must end after it starts",
  );

export const decisionBodySchema = mutationCommandSchema
  .extend({
    expectedRequestUpdatedAt: timestampSchema,
    status: z.enum(["accepted", "declined", "expired", "cancelled"]),
    response: z.string().trim().min(1).max(2_000).nullable().optional(),
    conditions: z.string().trim().min(1).max(2_000).nullable().optional(),
  })
  .strict();

function isHttpsOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" &&
      parsed.pathname === "/" &&
      parsed.search === "" &&
      parsed.hash === "" &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}
