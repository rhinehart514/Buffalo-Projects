import { afterEach, expect, it, vi } from "vitest";

import { syncLiveEvents } from "./syncLiveEvents";
import { readEventContext } from "./readContext";

afterEach(() => vi.restoreAllMocks());
it("keeps the last available events when storage configuration or credentials fail", async () => {
  const before = await readEventContext();
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  await syncLiveEvents({ SNAPSHOT_SOURCE: "bundled" });
  await syncLiveEvents({ SNAPSHOT_SOURCE: "invalid" });
  await syncLiveEvents({
    SNAPSHOT_SOURCE: "storage",
    SNAPSHOT_BUCKET: "test.invalid",
    FIREBASE_SERVICE_ACCOUNT_BASE64: Buffer.from("{}").toString("base64"),
  });
  const after = await readEventContext();
  expect(after.events).toEqual(before.events);
  expect(errors.mock.calls.map((call) => call[0])).toEqual([
    "Live events: snapshot source misconfigured",
    "Live events: kept the records already served",
  ]);
});
