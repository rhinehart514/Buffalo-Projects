import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { discoveryCardHtml } from "./generated/discovery-card-html";

import {
  AgentEventSchema,
  agentEventTimes,
  type EventsMcpServerOptions,
} from "@/events/mcp";
import { searchEvents } from "@/events/search";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import type { PublicJob } from "@/jobs/publicJobSchema";
import { eventPath } from "@/lib/pagePaths";
import { publicPageUrl } from "@/lib/publicPages";
import { getPublishedJobById } from "@/search/jobs/jobSearchService";
import { AgentJobSchema, toAgentJob } from "@/search/jobs/jobsMcpService";
import { todayIso } from "@/time/buffaloDate";

export const discoveryAppResourceUri =
  "ui://buffalo-projects/discovery/v2.html";
// Hosts cache UI by URI. Bump this version when publishing changed visual bytes.
const legacyDiscoveryAppResourceUri = "ui://buffalo-projects/discovery/v1.html";
const ids = z.array(z.string().min(1).max(512)).max(10).optional();

/**
 * The published input shape. Kept a plain object: zod's transform and refine
 * publish an empty JSON schema in tools/list, so the selection rules below
 * run inside the handler instead.
 */
export const discoveryAppToolInputSchema = z
  .object({
    jobs: ids.describe(
      'Job ids exactly as search_jobs returned them in jobs[].id. The key is "jobs".',
    ),
    events: ids.describe(
      'Event ids exactly as search_events returned them in events[].id. The key is "events".',
    ),
  })
  .strict();

/** Only references cross the model → renderer boundary, never invented records. */
export const discoveryAppInputSchema = discoveryAppToolInputSchema
  .transform((input) => ({
    jobs: [...new Set(input.jobs ?? [])],
    events: [...new Set(input.events ?? [])],
  }))
  .refine(
    (input) =>
      input.jobs.length + input.events.length >= 1 &&
      input.jobs.length + input.events.length <= 10,
    {
      message: "Select between 1 and 10 Job and Event IDs in total.",
    },
  );

export const discoveryAppOutputSchema = z
  .object({
    jobs: z.array(AgentJobSchema),
    events: z.array(
      z.object({
        ...AgentEventSchema.shape,
        checkedAt: z.iso.datetime().nullable(),
      }),
    ),
    unavailable: z.array(
      z.object({ kind: z.enum(["job", "event"]), id: z.string() }).strict(),
    ),
    guidance: z
      .object({ sourceAuthority: z.string(), privacy: z.string() })
      .strict(),
  })
  .strict();

export interface DiscoveryAppOptions {
  /** An owning public reader; defaults to the current published, active Jobs index. */
  getJob?: (id: string) => PublicJob | null | Promise<PublicJob | null>;
  /** Same snapshot/time injection as the Events tools, including fixture support. */
  events?: EventsMcpServerOptions;
}

export function registerDiscoveryAppResource(server: McpServer): void {
  for (const uri of [discoveryAppResourceUri, legacyDiscoveryAppResourceUri]) {
    server.registerResource(
      uri === discoveryAppResourceUri
        ? "buffalo-discovery"
        : "buffalo-discovery-v1",
      uri,
      {
        title: "Buffalo Projects opportunities",
        description:
          "Source-backed Jobs and Events shortlist. No external network requests.",
        mimeType: "text/html;profile=mcp-app",
      },
      () => ({
        contents: [
          {
            uri,
            mimeType: "text/html;profile=mcp-app",
            text: discoveryCardHtml,
            _meta: {
              ui: {
                prefersBorder: true,
                csp: {
                  connectDomains: [],
                  resourceDomains: [],
                  frameDomains: [],
                },
              },
            },
          },
        ],
      }),
    );
  }
}

export function registerDiscoveryAppTools(
  server: McpServer,
  options: DiscoveryAppOptions = {},
): void {
  server.registerTool(
    "show_buffalo_opportunities",
    {
      title: "Show a Buffalo Jobs and Events shortlist",
      description:
        "Display 1–10 selected Job and Event IDs after calling search_jobs or search_events. Choose the IDs that answer the person's request; this rechecks current published availability and reports unavailable IDs. Never pass full records or personal information. The credited employer or organizer remains authoritative; this does not apply or register anyone.",
      inputSchema: discoveryAppToolInputSchema,
      outputSchema: discoveryAppOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      _meta: {
        ui: {
          resourceUri: discoveryAppResourceUri,
          visibility: ["model", "app"],
        },
      },
    },
    async (rawInput) => {
      const selection = discoveryAppInputSchema.safeParse(rawInput);
      if (!selection.success) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text:
                selection.error.issues[0]?.message ??
                "Select between 1 and 10 Job and Event IDs in total.",
            },
          ],
        };
      }
      const input = selection.data;
      const readJob = async (id: string) =>
        getPublishedJobById(id, { snapshot: await readJobsSnapshot() });
      const getJob = options.getJob ?? readJob;
      const [jobs, snapshot] = await Promise.all([
        Promise.all(
          input.jobs.map(async (id) => {
            const job = await getJob(id);
            return job?.id === id ? toAgentJob(job) : null;
          }),
        ),
        options.events?.snapshot ??
          import("@/events/readContext").then(
            async ({ readEventContext }) => (await readEventContext()).snapshot,
          ),
      ]);
      const from = (options.events?.today ?? todayIso)();
      const events = input.events.map((id) => {
        const candidate = snapshot.events.find((event) => event.id === id);
        const match = candidate
          ? searchEvents([candidate], {
              text: null,
              from,
              to: null,
              host: null,
              type: null,
              offset: 0,
              limit: 1,
            }).matches[0]
          : undefined;
        return match
          ? {
              ...AgentEventSchema.parse({
                ...match.event,
                detailUrl: publicPageUrl(eventPath(id)),
                nextDate: match.nextDate,
                ...agentEventTimes(match.event, match.nextDate),
              }),
              // Legacy Events snapshots stamp artifact generation, not source observation.
              // Keep source checks unknown when the snapshot provides no observation time.
              checkedAt: null,
              detailUrl: publicPageUrl(eventPath(id)),
              nextDate: match.nextDate,
            }
          : null;
      });
      const result = discoveryAppOutputSchema.parse({
        jobs: jobs.filter((job) => job !== null),
        events: events.filter((event) => event !== null),
        unavailable: [
          ...input.jobs.flatMap((id, index) =>
            jobs[index] ? [] : [{ kind: "job", id }],
          ),
          ...input.events.flatMap((id, index) =>
            events[index] ? [] : [{ kind: "event", id }],
          ),
        ],
        guidance: {
          sourceAuthority:
            "Confirm availability, pay, time, place, cost, and registration with the credited employer or organizer. Buffalo Projects does not apply, register, or confirm eligibility. Event source check times are unknown. Event search timestamps reflect index generation, which does not establish an organizer source recheck.",
          privacy:
            "Use non-identifying search criteria only. Do not send names, contact details, resumes, case notes, disability information, or immigration status.",
        },
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    },
  );
}
