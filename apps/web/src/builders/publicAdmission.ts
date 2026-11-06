import { getBuilderByHandle } from "./service";

import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { activeProfileShareToken } from "@/projects/publicAdmission";

export async function readPublicBuilder(
  handle: string,
  token?: string,
  getBuilder: typeof getBuilderByHandle = getBuilderByHandle,
  compatibility: "profile" | "legacy-api" = "profile",
) {
  if (!publicProfilesOpen()) {
    return null;
  }
  const builder = await getBuilder(handle, { shareToken: token });
  if (!builder) {
    return null;
  }
  const legacyPublic =
    compatibility === "legacy-api" && "profilePublic" in builder
      ? builder.profilePublic === true
      : undefined;
  const privacy = resolveBuilderPrivacy(builder.privacy, legacyPublic);
  const admittedLink =
    compatibility === "legacy-api"
      ? token
      : activeProfileShareToken(builder, token);
  return privacy === "private" || (privacy === "link" && !admittedLink)
    ? null
    : builder;
}
