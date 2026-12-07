import { z } from "zod";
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
    description: z.string().trim().min(1).max(2000),
    audience: z.string().trim().max(1000),
    action: z.enum(["Apply", "Register", "Visit", "Inquire", "Volunteer"]),
    /**
     * Where people act on it. Null only for an event people sign up for on
     * its own Buffalo Projects page (`lineup`), which needs no link out.
     */
    url: z
      .string()
      .trim()
      .url()
      .max(2000)
      .refine((value) => {
        const u = new URL(value);
        return (
          ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
        );
      }, "Use an HTTP or HTTPS link without credentials.")
      .nullable(),
    deadline: z.string().datetime().nullable(),
    maintainerId: z.string().max(200).nullable(),
    /** Job: pay exactly as the Organization states it. Never estimated. */
    pay: z.string().trim().min(1).max(120).nullable().optional(),
    /** Job: where the work is, in the Organization's words. */
    location: z.string().trim().min(1).max(160).nullable().optional(),
    /** Event: when it starts. An instant with its offset, shown in Buffalo time. */
    startsAt: z.string().datetime({ offset: true }).nullable().optional(),
    /** Event: when it ends, if the Organization says. */
    endsAt: z.string().datetime({ offset: true }).nullable().optional(),
    /** Event: where it happens, in the Organization's words. */
    venue: z.string().trim().min(1).max(160).nullable().optional(),
    /**
     * Event: people take a spot in the night's lineup on the event's own page,
     * each spot about this many minutes. A native event.
     */
    lineup: z
      .object({ slotMinutes: z.number().int().min(1).max(30) })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

/**
 * What an Organization may say about each kind. Pay and location belong to a
 * job, a start, end and venue to an event, so a role never carries a date and
 * an event never carries pay. An event needs a start to be published (see
 * `offeringIsPublishable`), but an older draft without one stays valid.
 */
export const offeringFieldsSchema = offeringBaseFields.superRefine(
  (fields, context) => {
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
      misplaced(["pay", "location"], "a job");
    }
    if (fields.kind !== "event") {
      misplaced(["startsAt", "endsAt", "venue", "lineup"], "an event");
    }
    if (fields.url === null && !(fields.kind === "event" && fields.lineup)) {
      context.addIssue({
        code: "custom",
        path: ["url"],
        message: "Add the link where people act on it.",
      });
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
  },
);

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
