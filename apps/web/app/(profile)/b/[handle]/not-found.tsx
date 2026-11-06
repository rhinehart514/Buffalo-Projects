import RootNotFound from "../../../not-found";

import { OwnerPrivateGate } from "@/profile/OwnerPrivateGate";

/**
 * /b/[handle] not-found boundary. page.tsx calls notFound() for missing and
 * private/link-only records, so the completed response is indistinguishable
 * from outside and carries Next's noindex directive. A streamed response may
 * begin with a 200 loading shell. The client gate swaps in the owner's private
 * state only when the signed-in viewer owns the handle.
 */
export default function BuilderNotFound() {
  return (
    <OwnerPrivateGate>
      <RootNotFound />
    </OwnerPrivateGate>
  );
}
