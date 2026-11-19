import RootNotFound from "../../../not-found";

import { UnderConstruction } from "@/components/public/UnderConstruction";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { OwnerPrivateGate } from "@/profile/OwnerPrivateGate";

/**
 * /b/[handle] not-found boundary. page.tsx calls notFound() for missing and
 * private/link-only records, and for every record while public profiles are
 * closed, so the completed response is indistinguishable from outside and
 * carries Next's noindex directive. A streamed response may begin with a 200
 * loading shell.
 *
 * While profiles are closed the page says they are being rebuilt, for
 * everyone. Once they are open, the client gate swaps in the owner's private
 * state only when the signed-in viewer owns the handle.
 */
export default function BuilderNotFound() {
  if (!publicProfilesOpen()) {
    return (
      <div className="px-4 pb-16 pt-6 sm:px-6 md:px-8 md:pt-10">
        <UnderConstruction kind="builder" />
      </div>
    );
  }
  return (
    <OwnerPrivateGate>
      <RootNotFound />
    </OwnerPrivateGate>
  );
}
