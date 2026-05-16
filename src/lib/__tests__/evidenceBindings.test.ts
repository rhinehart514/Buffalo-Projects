import { describe, expect, it } from "vitest";

import { sanitizeEvidenceUrls } from "../evidenceBindings";

describe("sanitizeEvidenceUrls", () => {
  it("keeps only inspectable http evidence links", () => {
    expect(
      sanitizeEvidenceUrls([
        " https://docs.example.com/proof ",
        "not-a-url",
        "ftp://files.example.com/private",
        "http://localhost:3000/demo",
        "https://docs.example.com/proof",
        42,
      ]),
    ).toEqual(["https://docs.example.com/proof", "http://localhost:3000/demo"]);
  });

  it("respects the requested limit", () => {
    expect(
      sanitizeEvidenceUrls(
        [
          "https://one.example.com",
          "https://two.example.com",
          "https://three.example.com",
        ],
        2,
      ),
    ).toEqual(["https://one.example.com", "https://two.example.com"]);
  });
});
