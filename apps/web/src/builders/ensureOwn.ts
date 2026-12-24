import { jsonResponse } from "@/lib/http/response";
import type { NetworkSubject } from "@/services/http/networkAuth";
import { logger } from "@/utils/logger";

export interface EnsureOwnBuilderDependencies {
  /** The signed-in account, or null; a disabled account is null too. */
  readonly verify: (request: Request) => Promise<NetworkSubject | null>;
  readonly limit: (uid: string) => Promise<Response | null>;
  readonly hasBuilder: (uid: string) => Promise<boolean>;
  /** Makes the minimal Builder; false when it couldn't. */
  readonly make: (subject: NetworkSubject) => Promise<boolean>;
}

/**
 * POST /api/builder/me: a signed-in account with no Builder gets the minimal
 * one, the same one opening an emailed link makes, so /app never sends it
 * anywhere to set one up. One that already has a Builder is left as it is.
 */
export function createEnsureOwnBuilderHandler(
  deps: EnsureOwnBuilderDependencies,
) {
  return async function POST(request: Request): Promise<Response> {
    const subject = await deps.verify(request);
    if (!subject) {
      return jsonResponse({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await deps.limit(subject.uid);
    if (limited) {
      return limited;
    }
    if (await deps.hasBuilder(subject.uid)) {
      return jsonResponse({ created: false });
    }
    if (!(await deps.make(subject))) {
      logger.error("Could not make a Builder for a signed-in account", {
        uid: subject.uid,
      });
      return jsonResponse(
        { error: "Couldn’t set up your projects. Try again." },
        { status: 500 },
      );
    }
    return jsonResponse({ created: true }, { status: 201 });
  };
}
