import { z } from "zod";

export const BUILDER_PRIVACY_VALUES = ["private", "link", "public"] as const;

export const builderPrivacySchema = z.enum(BUILDER_PRIVACY_VALUES);

export type BuilderPrivacy = z.infer<typeof builderPrivacySchema>;

/** Normalize the inherited boolean without widening Builder privacy states. */
export function resolveBuilderPrivacy(
  privacy?: BuilderPrivacy,
  profilePublic?: boolean,
): BuilderPrivacy {
  if (privacy) {
    return privacy;
  }
  return profilePublic === true ? "public" : "private";
}
