import {
  createOutboundRedirect,
  recordOutboundClick,
  resolveOutboundDestination,
} from "@/adapters/outboundClicks";

/**
 * Sends a person to a listing's source and counts the click in an aggregate
 * daily total. No cookie, IP address or user agent is stored.
 */
export const GET = createOutboundRedirect({
  resolve: (request) => resolveOutboundDestination(request),
  record: recordOutboundClick,
});
