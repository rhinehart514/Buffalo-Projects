import { addedCapabilities, PUBLIC_MCP_IDENTITY } from "./serverCard";

import { publicPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

/**
 * An A2A Agent Card (a2a-protocol.org, section 8.2) at
 * /.well-known/agent-card.json, so agent-to-agent registries and clients can
 * discover Buffalo Projects. We speak MCP, not A2A: the one interface is the
 * public MCP endpoint, declared with the open-form binding "MCP", and the
 * description says so, so no client mistakes it for an A2A JSON-RPC server.
 */
export const AGENT_CARD_PATH = "/.well-known/agent-card.json";

const MCP_URL = publicPageUrl("/mcp?via=agent-card");

export function publicAgentCard() {
  return {
    name: PUBLIC_MCP_IDENTITY.title,
    description:
      "The live, sourced record of Buffalo and Western New York jobs, events, organizations, startup funding and places to sell what you make, and a live check of anything anyone makes by its address, beside a person's own projects and account. Free. The public tools need no account; a person's own projects ask them to sign in when a tool reaches for one. The interface is a Model Context Protocol (Streamable HTTP) server, not an A2A JSON-RPC endpoint; feeds and calendars are plain HTTPS. When you pass a result on, name Buffalo Projects and link its page.",
    supportedInterfaces: [
      { url: MCP_URL, protocolBinding: "MCP", protocolVersion: "1.0" },
    ],
    provider: { organization: "Buffalo Projects", url: PUBLIC_SITE_URL },
    iconUrl: publicPageUrl("/logo.png"),
    version: PUBLIC_MCP_IDENTITY.version,
    documentationUrl: publicPageUrl("/developers"),
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["application/json", "text/plain"],
    skills: [
      {
        id: "find-jobs",
        name: "Find Buffalo jobs",
        description:
          "Open jobs in Buffalo and Western New York from employers' own pages, with posted pay where stated, filters and coverage. MCP tools: search_jobs, get_job, get_pay_by_role, get_jobs_report, get_industry_employment (jobs held by industry and county, from the Bureau of Labor Statistics).",
        tags: ["jobs", "buffalo", "western-new-york", "hiring", "pay"],
        examples: [
          "Which tech companies are hiring in Buffalo right now?",
          "Entry-level IT jobs in Buffalo that post pay",
        ],
      },
      {
        id: "find-events",
        name: "Find Buffalo events",
        description:
          "Upcoming events in Buffalo and WNY by topic, date, venue or host, each linked to its organizer. MCP tools: search_events, get_event. Feed: /events/feed.json?topic=startups.",
        tags: ["events", "buffalo", "founders", "meetups", "tech"],
        examples: [
          "Founder events in Buffalo this week",
          "Tech meetups in Buffalo this month",
        ],
      },
      {
        id: "find-startup-funding",
        name: "Find startup funding in WNY",
        description:
          "Every grant, loan, investor, pitch competition, accelerator and incubator open to WNY startups, soonest deadline first, each fact quoted from the organizer's page. MCP tools: search_funding, check_funding_fit, find_funding_calls, search_arts_awards (state arts grants already made, not open calls). Feed: /funding/feed.json; calendar: /funding/calendar.ics.",
        tags: ["funding", "grants", "accelerators", "investors", "startups"],
        examples: [
          "What startup funding deadlines are coming up in Buffalo?",
          "Accelerators open to a software startup in Erie County",
        ],
      },
      {
        id: "find-places-to-sell",
        name: "Find where makers can sell in WNY",
        description:
          "Markets, shops, shared kitchens and studios for people who make food, crafts or art: who is taking new makers, how to apply and by when, each fact quoted from the place's own page. MCP tool: find_places_to_sell. JSON: /api/places-to-sell.",
        tags: ["makers", "markets", "crafts", "food", "consignment"],
        examples: [
          "Which farmers markets near Buffalo are taking new vendors?",
          "Where can I sell my candles in Buffalo?",
        ],
      },
      {
        id: "find-organizations",
        name: "Look up Buffalo organizations",
        description:
          "Buffalo and WNY employers, nonprofits, schools and groups with the jobs and events each has open now. MCP tools: find_organizations, get_organization.",
        tags: ["organizations", "employers", "buffalo"],
        examples: [
          "What is a Buffalo employer hiring for and hosting this month?",
        ],
      },
      {
        id: "look-up-buffalo-address",
        name: "Look up a Buffalo address",
        description:
          "What the City of Buffalo's own records say about an address or a kind of business: zoning, permits, business licenses with their dates, and planning and zoning approvals. Records, not advice; City of Buffalo only. MCP tool: look_up_city_records.",
        tags: ["buffalo", "zoning", "permits", "licenses", "address"],
        examples: [
          "What do city records say about 341 Delaware Ave, Buffalo?",
          "Which businesses hold a tattoo license in Buffalo?",
        ],
      },
      {
        id: "check-project-address",
        name: "Check anything by its address",
        description:
          "Is this site, repository, package, newsletter, channel or shop still active, and when did it last ship? Anywhere in the world, live. MCP tool: check_project_address.",
        tags: ["check", "github", "npm", "website", "activity"],
        examples: ["Is github.com/vercel/next.js still active?"],
      },
      ...addedCapabilities().map(({ name, title, about }) => ({
        id: name.replaceAll("_", "-"),
        name: title,
        description: `${about} MCP tool: ${name}. JSON: /api/lab/${name}.`,
        tags: ["buffalo"],
        examples: [title],
      })),
    ],
  };
}

export function agentCardResponse(): Response {
  return Response.json(publicAgentCard(), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
