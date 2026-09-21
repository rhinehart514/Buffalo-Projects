import {
  createPublicNetworkMcpServer,
  type PublicNetworkMcpServerOptions,
} from "./publicNetwork";

import { registerEventMcpTools, type EventMcpOptions } from "@/events/mcp";
import { registerJobsMcpTools } from "@/services/jobsMcpService";

/** One public endpoint, composed from existing domain-owned read tools. */
export function createPublicMcpServer(
  options: PublicNetworkMcpServerOptions & { readonly events?: EventMcpOptions } = {},
) {
  const { events, ...networkOptions } = options;
  const server = createPublicNetworkMcpServer(networkOptions);
  registerJobsMcpTools(server);
  registerEventMcpTools(server, events);
  return server;
}
