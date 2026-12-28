import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  doublesTitle,
  EXEMPT,
  INTENDED_LAYOUTS,
  LIBRARY_LAYOUTS,
  layoutsOf,
  onIntended,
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
      'import { FormPage } from "@/components/patterns/FormPage";',
      "export default () => <IndexPage crumbs={[]} />;",
    ]);
    assert.deepEqual(found, { layouts: ["Index"], read: true });
  });

  it("ignores a layout named only in a comment or a string", () => {
    const found = layoutsOf([
      '// renders <IndexPage> one day\nconst note = "<FormPage />";\n/* <DetailPage> */',
    ]);
    assert.deepEqual(found.layouts, []);
  });

  it("counts a Read route only when its DetailPage has no side rail", () => {
    const withSide = layoutsOf([
      "<DetailPage title={t} side={<Facts a={x > 1} />}>{body}</DetailPage>",
    ]);
    assert.equal(onIntended(withSide, "Read"), false);
    assert.equal(onIntended(withSide, "Detail"), true);
    const without = layoutsOf([
      "<DetailPage title={t} trail={[{ label: side }]}>{body}</DetailPage>",
    ]);
    assert.equal(onIntended(without, "Read"), true);
  });

  it("reads DetailPage as the Detail layout and ReadPage as Read", () => {
    assert.deepEqual(layoutsOf(["<DetailPage trail={[]} />"]).layouts, [
      "Detail",
    ]);
    const reading = layoutsOf(["<ReadPage title={t}>{body}</ReadPage>"]);
    assert.deepEqual(reading.layouts, ["Read"]);
    assert.equal(onIntended(reading, "Read"), true);
  });

  it("names a Library layout once its component is registered", () => {
    const before = LIBRARY_LAYOUTS.Workspace;
    LIBRARY_LAYOUTS.Workspace = "WorkspaceLayout";
    try {
      assert.deepEqual(layoutsOf(["<WorkspaceLayout>"]).layouts, ["Workspace"]);
    } finally {
      LIBRARY_LAYOUTS.Workspace = before;
    }
  });

  it("counts a route done only on the layout it is meant to become", () => {
    const on = (layouts) => ({ layouts, read: true });
    assert.equal(onIntended(on(["Detail"]), "Read"), true);
    assert.equal(onIntended(on(["Index"]), "Read"), false);
    assert.equal(onIntended(on(["Form"]), "Form"), true);
    assert.equal(onIntended(on([]), "Home"), false);
  });

  it("fails a page on a titled layout that renders its own <h1>", () => {
    const page =
      "export default () => <FormPage><h1 className={s.title}>Settings</h1></FormPage>;";
    for (const layout of ["Index", "Detail", "Read", "Form"]) {
      assert.equal(doublesTitle({ layouts: [layout] }, page), true, layout);
    }
  });

  it("passes a page that hands its title to the layout", () => {
    const passes = [
      '<FormPage title="Settings">{form}</FormPage>',
      "<DetailPage><DetailHead title={name} /></DetailPage>",
      '// was <h1>Settings</h1>\nconst note = "<h1>";\n<IndexPage title="Jobs" />',
      "<h2>Section</h2><header1 />",
    ];
    for (const page of passes) {
      assert.equal(doublesTitle({ layouts: ["Form"] }, page), false, page);
    }
    // A route not on a titled layout yet may still render its own title.
    assert.equal(doublesTitle({ layouts: [] }, "<h1>Home</h1>"), false);
  });

  it("has home, the four layouts, and Read as Detail without its rail", () => {
    assert.deepEqual(Object.keys(LIBRARY_LAYOUTS), [
      "Home",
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

  it("reads a route through its own not-found boundary, never the app-wide one", () => {
    const byRoute = new Map(routesIn(APP).map((row) => [row.route, row.files]));
    const owner = byRoute.get("/b/[handle]/[project]") ?? [];
    assert.ok(
      owner.some((file) => file.endsWith("b/[handle]/not-found.tsx")),
      "a page that always 404s renders through its not-found boundary",
    );
    const appWide = path.join(APP, "not-found.tsx");
    for (const files of byRoute.values()) {
      assert.ok(!files.includes(appWide));
    }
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
