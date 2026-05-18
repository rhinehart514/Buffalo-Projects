import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function collectFiles(path: string): string[] {
  const absolute = join(ROOT, path);
  if (!existsSync(absolute)) {
    return [];
  }

  const stat = statSync(absolute);
  if (stat.isFile()) {
    return /\.(tsx?|jsx?)$/.test(absolute) && !absolute.endsWith(".test.ts")
      ? [absolute]
      : [];
  }

  return readdirSync(absolute).flatMap((entry) => {
    const nextPath = join(path, entry);
    const nextAbsolute = join(ROOT, nextPath);
    if (statSync(nextAbsolute).isDirectory()) {
      if (entry === "edit" || entry === "__tests__") {
        return [];
      }
      return collectFiles(nextPath);
    }
    return /\.(tsx?|jsx?)$/.test(entry) && !entry.endsWith(".test.ts")
      ? [nextAbsolute]
      : [];
  });
}

function readSource(file: string) {
  return readFileSync(file, "utf8");
}

function relativeFile(file: string) {
  return relative(ROOT, file);
}

describe("Buffalo surface grammar", () => {
  it("keeps decorative entrance motion out of focused primitive and public proof surfaces", () => {
    const files = [
      ...collectFiles("src/components/ui-next"),
      ...collectFiles("src/components/design-system"),
      ...collectFiles("app/(authenticated)"),
      ...collectFiles("app/(operator)"),
      ...collectFiles("app/(public)/b/[handle]/components"),
      ...collectFiles("app/(public)/b/[handle]/[project]"),
      ...collectFiles("app/(public)/b/[handle]/page.tsx"),
      ...collectFiles("app/(public)/b/[handle]/loading.tsx"),
    ];
    const forbidden = [
      "whileInView",
      "useInView",
      "staggerContainerInView",
      "staggerItemInView",
    ];

    const violations = files.flatMap((file) => {
      const source = readSource(file);
      return forbidden
        .filter((pattern) => source.includes(pattern))
        .map((pattern) => `${relativeFile(file)} contains ${pattern}`);
    });

    expect(violations).toEqual([]);
  });

  it("keeps the design-system showcase from teaching decorative nested mini-panels", () => {
    const showcase = readSource(
      join(ROOT, "src/components/design-system/RedesignShowcase.tsx"),
    );
    const forbidden = [
      "rounded-panel border border-glass-border bg-surface-elevated p-3",
      "rounded-panel border border-glass-border bg-background p-3",
      "rounded-panel border border-glass-border bg-background p-2",
    ];

    const violations = forbidden.filter((pattern) =>
      showcase.includes(pattern),
    );

    expect(violations).toEqual([]);
  });

  it("keeps ordinary glass/backdrop treatments out of public proof route surfaces", () => {
    const files = [
      ...collectFiles("app/(public)/b/[handle]/components"),
      ...collectFiles("app/(public)/b/[handle]/[project]"),
      ...collectFiles("app/(public)/b/[handle]/page.tsx"),
      ...collectFiles("app/(public)/b/[handle]/loading.tsx"),
    ];
    const forbidden = [
      "bg-glass-fill p-",
      "bg-glass-fill px-",
      "bg-glass-fill-elevated p-",
      "bg-glass-fill-elevated px-",
      "backdrop-blur-surface",
    ];

    const violations = files.flatMap((file) => {
      const source = readSource(file);
      return forbidden
        .filter((pattern) => source.includes(pattern))
        .map((pattern) => `${relativeFile(file)} contains ${pattern}`);
    });

    expect(violations).toEqual([]);
  });

  it("keeps settings repeated controls row-based instead of nested panel surfaces", () => {
    const settings = readSource(
      join(ROOT, "app/(authenticated)/app/settings/page.tsx"),
    );

    expect(settings).toContain("function SettingsRow");
    expect(settings).not.toContain('<Surface variant="panel" radius="md"');
  });

  it("keeps project creation preview details flattened inside one object", () => {
    const createProject = readSource(
      join(ROOT, "app/(authenticated)/app/projects/new/page.tsx"),
    );

    expect(createProject).toContain("Generated project preview");
    expect(createProject).not.toContain(
      '<Surface variant="solid" radius="sm" padding="sm">',
    );
    expect(createProject).not.toContain("bg-white/10");
    expect(createProject).not.toContain("border-glass-border bg-glass-fill");
    expect(createProject).toContain(
      "md:grid md:grid-cols-3 md:divide-x md:divide-y-0",
    );
    expect(createProject).toContain(
      "md:grid md:grid-cols-5 md:divide-x md:divide-y-0",
    );
  });
});
