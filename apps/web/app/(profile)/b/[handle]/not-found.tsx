import RootNotFound from "../../../not-found";

import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";

/**
 * /b/[handle] not-found boundary. page.tsx calls notFound() for missing and
 * private/link-only records, and for every record while public profiles are
 * closed, so the completed response is indistinguishable from outside and
 * carries Next's noindex directive. A streamed response may begin with a 200
 * loading shell. When the signed-in reader owns the handle, the server hands
 * the client their own page to edit in place; everyone else keeps the 404.
 */
export default function BuilderNotFound() {
  return (
    <OwnerSwitch>
      <RootNotFound />
    </OwnerSwitch>
  );
}
