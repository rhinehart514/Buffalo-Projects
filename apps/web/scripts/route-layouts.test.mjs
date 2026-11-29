import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LIBRARY_LAYOUTS, routeOf, layoutsOf } from "./route-layouts.mjs";

describe("route-layouts", () => {
  it("drops route groups and parallel slots from the path", () => {
    assert.equal(
      routeOf("/w/app", "/w/app/(public)/jobs/[slug]"),
      "/jobs/[slug]",
    );
    assert.equal(routeOf("/w/app", "/w/app"), "/");
  });

  it("reads which shapes a route renders from JSX, not from imports alone", () => {
    const found = layoutsOf([
      'import { PageShell } from "@/components/ui/PageShell";',
      "export default () => <DetailPage trail={[]} />;",
    ]);
    assert.deepEqual(found, { layouts: [], other: ["DetailPage"] });
  });

  it("names a Library layout once its component is registered", () => {
    LIBRARY_LAYOUTS.Focus = "FocusPage";
    try {
      assert.deepEqual(layoutsOf(["<FocusPage>"]).layouts, ["Focus"]);
    } finally {
      LIBRARY_LAYOUTS.Focus = null;
    }
  });
});
