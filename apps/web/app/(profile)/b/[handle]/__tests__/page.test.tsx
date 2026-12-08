import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  projectPage,
  visitorPage,
} from "@/profile/public/record/__tests__/fixtures";
import { NextRouterFrame } from "@/test/NextRouterFrame";
import type * as NextNavigation from "next/navigation";

const navigation = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  permanentRedirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- notFound and permanentRedirect throw framework signals the test reads by name
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof NextNavigation>()),
  ...navigation,
}));

const { createBuilderPages } = await import("@/profile/public/builderPage");

function pages(
  builder: Awaited<
    ReturnType<Parameters<typeof createBuilderPages>[0]["builder"]>
  >,
  project: Awaited<
    ReturnType<Parameters<typeof createBuilderPages>[0]["project"]>
  > = null,
) {
  return createBuilderPages({
    builder: vi.fn(async () => builder),
    project: vi.fn(async () => project),
  });
}

const params = <T,>(value: T) => ({ params: Promise.resolve(value) });

describe("/b/[handle]", () => {
  it("renders a public builder's page for a visitor, with a Person in JSON-LD", async () => {
    const page = pages(visitorPage);
    const { container } = render(
      <NextRouterFrame pathname="/b/ada">
        {await page.BuilderRoute(params({ handle: "ada" }))}
      </NextRouterFrame>,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Ada Okafor" }),
    ).toBeVisible();
    const jsonLd = container.querySelector(
      'script[type="application/ld+json"]',
    );
    expect(jsonLd?.textContent).toContain('"@type":"Person"');
  });

  it("is a 404 when nobody may see it, with noindex metadata", async () => {
    const page = pages(null);
    await expect(
      page.BuilderRoute(params({ handle: "nobody" })),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(
      (await page.builderMetadata(params({ handle: "nobody" }))).robots,
    ).toEqual({ index: false, follow: false });
  });

  it("follows a retired handle to its owner's new page", async () => {
    const page = pages({ movedTo: "ada-new" });
    await expect(page.BuilderRoute(params({ handle: "ada" }))).rejects.toThrow(
      "REDIRECT /b/ada-new",
    );
  });
});

describe("/b/[handle]/[project]", () => {
  it("renders a public project with its lines and a SoftwareSourceCode node", async () => {
    const page = pages(visitorPage, projectPage(false));
    const { container } = render(
      <NextRouterFrame pathname="/b/ada/truckmap">
        {await page.ProjectRoute(
          params({ handle: "ada", project: "truckmap" }),
        )}
      </NextRouterFrame>,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "TruckMap" }),
    ).toBeVisible();
    expect(
      container.querySelector('script[type="application/ld+json"]')
        ?.textContent,
    ).toContain("SoftwareSourceCode");
  });

  it("is a 404 for a private or missing project", async () => {
    const page = pages(visitorPage, null);
    await expect(
      page.ProjectRoute(params({ handle: "ada", project: "ledger" })),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
