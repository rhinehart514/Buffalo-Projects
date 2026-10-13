import { describe, expect, it, vi } from "vitest";

import {
  refreshBuilderSkillsAfterWorkChange,
  scheduleSkillRefresh,
} from "../server";

describe("skill ledger refresh after a WorkEntry change", () => {
  it("refreshes the changed Builder's ledger", async () => {
    const service = { refreshBuilderSkills: vi.fn(async () => undefined) };
    await refreshBuilderSkillsAfterWorkChange("builder-1", service);
    expect(service.refreshBuilderSkills).toHaveBeenCalledWith("builder-1");
  });

  it("never fails the write that triggered it", async () => {
    const service = {
      refreshBuilderSkills: vi.fn(async () => {
        throw new Error("ledger unavailable");
      }),
    };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await expect(
      refreshBuilderSkillsAfterWorkChange("builder-1", service),
    ).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("runs immediately outside a request scope", async () => {
    const service = { refreshBuilderSkills: vi.fn(async () => undefined) };
    scheduleSkillRefresh("builder-2", service);
    await vi.waitFor(() =>
      expect(service.refreshBuilderSkills).toHaveBeenCalledWith("builder-2"),
    );
  });
});
