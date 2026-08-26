import { describe, expect, it } from "vitest";

import { GET as canonicalGET, POST as canonicalPOST } from "../../opportunities/route";
import { GET as legacyGET, POST as legacyPOST } from "../route";

describe("/api/targets compatibility alias", () => {
  it("re-exports the canonical opportunities GET handler", () => {
    expect(legacyGET).toBe(canonicalGET);
  });

  it("re-exports the canonical opportunities POST handler", () => {
    expect(legacyPOST).toBe(canonicalPOST);
  });
});
