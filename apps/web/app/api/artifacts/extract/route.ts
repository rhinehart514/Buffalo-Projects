import { createArtifactExtractHandler } from "./handler";

import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";
import {
  extractArtifactFromFile,
  extractArtifactsFromFile,
  isExtractableMimeType,
} from "@/services/artifacts/extraction";
import { isGeminiConfigured as isExtractionConfigured } from "@/services/geminiClient";

export const POST = createArtifactExtractHandler({
  authenticate: verifyBuilderSubject,
  enforce,
  isConfigured: isExtractionConfigured,
  isExtractableMimeType,
  extractOne: extractArtifactFromFile,
  extractMany: extractArtifactsFromFile,
});
