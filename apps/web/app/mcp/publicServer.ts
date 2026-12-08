import { describePublicMcp } from "./manifest";

import {
  registerDiscoveryAppResource,
  registerDiscoveryAppTools,
  type DiscoveryAppOptions,
} from "@/adapters/mcp/discoveryApp";
import { registerVisionMcpTool } from "@/buildSeason/mcp";
import {
  registerEventsMcpTools,
  type EventsMcpServerOptions,
} from "@/events/mcp";
import {
  registerFederalFundingMcpTools,
  type FederalFundingMcpOptions,
} from "@/funding/federal/mcp";
import { registerFundingMcpTools } from "@/funding/mcp";
import {
  registerIntelligenceTools,
  type IntelligenceMcpOptions,
} from "@/intelligence/mcp";
import { intelligenceEnabled } from "@/intelligence/policy";
import { registerJobsMcpTools } from "@/jobs/jobsMcpService";
import {
  createPublicNetworkMcpServer,
  type PublicNetworkMcpServerOptions,
} from "@/networkMcp/publicServer";
import type { AddressCheckDeps } from "@/projectImport/addressCheck";
import { registerProjectCheckMcpTool } from "@/projectImport/checkMcp";
import {
  registerPublicBuilderTools,
  type PublicBuilderReader,
} from "@/projectRecord/builderMcp";
import {
  registerProofMcpTool,
  type ProofMcpDeps,
} from "@/projectRecord/proofMcp";

export interface PublicMcpServerOptions extends PublicNetworkMcpServerOptions {
  readonly events?: EventsMcpServerOptions;
  readonly discoveryApp?: DiscoveryAppOptions;
  /** Where get_builder, list_projects and get_project read; tests pass fakes. */
  readonly builders?: PublicBuilderReader;
  readonly intelligence?: IntelligenceMcpOptions;
  readonly federalFunding?: FederalFundingMcpOptions;
  /** What the project check reads the outside world with; tests pass fakes. */
  readonly projectCheck?: AddressCheckDeps;
  /** Where verify_project reads public proof; tests pass fakes. */
  readonly proof?: ProofMcpDeps;
}

/** One public endpoint, composed from the owning modules' approved read projections. */
export function createPublicMcpServer(options: PublicMcpServerOptions = {}) {
  const {
    events,
    builders,
    intelligence,
    discoveryApp,
    federalFunding,
    projectCheck,
    proof,
    ...networkOptions
  } = options;
  const server = createPublicNetworkMcpServer(networkOptions);
  registerJobsMcpTools(server);
  registerEventsMcpTools(server, events);
  registerDiscoveryAppResource(server);
  registerDiscoveryAppTools(server, {
    ...discoveryApp,
    events: discoveryApp?.events ?? events,
  });
  registerPublicBuilderTools(server, builders);
  registerVisionMcpTool(server, { today: events?.today, tryNext: true });
  registerFundingMcpTools(server, { today: events?.today });
  registerFederalFundingMcpTools(server, federalFunding);
  registerProjectCheckMcpTool(server, projectCheck);
  registerProofMcpTool(server, {
    ...proof,
    addressCheck: proof?.addressCheck ?? projectCheck,
  });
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
