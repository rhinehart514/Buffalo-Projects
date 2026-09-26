import { describe, expect, it } from "vitest";
import { z } from "zod";

import { GET, generateStaticParams } from "./route";

import { getPublicEvents } from "@/events/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { isPublishableActive, toPublicJob } from "@/jobs/searchHelpers";

async function getSchema(name: string) {
  return GET(new Request(`https://buffaloprojects.com/schemas/${name}`), {
    params: Promise.resolve({ name }),
  });
}

describe("/schemas/[name]", () => {
  it("prerenders every registered schema", () => {
    expect(generateStaticParams()).toEqual([
      { name: "event.json" },
      { name: "job.json" },
    ]);
  });

  it("serves the published event contract as JSON Schema", async () => {
    const response = await getSchema("event.json");
    const schema = z
      .object({
        $schema: z.string(),
        $id: z.string(),
        title: z.string(),
        type: z.string(),
        required: z.array(z.string()),
        additionalProperties: z.boolean().optional(),
        properties: z.record(
          z.string(),
          z.object({ description: z.string().optional() }),
        ),
      })
      .parse(await response.json());

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/schema+json",
    );
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
    expect(schema.$id).toBe("https://buffaloprojects.com/schemas/event.json");
    expect(schema.title).toBe("Buffalo Projects published event");
    expect(schema.type).toBe("object");
    expect(schema.required).toEqual(
      expect.arrayContaining([
        "id",
        "name",
        "dateOrCadence",
        "host",
        "sourceUrl",
        "checkedAt",
        "occurrenceDates",
        "source",
        "organization",
        "place",
      ]),
    );
    expect(schema.properties["dateOrCadence"]?.description).toContain(
      "never a derived date",
    );
    // Open objects let fields be added without breaking strict validators.
    expect(schema.additionalProperties).toBeUndefined();
  });

  it("accepts every live published event and rejects a broken one", async () => {
    const validator = z.fromJSONSchema(
      await (await getSchema("event.json")).json(),
    );

    expect(getPublicEvents().length).toBeGreaterThan(0);
    for (const event of getPublicEvents()) {
      expect(validator.safeParse(event).success).toBe(true);
    }
    expect(
      validator.safeParse({ ...getPublicEvents()[0], sourceUrl: "not a url" })
        .success,
    ).toBe(false);
    expect(
      validator.safeParse({
        ...getPublicEvents()[0],
        occurrenceDates: ["soon"],
      }).success,
    ).toBe(false);
  });

  it("serves the job contract, accepting every live public job", async () => {
    const schema = z
      .object({
        $id: z.string(),
        title: z.string(),
        required: z.array(z.string()),
        additionalProperties: z.unknown().optional(),
      })
      .passthrough()
      .parse(await (await getSchema("job.json")).json());
    expect(schema["$id"]).toBe("https://buffaloprojects.com/schemas/job.json");
    expect(schema["title"]).toBe("Buffalo Projects published job");
    expect(schema.required).toEqual(
      expect.arrayContaining(["id", "title", "applicationUrl", "facts"]),
    );
    expect(schema.additionalProperties).toBeUndefined();

    const validator = z.fromJSONSchema(schema);
    const now = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const jobs = PUBLISHED_JOBS_SNAPSHOT.jobs
      .filter((job) => isPublishableActive(job, now))
      .map((job) =>
        toPublicJob(
          job,
          job.source.verifiedAt ?? PUBLISHED_JOBS_SNAPSHOT.generatedAt,
        ),
      );
    expect(jobs.length).toBeGreaterThan(100);
    for (const job of jobs) {
      expect(validator.safeParse(job).success).toBe(true);
    }
    expect(
      validator.safeParse({ ...jobs[0], opportunityKind: "gig" }).success,
    ).toBe(false);
  });

  it("returns 404 for an unknown schema", async () => {
    const response = await getSchema("constructor");

    expect(response.status).toBe(404);
  });
});
