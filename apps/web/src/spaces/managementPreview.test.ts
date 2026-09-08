import { describe, expect, it } from "vitest";

import { readSpaceManagementPreview } from "./managementPreview";
import { spaceRecordFixture } from "./testFixtures";

const draft = spaceRecordFixture({ lifecycle: "draft" });
const preview = {
  space: draft,
  place: { id: draft.placeId, label: "Test workshop" },
  operators: [
    {
      id: "organization:operator",
      name: "Operator",
      href: "/organizations/operator",
    },
  ],
};

describe("saved Space preview", () => {
  it("renders a draft without publishing it or including private grant data", async () => {
    const result = await readSpaceManagementPreview(Response.json(preview));
    expect(result.space.lifecycle).toBe("draft");
    expect(result.space.displayName).toBe(draft.displayName);
    expect(result.space).not.toHaveProperty("operatorAcceptances");
    expect(result.space).not.toHaveProperty("fieldAttributions");
    expect(result.connections.operators).toEqual(preview.operators);
    expect(result.space.links.request).toBeNull();
  });

  it("rejects an incomplete response rather than inventing operator information", async () => {
    await expect(
      readSpaceManagementPreview(Response.json({ ...preview, operators: [] })),
    ).rejects.toThrow(/confirmed place and operator/);
    await expect(
      readSpaceManagementPreview(
        Response.json({ ...preview, space: { id: draft.id } }),
      ),
    ).rejects.toThrow();
  });
});
