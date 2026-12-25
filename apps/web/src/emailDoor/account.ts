import {
  ensureBuilder,
  type BuilderWorkflowIdentity,
  type EnsureBuilderPorts,
} from "@/builders/workflow";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";

export interface DoorAccountDependencies {
  readonly hasBuilder?: EnsureBuilderPorts["hasBuilder"];
  readonly createBuilder?: EnsureBuilderPorts["make"];
}

/**
 * Makes sure the person has an account record; no forms. Resource access
 * (claiming an organization) is a verified login with no Builder record;
 * everything else gets the minimal Builder.
 */
export function ensureDoorAccount({
  hasBuilder,
  createBuilder,
}: DoorAccountDependencies = {}): (
  subject: BuilderWorkflowIdentity,
  returnTo: string,
) => Promise<boolean> {
  return async (subject, returnTo) =>
    isResourceAccessRedirect(returnTo) ||
    (await ensureBuilder(subject, { hasBuilder, make: createBuilder })) !==
      "failed";
}
