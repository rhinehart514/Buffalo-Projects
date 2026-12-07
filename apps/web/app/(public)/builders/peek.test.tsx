import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AskPeek } from "./AskPeek";
import { BuilderPeek } from "./BuilderPeek";
import { peekAsk } from "./peekAsk";
import { peekBuilder } from "./peekBuilder";
import { asksViewHref, readBuilderView } from "./views";

const LONG_NAME =
  "Alexandria Montgomery-Featherstonehaugh of the Lower West Side Co-op";

afterEach(() => vi.unstubAllEnvs());

describe("peekBuilder", () => {
  it.each([
    "/builders",
    "/b/ada/my-project",
    "/b/Ada",
    "/b/ada?token=x",
    "/b/../app",
    "/organizations/ada",
    "https://example.com/b/ada",
  ])("refuses %s", async (href) => {
    await expect(peekBuilder(href)).rejects.toThrow(
      "Only a builder's own page opens beside the grid.",
    );
  });

  it("reads nothing while builder pages are closed", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
    render(<>{await peekBuilder("/b/ada-lovelace")}</>);
    expect(screen.getByText(/no longer listed/u)).toBeTruthy();
  });
});

describe("BuilderPeek", () => {
  it("shows the builder's line, projects and skills", () => {
    render(
      <BuilderPeek
        handle="ada-lovelace"
        record={{
          builder: {
            name: LONG_NAME,
            handle: "ada-lovelace",
            oneLiner: "Prints maps of Buffalo's bike lanes",
            tags: ["Risograph", "GIS"],
          },
          projects: [
            {
              id: "p1",
              slug: "bike-maps",
              title: "Bike maps",
              stageWords: "Live",
            },
            { id: "p2", slug: "", title: "Zine" },
          ],
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: LONG_NAME })).toBeTruthy();
    expect(
      screen.getByText("Prints maps of Buffalo's bike lanes"),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Bike maps" }).getAttribute("href"),
    ).toBe("/b/ada-lovelace/bike-maps");
    expect(
      screen.getByRole("link", { name: "Zine" }).getAttribute("href"),
    ).toBe("/b/ada-lovelace/p2");
    expect(screen.getByText("Risograph")).toBeTruthy();
  });
});

describe("peekAsk", () => {
  it.each([
    "/asks",
    "/asks/abc/def",
    "/asks/abc#respond",
    "/asks/a.b",
    "/b/ada",
    "https://example.com/asks/abc",
  ])("refuses %s", async (href) => {
    await expect(peekAsk(href)).rejects.toThrow(
      "Only an ask's own page opens beside the grid.",
    );
  });
});

describe("AskPeek", () => {
  it("shows the ask's text and links its Project", () => {
    render(
      <AskPeek
        id="ask_1"
        found={{
          ask: {
            title: "A tester for the bike map",
            text: "Ride one route and tell me where the map is wrong.",
            kind: "need",
            status: "open",
            expiresOn: "2026-12-20",
          },
          projectTitle: "Bike maps",
          projectHref: "/b/ada-lovelace/p1",
          handle: "ada-lovelace",
        }}
      />,
    );
    expect(
      screen.getByText("Ride one route and tell me where the map is wrong."),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Bike maps" }).getAttribute("href"),
    ).toBe("/b/ada-lovelace/p1");
    expect(
      screen
        .getByRole("link", { name: "Respond privately" })
        .getAttribute("href"),
      // The panel sits at /asks/ask_1 already; a bare #respond only moved
      // the hash and the button did nothing. The query makes it a visit.
    ).toBe("/asks/ask_1?respond#respond");
  });

  it("says so when the ask is no longer public", () => {
    render(<AskPeek id="ask_1" found={null} />);
    expect(screen.getByText(/no longer public/u)).toBeTruthy();
  });
});

describe("builder views", () => {
  it("shows builders unless asks are asked for", () => {
    expect(readBuilderView(undefined)).toBe("builders");
    expect(readBuilderView(["asks", "asks"])).toBe("builders");
    expect(readBuilderView("asks")).toBe("asks");
  });

  it("carries the asks search and cursor", () => {
    expect(asksViewHref()).toBe("/builders?show=asks");
    expect(asksViewHref({ query: "a tester & more", cursor: "abc" })).toBe(
      "/builders?show=asks&query=a+tester+%26+more&cursor=abc",
    );
  });
});
