import { describe, expect, it } from "vitest";

import { composeTable, type TableInput } from "./tableModel";

import { NO_PAPERS } from "@/papers/contracts";
import { namedProject } from "@/projectImport/named";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const named = namedProject({ name: "Hot Sauce" }, new Date(NOW - 86_400_000));

function input(site?: {
  url: string;
  status: number | null;
  checkedAt: string;
}): TableInput {
  return {
    name: "Jacob",
    state: {
      login: "",
      source: "push",
      projects: [],
      importedAt: new Date(NOW - 86_400_000).toISOString(),
      linked: [named],
      choices: {
        [named.fullName]: site ? { show: true, site } : { show: true },
      },
    },
    checks: [],
    handoffs: [],
    exchanges: [],
    wants: NO_WANTS,
    papers: NO_PAPERS,
    nowMs: NOW,
  };
}

describe("a row and the address its owner gave", () => {
  it("is an Idea with no address", () => {
    const [row] = composeTable(input()).rows;
    expect(row?.product.stage).toBe("idea");
    expect(row?.liveUrl).toBeNull();
  });

  it("is Live once the address answered, and shows that address", () => {
    const [row] = composeTable(
      input({
        url: "https://hotsauce.example.com/",
        status: 200,
        checkedAt: new Date(NOW - 2 * 3_600_000).toISOString(),
      }),
    ).rows;
    expect(row?.product.line).toBe("Live · answered 2 h ago");
    expect(row).toMatchObject({
      domain: "hotsauce.example.com",
      liveUrl: "https://hotsauce.example.com/",
      icon: "/api/project-import/icon?host=hotsauce.example.com",
    });
  });

  it("is Building when the address isn't answering", () => {
    const [row] = composeTable(
      input({
        url: "https://hotsauce.example.com/",
        status: null,
        checkedAt: new Date(NOW - 3_600_000).toISOString(),
      }),
    ).rows;
    expect(row?.product.line).toBe(
      "Building · an address that isn’t answering",
    );
  });
});
