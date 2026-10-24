import { createArtifactExtractHandler } from "./handler";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforce } from "@/lib/rateLimit";
import {
  extractArtifactFromFile,
  extractArtifactsFromFile,
  isExtractableMimeType,
  isExtractionConfigured,
} from "@/services/artifactExtractionService";

export const POST = createArtifactExtractHandler({
  authenticate: verifyBuilderSubject,
  enforce,
  isConfigured: isExtractionConfigured,
  isExtractableMimeType,
  extractOne: extractArtifactFromFile,
  extractMany: extractArtifactsFromFile,
});
