import RootNotFound from "../../../not-found";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";

/**
 * /b/[handle] and /b/[handle]/[project] not-found boundary. A page that
 * isn't there, or isn't public, is the same 404 from outside, with Next's
 * noindex. When the signed-in reader owns the handle, their own page (or
 * project) opens in its place with everything on it.
 */
export default function BuilderNotFound() {
  return (
    <OwnerSwitch publicOpen={publicProfilesOpen()}>
      <RootNotFound />
    </OwnerSwitch>
  );
}
