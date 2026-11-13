import { describe, expect, it } from "vitest";

import {
  githubRepoOf,
  idsFor,
  linkedId,
  nameFor,
  normalizeAddress,
} from "./linkAddress";

const url = (text: string): URL => {
  const read = normalizeAddress(text);
  if (!read) {
    throw new Error(text);
  }
  return read;
};

describe("an address someone pastes", () => {
  it("is the same address however it is written", () => {
    expect(url("Example.com/menu#top").href).toBe("https://example.com/menu");
    expect(url("http://example.com/menu?utm_source=x").href).toBe(
      "https://example.com/menu",
    );
    expect(linkedId(url("www.example.com/menu"))).toBe(
      linkedId(url("https://example.com/menu/")),
    );
    expect(normalizeAddress("   ")).toBeNull();
  });

  it("knows a GitHub repository and the ids it could be kept under", () => {
    const repo = url("https://github.com/Me/Puckapi/tree/main");
    expect(githubRepoOf(repo)).toEqual({ owner: "Me", repo: "Puckapi" });
    expect(idsFor(repo)[0]).toBe("me/puckapi");
    expect(githubRepoOf(url("github.com/me"))).toBeNull();
    expect(githubRepoOf(url("https://example.com/me/puckapi"))).toBeNull();
  });

  it("is named for its repository, never for GitHub", () => {
    expect(nameFor(url("github.com/me/puckapi.git"), "GitHub")).toBe("puckapi");
  });

  it("is named for its page unless the page only says the site's name", () => {
    expect(nameFor(url("ziggys.example.com/menu"), "Ziggy's")).toBe("Ziggy's");
    expect(nameFor(url("www.example.com"), "Example")).toBe("example.com");
    expect(nameFor(url("example.com"), "")).toBe("example.com");
  });
});
