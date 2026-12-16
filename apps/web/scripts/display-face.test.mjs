import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import postcss from "postcss";

/*
 * Cal Sans draws its word space at 0.155em, and its tabular figures widen
 * that space to 0.6em. Below 15px its words run together ("EventsinBuffalo");
 * under the site's tabular-nums default they drift apart ("Breakfast  with
 * Champions"). Both shipped on 12/16. The UI drift audit checks that every
 * rule setting the face resets its figures and word space; this checks the
 * face is never set small, and tests/type-faces.next.spec.ts checks the
 * rendered pages.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(HERE, "..");
const SMALL = /--text-(body|control|meta|micro)\b/;
// The wordmark is a logo, set at 13 on purpose.
const WORDMARK = new Set([".brand"]);

function cssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" ? [] : cssFiles(full);
    }
    return entry.name.endsWith(".css") ? [full] : [];
  });
}

function displayRules() {
  const rules = [];
  for (const file of [
    ...cssFiles(path.join(WEB, "app")),
    ...cssFiles(path.join(WEB, "src")),
  ]) {
    postcss
      .parse(readFileSync(file, "utf8"))
      .walkDecls("font-family", (decl) => {
        if (!decl.value.includes("--font-display")) return;
        const rule = decl.parent;
        const value = (prop) =>
          rule.nodes.find((node) => node.type === "decl" && node.prop === prop)
            ?.value;
        rules.push({
          where: `${path.relative(WEB, file)}:${decl.source.start.line} ${rule.selector}`,
          selector: rule.selector,
          size: value("font-size"),
        });
      });
  }
  return rules;
}

describe("display face", () => {
  const rules = displayRules();

  it("finds the rules that set it", () => {
    assert.ok(rules.length > 10);
  });

  it("is never set below 15px", () => {
    const small = rules
      .filter((r) => !WORDMARK.has(r.selector) && r.size && SMALL.test(r.size))
      .map((r) => r.where);
    assert.deepEqual(
      small,
      [],
      "Cal Sans is for titles and numbers at 15px and above (DESIGN.md rule 7). Set these in the reading face: drop font-family: var(--font-display).",
    );
  });
});
