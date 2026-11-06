import { describe, expect, it } from "vitest";

import {
  AdminEventRecordSchema,
  emptyRecordFormValues,
  recordFormErrors,
  recordFormFields,
  recordFormValues,
  recordFromFormValues,
} from "./recordForm";

const fields = recordFormFields();
const field = (name: string) => fields.find((item) => item.name === name);

describe("admin event form derived from EventSourceRecordSchema", () => {
  it("derives fields, labels, kinds, and required markers from the schema", () => {
    expect(fields.map((item) => item.name)).toEqual([
      "id",
      "name",
      "eventFamily",
      "type",
      "status",
      "dateOrCadence",
      "host",
      "venue",
      "audience",
      "sourceUrl",
      "startDate",
      "isRecurring",
    ]);
    expect(field("name")).toEqual({
      name: "name",
      label: "Event name",
      description: null,
      kind: "text",
      required: true,
      nullable: false,
    });
    expect(field("sourceUrl")).toMatchObject({ kind: "url", required: true });
    expect(field("startDate")).toMatchObject({
      label: "Start date",
      kind: "date",
      required: false,
      nullable: true,
    });
    expect(field("isRecurring")).toMatchObject({
      kind: "checkbox",
      required: false,
    });
    expect(field("venue")).toMatchObject({ required: false, nullable: false });
    expect(field("id")?.description).toMatch(/\/events\/<id>/);
  });

  it("round-trips a record and stores empty nullable fields as null", () => {
    const values = {
      ...emptyRecordFormValues(fields),
      id: "pitch-night-2026-10-14",
      name: " Pitch Night ",
      eventFamily: "Buffalo Pitch Night",
      status: "upcoming",
      dateOrCadence: "2026-10-14 6:00 PM to 8:00 PM",
      host: "43North",
      sourceUrl: "https://example.org/pitch",
    };
    const record = AdminEventRecordSchema.parse(
      recordFromFormValues(values, fields),
    );

    expect(record).toMatchObject({
      name: "Pitch Night",
      startDate: null,
      feedId: null,
      imagePath: null,
      isRecurring: false,
    });
    expect(recordFormValues(record, fields)).toMatchObject({
      name: "Pitch Night",
      startDate: "",
    });
  });

  it("reports the schema's own messages per field", () => {
    const result = AdminEventRecordSchema.safeParse(
      recordFromFormValues(
        {
          ...emptyRecordFormValues(fields),
          id: "Bad Id",
          sourceUrl: "http://example.org",
          startDate: "2026-02-30",
        },
        fields,
      ),
    );

    expect(result.success).toBe(false);
    expect(recordFormErrors(result.error!)).toMatchObject({
      id: "Use lowercase letters, numbers, and dashes",
      name: "Enter the event name",
      host: "Enter who hosts the event",
      sourceUrl: "Use a full https:// link",
      startDate: "Use a real date (YYYY-MM-DD)",
    });
  });

  it.each([
    { feedId: "luma-43north" },
    { sourceImageUrl: "https://example.org/poster.jpg" },
    { ticketUrl: "https://example.org/tickets" },
  ])("refuses collector fields an admin event cannot own: %o", (overrides) => {
    const result = AdminEventRecordSchema.safeParse({
      ...recordFromFormValues(
        {
          ...emptyRecordFormValues(fields),
          id: "x",
          name: "X",
          eventFamily: "X",
          host: "X",
          sourceUrl: "https://example.org",
        },
        fields,
      ),
      ...overrides,
    });

    expect(result.success).toBe(false);
    expect(recordFormErrors(result.error!).form).toBe(
      "Admin events cannot set a feed or an image",
    );
  });
});
