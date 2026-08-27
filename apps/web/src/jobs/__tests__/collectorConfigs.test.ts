import { describe, expect, it } from "vitest";

import {
  AUTOMATED_COLLECTOR_CONFIGS,
  JOB_COLLECTOR_CONFIGS,
} from "../collectorConfigs";

describe("runtime job collector selection", () => {
  it("runs only adapters that can prove a complete source inventory", () => {
    expect(
      JOB_COLLECTOR_CONFIGS.some((config) => config.adapter === "jsonld"),
    ).toBe(true);
    expect(AUTOMATED_COLLECTOR_CONFIGS.length).toBeGreaterThan(0);
    expect(
      AUTOMATED_COLLECTOR_CONFIGS.every(
        (config) => config.adapter !== "jsonld",
      ),
    ).toBe(true);
  });
});
