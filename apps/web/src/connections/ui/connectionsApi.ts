"use client";

// What the browser asks of /api/builder/connections. Responses are parsed, so
// a server that sends something else fails here and not in a component.

import {
  columnSharingSchema,
  connectionViewSchema,
  type ColumnSharing,
  type ConnectionMapping,
  type ConnectionProvider,
  type ConnectionView,
} from "@buffalo/schema";
import { z } from "zod";

import { clientRequest } from "@/lib/http/clientRequest";

const listSchema = z.object({
  connections: z.array(connectionViewSchema),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      liveUrl: z.string().nullable(),
    }),
  ),
  github: z.object({ login: z.string(), source: z.string() }).nullable(),
  sharedColumns: z.array(z.string()),
});
export type ConnectionsList = z.infer<typeof listSchema>;
export type MyProject = ConnectionsList["projects"][number];

const oneSchema = z.object({ connection: connectionViewSchema.nullable() });
const readSchema = z.object({
  outcome: z.union([
    z.object({
      ok: z.literal(true),
      count: z.number(),
      notes: z.array(z.string()),
    }),
    z.object({ ok: z.literal(false), why: z.string() }),
  ]),
  connection: connectionViewSchema.nullable(),
});
const targetsSchema = z.object({
  targets: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      suggested: z.string().nullable(),
    }),
  ),
});
const sharedSchema = z.object({ shared: z.array(z.string()) });

type RequestBody =
  | {
      provider: ConnectionProvider;
      secret: string;
      teamId?: string | undefined;
    }
  | { mappings: ConnectionMapping[] }
  | { key: string; sharing: ColumnSharing };

const json = (method: string, body: RequestBody) => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const connectionsApi = {
  async list(): Promise<ConnectionsList> {
    return listSchema.parse(
      await clientRequest<unknown>("/api/builder/connections", {
        cache: "no-store",
      }),
    );
  },
  async connect(input: {
    provider: ConnectionProvider;
    secret: string;
    teamId?: string | undefined;
  }): Promise<ConnectionView> {
    const { connection } = oneSchema.parse(
      await clientRequest<unknown>(
        "/api/builder/connections",
        json("POST", input),
      ),
    );
    if (!connection) {
      throw new Error("It could not be connected");
    }
    return connection;
  },
  async map(
    id: string,
    mappings: ConnectionMapping[],
  ): Promise<ConnectionView> {
    const { connection } = oneSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/connections/${encodeURIComponent(id)}`,
        json("PATCH", { mappings }),
      ),
    );
    if (!connection) {
      throw new Error("It could not be saved");
    }
    return connection;
  },
  async read(id: string) {
    return readSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/connections/${encodeURIComponent(id)}/read`,
        { method: "POST" },
      ),
    );
  },
  async targets(id: string) {
    return targetsSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/connections/${encodeURIComponent(id)}/targets`,
        { cache: "no-store" },
      ),
    ).targets;
  },
  async disconnect(id: string): Promise<void> {
    await clientRequest<unknown>(
      `/api/builder/connections/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  },
  async sharedColumns(): Promise<string[]> {
    return sharedSchema.parse(
      await clientRequest<unknown>("/api/builder/connections/columns", {
        cache: "no-store",
      }),
    ).shared;
  },
  async shareColumn(key: string, sharing: ColumnSharing): Promise<void> {
    columnSharingSchema.parse(sharing);
    await clientRequest<unknown>(
      "/api/builder/connections/columns",
      json("PUT", { key, sharing }),
    );
  },
};
