import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import color from "./source/color.tokens.json";
import instrument from "./source/instrument.tokens.json";

const SRC = join(__dirname, "..");

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return cssFiles(path);
    }
    return path.endsWith(".css") ? [path] : [];
  });
}

describe("one theme for the whole product", () => {
  // The Instrument once followed the OS while the lake shell stayed day, so a
  // dark OS got a dark card on a light page. The theme lives on data-theme.
  it("never themes a surface from the OS colour scheme", () => {
    const following = cssFiles(SRC).filter((path) =>
      readFileSync(path, "utf8").includes("prefers-color-scheme"),
    );
    expect(following.map((path) => path.slice(SRC.length + 1))).toEqual([]);
  });

  it("gives the builder surfaces the lake's one action blue", () => {
    expect(instrument.instrument.blue.$value).toBe("{foundation.primary}");
    const generated = readFileSync(
      join(__dirname, "profileInstrument.css"),
      "utf8",
    );
    const day = generated.slice(0, generated.indexOf("theme: night"));
    const fill = day.match(/--accent-fill: ([^;]+);/u)?.[1];
    expect(fill).toBe(color.foundation.primary.$value);
  });
});
