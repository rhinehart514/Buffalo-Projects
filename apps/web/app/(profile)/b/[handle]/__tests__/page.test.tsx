import { describe, expect, it } from "vitest";

import ProjectRoute, { metadata as projectMetadata } from "../[project]/page";
import BuilderRoute, { metadata as builderMetadata } from "../page";

describe("/b/[handle] and /b/[handle]/[project]", () => {
  it("render nobody's page on the server: every visitor gets the noindex 404", () => {
    for (const route of [BuilderRoute, ProjectRoute]) {
      expect(() => route()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/u);
    }
    for (const metadata of [builderMetadata, projectMetadata]) {
      expect(metadata.robots).toEqual({ index: false, follow: false });
    }
  });
});
