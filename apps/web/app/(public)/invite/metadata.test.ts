import { describe, expect, it } from "vitest";

import { metadata as layoutMetadata } from "./layout";
import * as invitePage from "./[token]/page";

describe("invite route metadata", () => {
  it("keeps the token route out of search indexes at the layout boundary", () => {
    expect(layoutMetadata.robots).toMatchObject({
      index: false,
      follow: false,
    });
  });

  it("gives the token page generic static metadata without an async lookup", async () => {
    const metadata = await Promise.resolve(layoutMetadata);
    const serialized = JSON.stringify(metadata);

    expect(invitePage).not.toHaveProperty("generateMetadata");
    expect(metadata).toMatchObject({
      title: { absolute: "Project invitation | Buffalo Projects" },
      description: "Private project invitation.",
    });
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(serialized).not.toMatch(
      /opaque|token|inviter|project title|firebase|email/i,
    );
  });
});
