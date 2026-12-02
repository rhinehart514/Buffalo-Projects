import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { EXCLUDED_MARK_SITES, ORGANIZATION_MARKS } from "./organizationMarks";

import {
  EMPLOYER_OPT_OUTS,
  isEmployerNameOptedOut,
} from "@/jobs/employerOptOuts";
import { organizationMark } from "@/organizations/marks";

const PUBLIC = join(__dirname, "..", "..", "public");
const KINDS = new Set([
  "jsonld-logo",
  "apple-touch-icon",
  "svg-icon",
  "large-icon",
  "manifest-icon",
  "page-logo",
]);

describe("ORGANIZATION_MARKS", () => {
  it("holds well-formed entries that point at files we serve", () => {
    for (const [name, mark] of Object.entries(ORGANIZATION_MARKS)) {
      expect(name.trim(), name).toBe(name);
      expect(mark.file, name).toMatch(
        /^\/marks\/[a-z0-9-]+\.(?:svg|webp|png)$/u,
      );
      expect(existsSync(join(PUBLIC, mark.file)), mark.file).toBe(true);
      expect(new URL(mark.sourceUrl).protocol, name).toBe("https:");
      expect(new URL(mark.imageUrl).protocol, name).toMatch(/^https?:$/u);
      expect(KINDS.has(mark.kind), name).toBe(true);
      expect(mark.fetchedAt, name).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    }
  });

  it("serves no file the manifest does not name, and none from an excluded site", () => {
    const named = new Set(
      Object.values(ORGANIZATION_MARKS).map((mark) => mark.file),
    );
    const files = readdirSync(join(PUBLIC, "marks"));
    for (const file of files) {
      expect(named.has(`/marks/${file}`), file).toBe(true);
      expect(
        Object.hasOwn(EXCLUDED_MARK_SITES, file.replace(/\.[a-z]+$/u, "")),
        file,
      ).toBe(false);
    }
  });

  it("keeps each SVG small and free of scripts, handlers and outside references", () => {
    for (const mark of Object.values(ORGANIZATION_MARKS)) {
      const path = join(PUBLIC, mark.file);
      expect(statSync(path).size, mark.file).toBeLessThanOrEqual(64 * 1024);
      if (mark.file.endsWith(".svg")) {
        expect(readFileSync(path, "utf8"), mark.file).not.toMatch(
          /<script|<foreignObject|\son[a-z]+\s*=|javascript:|href\s*=\s*["']\s*(?:https?:|\/\/)/iu,
        );
      }
    }
  });

  it("never holds a mark for an employer who opted out", () => {
    expect(EMPLOYER_OPT_OUTS.length).toBeGreaterThan(0);
    for (const name of Object.keys(ORGANIZATION_MARKS)) {
      expect(isEmployerNameOptedOut(name), name).toBe(false);
    }
    for (const optOut of EMPLOYER_OPT_OUTS) {
      expect(organizationMark(optOut.canonicalEmployer)).toBeNull();
    }
  });
});
