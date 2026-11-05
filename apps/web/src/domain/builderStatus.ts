import { z } from "zod";

export const builderAccountStatusSchema = z.enum([
  "active",
  "completed",
  "suspended",
  "deleted",
  "disabled",
  "deleting",
]);
export type BuilderAccountStatus = z.infer<typeof builderAccountStatusSchema>;

export function isBuilderAccountDeleting(value: { status?: unknown }): boolean {
  return (
    typeof value.status === "string" &&
    value.status.toLowerCase() === "deleting"
  );
}

/** Missing legacy status remains enabled; explicit revocation states fail closed. */
export function isBuilderAccountDisabled(value: {
  status?: unknown;
  disabled?: unknown;
}): boolean {
  const status =
    typeof value.status === "string" ? value.status.toLowerCase() : "";
  return (
    value.disabled === true ||
    status === "suspended" ||
    status === "deleted" ||
    status === "disabled" ||
    status === "deleting"
  );
}
