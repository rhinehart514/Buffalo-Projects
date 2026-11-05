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
  return {
    ...(command.displayName === undefined
      ? {}
      : { displayName: command.displayName }),
    ...(command.aliases === undefined ? {} : { aliases: command.aliases }),
    ...(command.canonicalWebsite === undefined
      ? {}
      : { canonicalWebsite: command.canonicalWebsite }),
    ...(command.authoredDescription === undefined
      ? {}
      : { authoredDescription: command.authoredDescription }),
    ...(command.authoredLinks === undefined
      ? {}
      : { authoredLinks: command.authoredLinks }),
  };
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
