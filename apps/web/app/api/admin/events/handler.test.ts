import { describe, expect, it } from "vitest";

import {
  emptyRecordFormValues,
  recordFormFields,
  recordFromFormValues,
} from "@/events/recordForm";
import { createEventSourceStore } from "@/events/sourceStore";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { createAdminEventHandlers } from "./handler";

const fields = recordFormFields();
/** Exactly what the browser form sends. */
const formBody = (overrides: Record<string, string | boolean> = {}) =>
  recordFromFormValues(
    {
      ...emptyRecordFormValues(fields),
      id: "pitch-night-2026-10-14",
      name: "Pitch Night",
      eventFamily: "Buffalo Pitch Night",
      status: "upcoming",
      dateOrCadence: "2026-10-14 6:00 PM to 8:00 PM",
      host: "43North",
      sourceUrl: "https://example.org/pitch",
      startDate: "2026-10-14",
      ...overrides,
    },
    fields,
  );

function harness(admin: { uid: string } | null = { uid: "admin-1" }) {
  const store = createEventSourceStore(createFirestoreFixture().db);
  const handlers = createAdminEventHandlers({
    authenticate: async () => admin,
    store,
    publishedIds: () => new Set(["published-csv-row"]),
    now: () => new Date("2026-09-25T12:00:00Z"),
  });
  return { handlers, store };
}

function post(body: ReturnType<typeof formBody>): Request {
  return new Request("https://buffaloprojects.com/api/admin/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("admin event form API", () => {
  it("saves a valid form submission for the next refresh", async () => {
    const { handlers, store } = harness();
    const response = await handlers.save(post(formBody()));

    expect(response.status).toBe(200);
    expect(await store.listEventRecords()).toEqual([
      expect.objectContaining({
        id: "pitch-night-2026-10-14",
        feedId: null,
        startDate: "2026-10-14",
      }),
    ]);

    // Saving the same id again is an edit, not a collision.
    const edit = await handlers.save(post(formBody({ venue: "Seneca One" })));
    expect(edit.status).toBe(200);
    expect((await store.listEventRecords())[0]?.venue).toBe("Seneca One");

    const removed = await handlers.remove(
      new Request("https://x.test", { method: "DELETE" }),
      "pitch-night-2026-10-14",
    );
    expect(removed.status).toBe(200);
    expect(await store.listEventRecords()).toEqual([]);
  });

  it("returns the same field messages the form shows", async () => {
    const { handlers, store } = harness();
    const response = await handlers.save(
      post(formBody({ name: "", sourceUrl: "http://example.org" })),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({
      name: "Enter the event name",
      sourceUrl: "Use a full https:// link",
    });
    expect(await store.listEventRecords()).toEqual([]);
  });

  it("refuses an id another published event already uses", async () => {
    const { handlers } = harness();
    const response = await handlers.save(
      post(formBody({ id: "published-csv-row" })),
    );
    expect(response.status).toBe(409);
    expect((await response.json()).fieldErrors.id).toMatch(/already uses/);
  });

  it("is admin-only", async () => {
    const { handlers } = harness(null);
    expect((await handlers.save(post(formBody()))).status).toBe(401);
    expect((await handlers.list(new Request("https://x.test"))).status).toBe(
      401,
    );
  });
});
