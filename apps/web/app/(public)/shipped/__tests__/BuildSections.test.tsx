import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  BuildAreaJump,
  BuildSections,
  loadSection,
  type BuildAreaData,
} from "../BuildSections";

import { readBuildAreaParams } from "@/building/buildAreaParams";

const ask = {
  id: "ask1",
  revision: 1,
  title: "Someone to test the checkout",
  text: "Ten minutes on a phone, then tell me where you got stuck.",
  kind: "need" as const,
  expiresOn: "2026-11-30",
  status: "open" as const,
  resolution: null,
  updatedAt: "2026-10-20T12:00:00.000Z",
  url: "https://buffaloprojects.com/asks/ask1",
  responseUrl: "https://buffaloprojects.com/asks/ask1#respond",
};

function exhibit(id: string, title: string, scienceFair: boolean) {
  return {
    id,
    revision: 1,
    title,
    format: "Software",
    question: "Can a class review site stay honest?",
    before: "",
    now: "Reviews load for 40 courses.",
    learned: "",
    nextNeed: scienceFair ? "A second reviewer" : null,
    demoUrl: null,
    allowScienceFairDisplay: scienceFair,
    evidence: [],
    askUrl: null,
    approvedAt: "2026-10-20T12:00:00.000Z",
    url: `https://buffaloprojects.com/exhibits/${id}`,
  };
}

const output = {
  id: "out1",
  revision: 1,
  week: "2026-10-19",
  title: "Course export",
  result: "Students can download their reviews.",
  qualifiedOn: "2026-10-21",
  recordedAt: "2026-10-21T12:00:00.000Z",
  approvedAt: "2026-10-21T12:00:00.000Z",
  artifactUrl: "https://example.com/export",
  artifactVersion: "v1",
  maintainer: "Owner",
  shipped: true,
  opened: false,
  shipment: null,
  openSource: null,
  evidenceStatus: "publisher-attested" as const,
  url: "https://buffaloprojects.com/production/out1",
};

function data(overrides: Partial<BuildAreaData> = {}): BuildAreaData {
  return {
    asks: { ok: true, value: { asks: [ask], nextCursor: "ask1" } },
    askQuery: "",
    exhibits: {
      ok: true,
      value: {
        exhibits: [
          exhibit("ex1", "Class reviews", true),
          exhibit("ex2", "Bike rack sensor", false),
        ],
        nextCursor: null,
      },
    },
    outputs: { ok: true, value: { outputs: [output], nextCursor: null } },
    ...overrides,
  };
}

function renderHub(build: BuildAreaData) {
  render(
    <>
      <BuildAreaJump data={build} />
      <BuildSections data={build} />
    </>,
  );
}

function section(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing section #${id}`);
  }
  return element;
}

describe("the Build area at /shipped", () => {
  it("lists every section in order, each linking to its detail pages", () => {
    renderHub(data());

    const jump = screen.getByRole("navigation", { name: "Build area" });
    expect(
      within(jump)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "#ship-log",
      "#asks",
      "#exhibits",
      "#science-fair",
      "#production",
    ]);
    expect(
      [...document.querySelectorAll("section[id]")].map(({ id }) => id),
    ).toEqual(["asks", "exhibits", "science-fair", "production"]);

    expect(
      within(section("asks")).getByRole("link", { name: ask.title }),
    ).toHaveAttribute("href", "/asks/ask1");
    expect(
      within(section("asks")).getByRole("link", { name: "More asks" }),
    ).toHaveAttribute("href", "/shipped?askCursor=ask1#asks");
    expect(
      within(section("exhibits")).getByRole("link", {
        name: "Bike rack sensor",
      }),
    ).toHaveAttribute("href", "/exhibits/ex2");
    // Only opted-in exhibits are in the science fair.
    expect(
      within(section("science-fair")).getByRole("link", {
        name: "Class reviews",
      }),
    ).toHaveAttribute("href", "/exhibits/ex1");
    expect(
      within(section("science-fair")).queryByText("Bike rack sensor"),
    ).toBeNull();
    expect(
      within(section("production")).getByRole("link", {
        name: "Course export",
      }),
    ).toHaveAttribute("href", "/production/out1");
    expect(document.querySelector('a[href^="/build-season"]')).toBeNull();
  });

  it("tells people how to get on an empty section instead of hiding it", () => {
    renderHub(
      data({
        asks: { ok: true, value: { asks: [], nextCursor: null } },
        exhibits: { ok: true, value: { exhibits: [], nextCursor: null } },
        outputs: { ok: true, value: { outputs: [], nextCursor: null } },
      }),
    );

    for (const [id, action] of [
      ["asks", "Publish an ask"],
      ["exhibits", "Write an exhibit"],
      ["science-fair", "Prepare your exhibit"],
      ["production", "Record a weekly output"],
    ] as const) {
      expect(
        within(section(id)).getByRole("link", {
          name: new RegExp(`^${action}$`),
        }),
      ).toHaveAttribute("href", "/app/build");
    }
  });

  it("keeps the page up when one section fails to load", async () => {
    const exhibits = await loadSection("exhibits", () =>
      Promise.reject(new Error("Firestore down")),
    );
    expect(exhibits).toEqual({ ok: false });
    renderHub(data({ exhibits }));

    expect(
      within(section("exhibits")).getByText(/didn’t load just now/u),
    ).toBeInTheDocument();
    expect(
      within(section("asks")).getByRole("link", { name: ask.title }),
    ).toBeInTheDocument();
  });

  it("keeps the ask search in the box and in the next-page link", () => {
    renderHub(data({ askQuery: "tester" }));
    expect(
      screen.getByRole("textbox", { name: "Search asks and offers" }),
    ).toHaveValue("tester");
    expect(
      within(section("asks")).getByRole("link", { name: "More asks" }),
    ).toHaveAttribute("href", "/shipped?askQuery=tester&askCursor=ask1#asks");
  });
});

describe("readBuildAreaParams", () => {
  it("carries search and page cursors and drops bad ones", () => {
    expect(
      readBuildAreaParams({
        askQuery: "  tester ",
        askCursor: "abc123",
        exhibitCursor: "not a valid id!",
        outputCursor: ["out0", "out1"],
      }),
    ).toEqual({
      askQuery: "tester",
      askCursor: "abc123",
      exhibitCursor: null,
      outputCursor: null,
    });
    expect(readBuildAreaParams({})).toEqual({
      askQuery: "",
      askCursor: null,
      exhibitCursor: null,
      outputCursor: null,
    });
  });
});
