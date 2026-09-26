import { describePublicMcp } from "./manifest";
import {
  createPublicNetworkMcpServer,
  type PublicNetworkMcpServerOptions,
} from "./publicNetwork";

import {
  registerPublicBuildTools,
  type PublicBuildReader,
} from "@/building/publicMcp";
import {
  registerIntelligenceTools,
  type IntelligenceMcpOptions,
} from "@/intelligence/mcp";
import { intelligenceEnabled } from "@/intelligence/runtime";
import {
  registerEventsMcpTools,
  type EventsMcpServerOptions,
} from "@/services/eventsMcpService";
import { registerJobsMcpTools } from "@/services/jobsMcpService";

export interface PublicMcpServerOptions extends PublicNetworkMcpServerOptions {
  readonly events?: EventsMcpServerOptions;
  readonly building?: PublicBuildReader;
  readonly intelligence?: IntelligenceMcpOptions;
}

/** One public endpoint, composed from the owning modules' approved read projections. */
export function createPublicMcpServer(options: PublicMcpServerOptions = {}) {
  const { events, building, intelligence, ...networkOptions } = options;
  const server = createPublicNetworkMcpServer(networkOptions);
  registerJobsMcpTools(server);
  registerEventsMcpTools(server, events);
  registerPublicBuildTools(server, building);
  registerIntelligenceTools(
    server,
    intelligence ?? { enabled: intelligenceEnabled() },
  );
  server.registerResource(
    "public-capabilities",
    "buffalo://capabilities",
    {
      title: "Buffalo public capability manifest",
      description:
        "A versioned reflection of the actual public tool registrations and resource templates. No tool is invoked and no private record is read.",
      mimeType: "application/json",
    },
    async (uri) => {
      const manifest = await describePublicMcp(() =>
        createPublicMcpServer(options),
      );
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(manifest),
          },
        ],
      };
    },
  );
  return server;
}
