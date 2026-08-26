import { describe, expect, it } from "vitest";

import { metadata as layoutMetadata } from "./layout";
import { generateMetadata } from "./[token]/page";

describe("invite route metadata", () => {
  it("keeps the token route out of search indexes at the layout boundary", () => {
    expect(layoutMetadata.robots).toMatchObject({
      index: false,
      follow: false,
    });
  });

  it("does not put invite or inviter details into page metadata", () => {
    const metadata = generateMetadata();
    const serialized = JSON.stringify(metadata);

    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(serialized).not.toMatch(/token|inviter|project title/i);
  });
});
