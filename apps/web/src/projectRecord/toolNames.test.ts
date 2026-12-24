// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";

import { agentToolNameSchema } from "@buffalo/schema";
import { expect, it } from "vitest";

it("tells an agent to call only tools it has", () => {
  const real = new Set<string>(agentToolNameSchema.options);
  const said = ["../projectRecord/", "../teams/", "../funding/"].flatMap(
    (folder) => {
      const root = new URL(folder, import.meta.url);
      return readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((file) => /\.tsx?$/u.test(file) && !file.includes(".test."))
        .flatMap((file) =>
          [
            ...readFileSync(new URL(file, root), "utf8").matchAll(
              /\bbuffalo\.[a-z_]+/gu,
            ),
          ].map(([name]) => ({ file: `${folder}${file}`, name })),
        );
    },
  );
  expect(said.length).toBeGreaterThan(20);
  expect(said.filter(({ name }) => !real.has(name))).toEqual([]);
});
