import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  EXEMPT,
  INTENDED_LAYOUTS,
  LIBRARY_LAYOUTS,
  layoutsOf,
  routeOf,
  routesIn,
} from "./route-layouts.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, "..", "app");
const read = (name) => JSON.parse(readFileSync(path.join(HERE, name), "utf8"));
const intended = read("route-layouts-intended.json");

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
      'import { DetailPage } from "@/components/patterns/Detail";',
      "export default () => <PageShell />;",
    ]);
    assert.deepEqual(found, { layouts: [], other: ["PageShell"] });
  });

  it("reads DetailPage as the Detail layout", () => {
    assert.deepEqual(layoutsOf(["<DetailPage trail={[]} />"]).layouts, [
      "Detail",
    ]);
  });

  it("names a Library layout once its component is registered", () => {
    LIBRARY_LAYOUTS.Form = "FormLayout";
    try {
      assert.deepEqual(layoutsOf(["<FormLayout>"]).layouts, ["Form"]);
    } finally {
      LIBRARY_LAYOUTS.Form = null;
    }
  });

  it("has the four layouts, and Read as Detail without its rail", () => {
    assert.deepEqual(Object.keys(LIBRARY_LAYOUTS), [
      "Index",
      "Detail",
      "Read",
      "Workspace",
      "Form",
    ]);
  });

  it("gives every route under app an intended layout, and no route that is gone", () => {
    const routes = routesIn(APP).map(({ route }) => route);
    const missing = routes.filter((route) => !(route in intended));
    assert.deepEqual(
      missing,
      [],
      "Pick a layout for each new route in scripts/route-layouts-intended.json",
    );
    const gone = Object.keys(intended).filter((r) => !routes.includes(r));
    assert.deepEqual(gone, [], "Remove routes that no longer exist");
  });

  it("names only known layouts as intended", () => {
    const unknown = Object.entries(intended).filter(
      ([, layout]) => !INTENDED_LAYOUTS.includes(layout),
    );
    assert.deepEqual(unknown, []);
  });

  it("exempts exactly the Special routes and keeps them out of the baseline", () => {
    const special = Object.entries(intended)
      .filter(([, layout]) => layout === "Special")
      .map(([route]) => route);
    assert.deepEqual([...EXEMPT].sort(), special.sort());
    const baseline = read("route-layouts-baseline.json").offLayout;
    assert.deepEqual(
      baseline.filter((route) => EXEMPT.includes(route)),
      [],
    );
  });
});
