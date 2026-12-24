import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import type { NetworkSubject } from "@/services/http/networkAuth";

export interface DoorAccountDependencies {
  readonly hasBuilder: (uid: string) => Promise<boolean>;
  readonly createBuilder: (subject: NetworkSubject) => Promise<boolean>;
}

/**
 * Makes sure the person has an account record; no forms. Resource access
 * (claiming an organization) is a verified login with no Builder record;
 * everything else gets the minimal Builder.
 */
export function ensureDoorAccount(
  deps: DoorAccountDependencies,
): (subject: NetworkSubject, returnTo: string) => Promise<boolean> {
  return async (subject, returnTo) => {
    if (isResourceAccessRedirect(returnTo)) {
      return true;
    }
    if (await deps.hasBuilder(subject.uid)) {
      return true;
    }
    return deps.createBuilder(subject);
  };
}
