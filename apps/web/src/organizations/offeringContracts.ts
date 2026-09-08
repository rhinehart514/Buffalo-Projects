import { z } from "zod";
export const offeringFieldsSchema = z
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
      }, "Use an HTTP or HTTPS link without credentials."),
    deadline: z.string().datetime().nullable(),
    maintainerId: z.string().max(200).nullable(),
  })
  .strict();
export const offeringSchema = offeringFieldsSchema.extend({
  id: z.string(),
  organizationId: z.string(),
  state: z.enum(["draft", "published", "closed"]),
  revision: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  publishedFields: offeringFieldsSchema.nullable().default(null),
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
    space: "Space",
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
