import { z } from "zod";

const offeringUrl = z
  .string({ error: "Add the link where people act on it." })
  .trim()
  .url()
  .max(2000)
  .refine((value) => {
    const u = new URL(value);
    return (
      ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
    );
  }, "Use an HTTP or HTTPS link without credentials.");

/** Room for a whole job posting as an employer pastes it. */
export const OFFERING_DESCRIPTION_MAX = 6000;

const offeringBaseFields = z
  .object({
    title: z.string().trim().min(1).max(160),
    kind: z.enum([
      "job",
      "event",
      "program",
      "space",
      "equipment",
      "volunteer",
      "project",
    ]),
    description: z.string().trim().min(1).max(OFFERING_DESCRIPTION_MAX),
    audience: z.string().trim().max(1000),
    action: z.enum(["Apply", "Register", "Visit", "Inquire", "Volunteer"]),
    /**
     * Where people act on it. Null on an older event hosted here, and on a job
     * people apply to by email or phone.
     */
    url: offeringUrl.nullable(),
    deadline: z.string().datetime().nullable(),
    maintainerId: z.string().max(200).nullable(),
    /** Job: pay exactly as the Organization states it. Never estimated. */
    pay: z.string().trim().min(1).max(120).nullable().optional(),
    /** Job: the address applications go to. We never receive one. */
    applyEmail: z.string().trim().toLowerCase().email().max(254).nullish(),
    /** Job: the number to call about it, as the Organization writes it. */
    applyPhone: z
      .string()
      .trim()
      .max(40)
      .refine((value) => /^\d{10,11}$/u.test(value.replace(/\D/gu, "")), {
        message: "Use a ten-digit phone number.",
      })
      .nullish(),
    /**
     * Job: why it states no pay. New York asks employers with four or more
     * people to post pay (Labor Law 194-b).
     */
    payException: z.enum(["under_four_employees"]).nullish(),
    /** Job: where the work is, in the Organization's words. */
    location: z.string().trim().min(1).max(160).nullable().optional(),
    /** Event: when it starts. An instant with its offset, shown in Buffalo time. */
    startsAt: z.string().datetime({ offset: true }).nullable().optional(),
    /** Event: when it ends, if the Organization says. */
    endsAt: z.string().datetime({ offset: true }).nullable().optional(),
    /** Event: where it happens, in the Organization's words. */
    venue: z.string().trim().min(1).max(160).nullable().optional(),
    /** Retired with the event lineup (12/11); still stored, read so old docs parse. */
    lineup: z
      .object({ slotMinutes: z.number().int().min(1).max(30) })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

/**
 * What an Organization may say about each kind. Every offering says where
 * people act on it: a link, or for a job an email or phone number. A job
 * states its pay, or why it need not. Pay and location belong to a job, a
 * start, end and venue to an event, so a role never carries a date and an
 * event never carries pay.
 * An event needs a start to be published (see `offeringIsPublishable`), but an
 * older draft without one stays valid.
 */
export const offeringFieldsSchema = offeringBaseFields
  .omit({ lineup: true })
  .superRefine((fields, context) => {
    const misplaced = (names: readonly (keyof typeof fields)[], kind: string) =>
      names
        .filter((name) => fields[name] != null)
        .forEach((name) =>
          context.addIssue({
            code: "custom",
            path: [name],
            message: `Only ${kind} can state this.`,
          }),
        );
    if (fields.kind !== "job") {
      misplaced(
        ["pay", "location", "applyEmail", "applyPhone", "payException"],
        "a job",
      );
    } else if (!fields.pay && !fields.payException) {
      context.addIssue({
        code: "custom",
        path: ["pay"],
        message: "Say what it pays.",
      });
    }
    if (!fields.url && !fields.applyEmail && !fields.applyPhone) {
      context.addIssue({
        code: "custom",
        path: ["url"],
        message: "Add where people act on it.",
      });
    }
    if (fields.kind !== "event") {
      misplaced(["startsAt", "endsAt", "venue"], "an event");
    }
    if (
      fields.endsAt &&
      (!fields.startsAt ||
        Date.parse(fields.endsAt) <= Date.parse(fields.startsAt))
    ) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "An event ends after it starts.",
      });
    }
  });

/** An event with no start can't be placed on a calendar, so it can't go public. */
export function offeringIsPublishable(
  fields: Pick<z.infer<typeof offeringBaseFields>, "kind" | "startsAt">,
): boolean {
  return fields.kind !== "event" || Boolean(fields.startsAt);
}

export const offeringSchema = offeringBaseFields.extend({
  id: z.string(),
  organizationId: z.string(),
  state: z.enum(["draft", "published", "closed"]),
  revision: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  publishedFields: offeringBaseFields.nullable().default(null),
  clicks: z.number().int().nonnegative(),
  /** Job: when we last asked its team whether it is still open. */
  askedAt: z.string().datetime().nullable().default(null),
});
export type OrganizationOffering = z.infer<typeof offeringSchema>;
export const offeringCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      id: z
        .string()
        .regex(/^[a-zA-Z0-9-]+$/)
        .optional(),
      expectedRevision: z.number().int().nonnegative(),
      fields: offeringFieldsSchema,
    })
    .strict(),
  z
    .object({
      action: z.enum(["publish", "close"]),
      id: z.string().regex(/^[a-zA-Z0-9-]+$/),
      expectedRevision: z.number().int().positive(),
    })
    .strict(),
]);
/** A job someone wrote before they could publish for its Organization. */
export const jobPostingSchema = z
  .object({
    /** Chosen where it was written, so sending it twice posts it once. */
    id: z.string().uuid(),
    fields: offeringFieldsSchema.refine((fields) => fields.kind === "job", {
      message: "Only a job is posted this way.",
    }),
  })
  .strict();
export type JobPosting = z.infer<typeof jobPostingSchema>;

export const offeringKindLabels: Record<OrganizationOffering["kind"], string> =
  {
    job: "Job",
    event: "Event",
    program: "Program",
    space: "Workspace",
    equipment: "Equipment",
    volunteer: "Volunteering",
    project: "Project",
  };

export type PublicOrganizationOffering = Pick<
  OrganizationOffering,
  | "id"
  | "title"
  | "kind"
  | "description"
  | "audience"
  | "action"
  | "url"
  | "deadline"
>;
export function publicOrganizationOffering(
  offering: OrganizationOffering,
): PublicOrganizationOffering {
  return {
    id: offering.id,
    title: offering.title,
    kind: offering.kind,
    description: offering.description,
    audience: offering.audience,
    action: offering.action,
    url: offering.url,
    deadline: offering.deadline,
  };
}
