import { describe, expect, it } from "vitest";

import { askIdFrom } from "./ProjectParticipation";

describe("the ask a requester answers", () => {
  it("reads its id from a pasted link or a bare id", () => {
    expect(askIdFrom("https://buffaloprojects.com/asks/need-1")).toBe("need-1");
    expect(askIdFrom("/asks/need-1#respond")).toBe("need-1");
    expect(askIdFrom(" need-1 ")).toBe("need-1");
  });

  it("refuses text that is not an ask", () => {
    expect(askIdFrom("")).toBeNull();
    expect(askIdFrom("not an ask at all")).toBeNull();
    expect(askIdFrom("https://buffaloprojects.com/b/maya")).toBeNull();
  });
});
