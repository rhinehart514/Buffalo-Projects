import RootNotFound from "../../../not-found";

import { OwnerPrivateGate } from "./OwnerPrivateGate";

/**
 * /b/[handle] not-found boundary. The server already responded with HTTP 404
 * (page.tsx calls notFound() for missing AND private/link-only records, so
 * the two are indistinguishable from outside). The standard 404 page renders
 * server-side for crawlers and non-JS readers; the client gate swaps in the
 * owner's private-state panel only when the signed-in viewer owns the handle.
 */
export default function BuilderNotFound() {
  return (
    <OwnerPrivateGate>
      <RootNotFound />
    </OwnerPrivateGate>
  );
}
