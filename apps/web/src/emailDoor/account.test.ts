import { describe, expect, it } from "vitest";

import { ensureDoorAccount } from "./account";

const subject = {
  uid: "u1",
  email: "a@b.co",
  emailVerified: true,
  isAdmin: false,
};

function setup(has: boolean) {
  const created: string[] = [];
  const ensure = ensureDoorAccount({
    hasBuilder: async () => has,
    createBuilder: async (who) => {
      created.push(who.uid);
      return true;
    },
  });
  return { ensure, created };
}

describe("ensureDoorAccount", () => {
  it("gives a new person the minimal Builder", async () => {
    const { ensure, created } = setup(false);
    expect(await ensure(subject, "/jobs/1")).toBe(true);
    expect(created).toEqual(["u1"]);
  });

  it("leaves an existing Builder alone", async () => {
    const { ensure, created } = setup(true);
    expect(await ensure(subject, "/jobs/1")).toBe(true);
    expect(created).toEqual([]);
  });

  it("keeps resource access a login with no Builder record", async () => {
    const { ensure, created } = setup(false);
    expect(await ensure(subject, "/organizations/moog/claim")).toBe(true);
    expect(created).toEqual([]);
  });
});
