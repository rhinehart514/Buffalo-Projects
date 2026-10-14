import { describe, expect, it, vi } from "vitest";

const { permanentRedirect } = vi.hoisted(() => ({
  permanentRedirect: vi.fn(),
}));
vi.mock("next/navigation", () => ({ permanentRedirect }));

import OpenHousePage from "../page";

describe("October 13 open house", () => {
  it("sends the past open house to the weekly cohort night", () => {
    OpenHousePage();
    expect(permanentRedirect).toHaveBeenCalledWith("/cohorts/october-13");
  });
});
