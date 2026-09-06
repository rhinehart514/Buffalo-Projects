import type { EmbedDependencies } from "./contracts";
import { createEmbedProjectionRepository } from "./projections";
import { createEmbedConfigurationRepository } from "./repository";
import { withSpaceConfiguration } from "./spaceConfiguration";

import { resolvePublicSpaceProjection } from "@/composition/publicSpaces";

export function getDefaultEmbedDependencies(): EmbedDependencies {
  return {
    configurations: withSpaceConfiguration({
      configurations: createEmbedConfigurationRepository(),
      resolveSpace: resolvePublicSpaceProjection,
    }),
    projections: createEmbedProjectionRepository(),
  };
}
