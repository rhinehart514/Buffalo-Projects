import { organizationAuthoredFieldsSchema } from "@buffalo/schema";
import { z } from "zod";

import type { OrganizationUpdateInputV1 } from "./contracts";
import type { OrganizationOperation } from "./policy";
import { credentialFreeHttpUrlSchema } from "./urls";

const organizationAuthoredFieldSchemas = {
  ...organizationAuthoredFieldsSchema.shape,
  canonicalWebsite: credentialFreeHttpUrlSchema.nullable().optional(),
};

/** Every field that may be written is explicit and owner-authored. */
export const organizationUpdateCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
    ...organizationAuthoredFieldSchemas,
  })
  .strict()
  .superRefine((command, context) => {
    const authoredKeys = organizationAuthoredFieldsSchema.keyof().options;
    if (!authoredKeys.some((key) => command[key] !== undefined)) {
      context.addIssue({
        code: "custom",
        path: [],
        message: "At least one authored Organization field is required",
      });
    }
  });

export const organizationActionCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();

export const organizationLifecycleCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export type OrganizationUpdateCommand = z.infer<
  typeof organizationUpdateCommandSchema
>;

export function authoredFields(
  command: OrganizationUpdateCommand,
): OrganizationUpdateInputV1 {
  const fields: OrganizationUpdateInputV1 = {};
  if (command.displayName !== undefined) {
    fields.displayName = command.displayName;
  }
  if (command.aliases !== undefined) {
    fields.aliases = command.aliases;
  }
  if (command.canonicalWebsite !== undefined) {
    fields.canonicalWebsite = command.canonicalWebsite;
  }
  if (command.authoredDescription !== undefined) {
    fields.authoredDescription = command.authoredDescription;
  }
  if (command.authoredLinks !== undefined) {
    fields.authoredLinks = command.authoredLinks;
  }
  return fields;
}

export function permissionsForOrganizationRole(
  role: "owner" | "steward" | "viewer",
): readonly OrganizationOperation[] {
  if (role === "viewer") {
    return ["read"];
  }
  return role === "owner"
    ? [
        "read",
        "edit-authored-fields",
        "connect-source",
        "publish",
        "manage-grants",
        "withdraw",
        "export",
      ]
    : ["read", "edit-authored-fields", "connect-source", "publish"];
}
