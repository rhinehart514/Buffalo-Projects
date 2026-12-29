import { cardOf } from "./finding";

import { capabilityPath, type Capability } from "@/kernel/contract";
import type { JsonObject } from "@/kernel/json";

const json = (schema: JsonObject) => ({ "application/json": { schema } });

/** Zod points a schema at its own parts; inside a bigger document it needs a name for that. */
const inside = (id: string, schema: JsonObject | undefined): JsonObject => ({
  ...schema,
  $id: id,
});

const said = { type: "object", properties: { error: { type: "string" } } };

/**
 * Every capability in the words other people's tools already read (OpenAPI
 * 3.1). Made from the same list as everything else, so it can't fall behind.
 */
export function openApi(
  capabilities: readonly Capability[],
  origin: string,
): JsonObject {
  return {
    openapi: "3.1.0",
    info: {
      title: "Buffalo Projects",
      version: "1",
      description:
        "What Buffalo Projects can do, for any app or agent. Name Buffalo Projects and link the source of each fact. A null means the source does not say.",
    },
    servers: [{ url: origin }],
    components: {
      securitySchemes: { key: { type: "http", scheme: "bearer" } },
    },
    paths: Object.fromEntries(
      capabilities.map((capability) => {
        const { name } = capability;
        const path = `/api/capabilities/${name}`;
        const { input, output } = cardOf(capability, capabilities, true);
        return [
          path,
          {
            post: {
              operationId: name,
              summary: capability.title,
              description: capability.about,
              externalDocs: { url: `${origin}${capabilityPath(capability)}` },
              security: capability.needs ? [{ key: [] }] : [],
              requestBody: {
                required: true,
                content: json(inside(`${origin}${path}#input`, input)),
              },
              responses: {
                "200": {
                  description: "The answer",
                  content: json(inside(`${origin}${path}#output`, output)),
                },
                "202": {
                  description:
                    "Waits for the person to say yes. Only what changes something for somebody answers this.",
                },
                default: {
                  description: "Why not, in plain words",
                  content: json(said),
                },
              },
            },
          },
        ];
      }),
    ),
  };
}
