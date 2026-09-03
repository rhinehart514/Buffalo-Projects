import type { EmbedDependencies } from "./contracts";
import { createEmbedProjectionRepository } from "./projections";
import { createEmbedConfigurationRepository } from "./repository";

export function getDefaultEmbedDependencies(): EmbedDependencies {
  return {
    configurations: createEmbedConfigurationRepository(),
    projections: createEmbedProjectionRepository(),
  };
}
