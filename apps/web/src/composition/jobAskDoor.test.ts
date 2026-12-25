import { describe, expect, it, vi } from "vitest";

import type { AskAboutRoleResult } from "./askAboutRole";
import { finishJobAskDoor } from "./jobAskDoor";

import type { Exchange } from "@/exchanges/contracts";
import { JOB_ASK_DOOR } from "@/exchanges/roleQuestion";

const context = { uid: "ana", email: "ana@example.com" };
const payload = {
  jobId: "nurse-1",
  title: "Registered Nurse",
  employer: "Kaleida Health",
  organizationSlug: "kaleida-health",
};

const parsed = JOB_ASK_DOOR.payload.parse(payload);

function setup(
  result: AskAboutRoleResult = {
    kind: "asked",
    exchange: {} as Exchange,
    pooled: true,
  },
  earlier: Partial<Exchange>[] = [],
) {
  const open = vi.fn().mockResolvedValue(result);
  const list = vi.fn().mockResolvedValue(earlier);
  return { open, list };
}

describe("job ask door intent", () => {
  it("opens the same sent ask the signed-in button opens", async () => {
    const { open, list } = setup();
    const result = await finishJobAskDoor(parsed, context, open, list);
    expect(open).toHaveBeenCalledWith("ana", {
      kind: "question",
      subject: "Is Registered Nurse still open?",
      with: {
        kind: "organization",
        name: "Kaleida Health",
        organizationSlug: "kaleida-health",
      },
      about: { jobId: "nurse-1" },
      sent: true,
    });
    expect(result.said).toMatch(/Asked Kaleida Health/u);
  });

  it("is idempotent: an ask already standing for this role is not opened again", async () => {
    const { open, list } = setup(undefined, [
      { kind: "question", about: { jobId: "nurse-1" } },
    ]);
    const result = await finishJobAskDoor(parsed, context, open, list);
    expect(open).not.toHaveBeenCalled();
    expect(result.said).toMatch(/already asked/u);
  });

  it("does not claim an ask went out when the role has closed", async () => {
    const { open, list } = setup({
      kind: "closed",
      employer: "Kaleida Health",
    });
    const result = await finishJobAskDoor(parsed, context, open, list);
    expect(result.said).toMatch(/closed/u);
    expect(result.said).not.toMatch(/Asked/u);
  });

  it("does not say it reached the employer when it was only saved", async () => {
    const { open, list } = setup({
      kind: "asked",
      exchange: {} as Exchange,
      pooled: false,
    });
    const result = await finishJobAskDoor(parsed, context, open, list);
    expect(result.said).toMatch(/Saved your question/u);
  });

  it("asks without an employer page too, and says it only saved the question", async () => {
    const { open, list } = setup({
      kind: "asked",
      exchange: {} as Exchange,
      pooled: false,
    });
    const { organizationSlug: _slug, ...withoutPage } = payload;
    const result = await finishJobAskDoor(
      JOB_ASK_DOOR.payload.parse(withoutPage),
      context,
      open,
      list,
    );
    expect(open.mock.calls[0]?.[1].with).toEqual({
      kind: "organization",
      name: "Kaleida Health",
    });
    expect(result.said).toMatch(/link you can send/u);
  });

  it("needs a role and a title", () => {
    expect(
      JOB_ASK_DOOR.payload.safeParse({ ...payload, jobId: "" }).success,
    ).toBe(false);
  });
});
