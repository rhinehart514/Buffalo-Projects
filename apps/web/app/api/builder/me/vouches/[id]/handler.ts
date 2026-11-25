import { z } from "zod";

import { builderRequest } from "@/builders/request";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { setOwnVouchVisibility } from "@/vouches/vouchService";

const visibilityBody = z.object({ visible: z.boolean() }).strict();

export interface VouchVisibilityDependencies {
  readonly setOwnVouchVisibility: typeof setOwnVouchVisibility;
  /** Identity and rate-limit ports, for tests. */
  readonly ports?: Parameters<typeof builderRequest>[3];
}

/**
 * The owner hides or shows one vouch they received. A signed-in session only:
 * an agent key can read vouches but never decides what the page says someone
 * else stood behind.
 */
export function changeVouchVisibility(
  request: Request,
  id: string,
  deps: VouchVisibilityDependencies = { setOwnVouchVisibility },
) {
  return builderRequest(
    request,
    async (uid) => {
      const { visible } = await readBuildBody(request, visibilityBody);
      const result = await deps.setOwnVouchVisibility({
        builderId: uid,
        id,
        visible,
      });
      if (result.ok) {
        return buildJson({ visible });
      }
      return result.reason === "held_by_moderation"
        ? buildJson(
            {
              error:
                "Buffalo Projects hid this vouch, so only Buffalo Projects can show it.",
            },
            409,
          )
        : buildJson({ error: "Vouch not found" }, 404);
    },
    {
      credentials: "session",
      invalidMessage: "Invalid request",
      unavailableMessage: "Couldn’t change that vouch. Try again.",
      logPrefix: "[vouch] visibility failed",
    },
    deps.ports,
  );
}
