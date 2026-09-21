import { createHash } from "node:crypto";

import { z } from "zod";

import {
  collectedEventSchema,
  eventCollectorConfigSchema,
  type EventCollectionResult,
  type EventCollectorConfig,
} from "./contracts";

import { calendarDay } from "@/building/calendar";
import { calendarDaySchema } from "@/building/contracts";
import { fetchTextWithStatus, hostPolicyForUrl } from "@/jobs/collectors/http";
import type { CollectorFetcher } from "@/jobs/collectors/types";
import { normalizeSafeUrl } from "@/jobs/urlSafety";

const jsonValueSchema = z.json();
type JsonValue = z.infer<typeof jsonValueSchema>;
const entitySchema = z.object({
  name: z.string().optional(),
  url: z.string().optional(),
  "@id": z.string().optional(),
});
const eventNodeSchema = z.object({
  "@type": z.union([z.string(), z.array(z.string())]),
  "@id": z.string().optional(),
  identifier: z.string().optional(),
  name: z.string().min(1),
  url: z.string().optional(),
  startDate: z.string(),
  eventStatus: z.string().optional(),
  organizer: z
    .union([entitySchema, z.string(), z.array(entitySchema)])
    .optional(),
  location: z.union([entitySchema, z.string()]).optional(),
  superEvent: entitySchema.optional(),
});
const graphNodeSchema = z.object({
  "@graph": z.array(jsonValueSchema).optional(),
  itemListElement: z.array(jsonValueSchema).optional(),
  item: jsonValueSchema.optional(),
  subEvent: z.array(jsonValueSchema).optional(),
});
const partnerEventSchema = z.object({
  id: z.string().min(1).max(500),
  name: z.string().min(1).max(300),
  url: z.string().url(),
  dates: z.array(calendarDaySchema).min(1).max(366),
  organizer: z.string().min(1).max(300),
  venue: z.string().max(500),
  audience: z.string().max(500).default(""),
  seriesId: z.string().max(300).optional(),
  status: z.enum(["scheduled", "cancelled", "postponed"]).default("scheduled"),
});
const partnerFeedSchema = z
  .object({
    version: z.literal("buffalo-events-v1"),
    complete: z.boolean(),
    events: z.array(partnerEventSchema).max(1000),
  })
  .strict();

function eventId(sourceId: string, externalId: string): string {
  return `event-${createHash("sha256")
    .update(JSON.stringify([sourceId, externalId]))
    .digest("hex")
    .slice(0, 32)}`;
}

function calendarDateFromSource(value: string): string {
  if (calendarDaySchema.safeParse(value).success) {
    return value;
  }
  if (!/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/u.test(value)) {
    throw new Error("A timed event needs an explicit timezone offset");
  }
  return calendarDay(new Date(value));
}

function jsonLdNodes(html: string): JsonValue[] {
  const roots: JsonValue[] = [];
  const scripts = html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu);
  for (const script of scripts) {
    if (!/\btype\s*=\s*["']application\/ld\+json["']/iu.test(script[1] ?? "")) {
      continue;
    }
    roots.push(jsonValueSchema.parse(JSON.parse(script[2] ?? "null")));
    if (roots.length > 100) {
      throw new Error("Too many structured-data scripts");
    }
  }
  const nodes: JsonValue[] = [];
  const queue = roots.map((value) => ({ value, depth: 0 }));
  while (queue.length) {
    const item = queue.shift();
    if (!item) {
      break;
    }
    if (item.depth > 8 || nodes.length > 2000) {
      throw new Error("Structured-data traversal exceeded its bound");
    }
    nodes.push(item.value);
    const array = z.array(jsonValueSchema).safeParse(item.value);
    if (array.success) {
      queue.push(
        ...array.data.map((value) => ({ value, depth: item.depth + 1 })),
      );
      continue;
    }
    const graph = graphNodeSchema.safeParse(item.value);
    if (graph.success) {
      const children = [
        ...(graph.data["@graph"] ?? []),
        ...(graph.data.itemListElement ?? []),
        ...(graph.data.subEvent ?? []),
      ];
      if (graph.data.item !== undefined) {
        children.push(graph.data.item);
      }
      queue.push(
        ...children.map((value) => ({ value, depth: item.depth + 1 })),
      );
    }
  }
  return nodes;
}

export function parseEventSource(
  config: EventCollectorConfig,
  text: string,
  observedAt: string,
): EventCollectionResult {
  const parsedConfig = eventCollectorConfigSchema.parse(config);
  z.string().datetime().parse(observedAt);
  if (Buffer.byteLength(text, "utf8") > 2_000_000) {
    throw new Error("Source document is too large");
  }
  const events: EventCollectionResult["events"][number][] = [];
  const errors: string[] = [];
  let complete = false;
  if (parsedConfig.format === "buffalo-events-v1") {
    const feed = partnerFeedSchema.parse(JSON.parse(text));
    complete = feed.complete;
    for (const item of feed.events) {
      const url = normalizeSafeUrl(item.url);
      if (!url) {
        errors.push("An event had an unsafe canonical URL");
        continue;
      }
      const dates = [...new Set(item.dates)].sort();
      events.push({
        externalId: item.id,
        record: collectedEventSchema.parse({
          id: eventId(config.id, item.id),
          name: item.name,
          eventFamily: config.organization,
          type: "community",
          status: item.status,
          dateOrCadence: dates.join(", "),
          host: item.organizer,
          venue: item.venue,
          audience: item.audience,
          sourceUrl: url,
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
          startDate: dates[0],
          isRecurring: dates.length > 1,
          sourceObservedAt: observedAt,
          sourceSeriesId: item.seriesId ?? eventId(config.id, item.id),
          collectorSourceUrl: config.url,
        }),
      });
    }
  } else {
    for (const raw of jsonLdNodes(text)) {
      const parsed = eventNodeSchema.safeParse(raw);
      if (!parsed.success) {
        continue;
      }
      const item = parsed.data;
      const types = z.array(z.string()).safeParse(item["@type"]);
      const typeNames = types.success
        ? types.data
        : [z.string().parse(item["@type"])];
      if (!typeNames.some((type) => /(?:^|\/)\w*Event$/u.test(type))) {
        continue;
      }
      try {
        const url = normalizeSafeUrl(item.url ?? item["@id"] ?? config.url, {
          baseUrl: config.url,
        });
        if (!url) {
          throw new Error("Event URL is unsafe");
        }
        const date = calendarDateFromSource(item.startDate);
        const organizer = entitySchema.safeParse(item.organizer);
        const organizers = z.array(entitySchema).safeParse(item.organizer);
        const namedOrganizer = z.string().safeParse(item.organizer);
        const host = organizer.success
          ? organizer.data.name
          : organizers.success
            ? organizers.data[0]?.name
            : namedOrganizer.success
              ? namedOrganizer.data
              : null;
        const location = entitySchema.safeParse(item.location);
        const namedLocation = z.string().safeParse(item.location);
        const externalId = item.identifier ?? item["@id"] ?? url;
        const id = eventId(config.id, externalId);
        events.push({
          externalId,
          record: collectedEventSchema.parse({
            id,
            name: item.name,
            eventFamily: config.organization,
            type: "community",
            status: /Cancelled/iu.test(item.eventStatus ?? "")
              ? "cancelled"
              : /Postponed/iu.test(item.eventStatus ?? "")
                ? "postponed"
                : "scheduled",
            dateOrCadence: date,
            host: host ?? config.organization,
            venue: location.success
              ? (location.data.name ?? "Location not listed")
              : namedLocation.success
                ? namedLocation.data
                : "Location not listed",
            audience: "",
            sourceUrl: url,
            imagePath: null,
            imageAlt: null,
            imageSourceUrl: null,
            startDate: date,
            isRecurring: false,
            sourceObservedAt: observedAt,
            sourceSeriesId:
              item.superEvent?.["@id"] ?? item.superEvent?.url ?? id,
            collectorSourceUrl: config.url,
          }),
        });
      } catch (error) {
        errors.push(
          error instanceof Error
            ? error.message.slice(0, 500)
            : "Invalid structured Event",
        );
      }
    }
    if (events.length === 0) {
      errors.push("No supported, explicitly dated Event nodes were found");
    }
  }
  const ids = new Set<string>();
  const unique: EventCollectionResult["events"][number][] = [];
  for (const event of events) {
    if (ids.has(event.record.id)) {
      errors.push("Duplicate source identity requires review");
      continue;
    }
    ids.add(event.record.id);
    unique.push(event);
  }
  if (complete && unique.length === 0 && !config.allowEmptyComplete) {
    errors.push("Empty complete inventory is not approved for removals");
  }
  return {
    config,
    observedAt,
    events: unique,
    complete: complete && errors.length === 0,
    errors: errors.slice(0, 100),
  };
}

export async function collectEventSource(
  config: EventCollectorConfig,
  now: Date,
  fetcher: CollectorFetcher = (url, init) =>
    fetch(url, { ...init, redirect: "error" }),
): Promise<EventCollectionResult> {
  eventCollectorConfigSchema.parse(config);
  if (!config.enabled) {
    throw new Error("This source has not been activated");
  }
  const observedAt = now.toISOString();
  try {
    const response = await fetchTextWithStatus(config.url, {
      ...hostPolicyForUrl(config.url),
      fetcher,
      timeoutMs: 15_000,
      maxResponseBytes: 2_000_000,
    });
    return parseEventSource(config, response.text, observedAt);
  } catch (error) {
    return {
      config,
      observedAt,
      complete: false,
      events: [],
      errors: [
        error instanceof Error
          ? error.message.slice(0, 500)
          : "Event source failed",
      ],
    };
  }
}
