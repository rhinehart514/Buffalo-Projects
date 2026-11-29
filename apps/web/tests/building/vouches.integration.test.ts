import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";
import {
  getVouchesForBuilder,
  issueVouchToken,
  previewTakeBack,
  redeemVouch,
  setOwnVouchVisibility,
  setVouchVisibility,
  withdrawVouch,
} from "@/vouches/vouchService";

const prefix = `staged-vouch-${randomUUID()}`;
const owner = `${prefix}-owner`;
const stranger = `${prefix}-stranger`;
const vouchIds: string[] = [];
const tokens: string[] = [];

beforeAll(async () => {
  for (const uid of [owner, stranger]) {
    await adminDb.collection("builders").doc(uid).set({
      uid,
      name: "Isolated test builder",
      handle: uid,
      status: "active",
      privacy: "private",
    });
  }
});

afterAll(async () => {
  for (const id of vouchIds) {
    await adminDb.collection("vouches").doc(id).delete();
  }
  for (const token of tokens) {
    await adminDb.collection("vouchTokens").doc(token).delete();
  }
  for (const uid of [owner, stranger]) {
    await adminDb.collection("builders").doc(uid).delete();
  }
});

async function receivedVouch() {
  const token = `${prefix}-${randomUUID()}`;
  tokens.push(token);
  const issued = await issueVouchToken({
    builderId: owner,
    token,
    expiresAt: new Date(Date.now() + 86_400_000),
  });
  if (!issued) {
    throw new Error("fixture vouch was not issued");
  }
  vouchIds.push(issued.vouchId);
  const redeemed = await redeemVouch(token, issued.vouchId, {
    authorName: "Sam Ortiz",
    authorRole: "Mentor",
    relationship: "Mentor",
    contribution: "Built the intake form with us.",
    text: "Built the intake form with us.",
  });
  if (!redeemed.ok) {
    throw new Error("fixture vouch was not redeemed");
  }
  return { id: issued.vouchId, secret: redeemed.takeBackSecret };
}

describe.sequential("a received vouch on the emulator", () => {
  it("keeps only a hash of the take-back secret", async () => {
    const { id, secret } = await receivedVouch();
    const stored = (await adminDb.collection("vouches").doc(id).get()).data();
    expect(JSON.stringify(stored)).not.toContain(secret);
    expect(stored?.["takeBackHash"]).toMatch(/^[0-9a-f]{64}$/u);
  });

  it("lets the witness read and delete exactly their own words, once", async () => {
    const { id, secret } = await receivedVouch();
    const other = await receivedVouch();

    await expect(previewTakeBack(secret)).resolves.toMatchObject({
      builderId: owner,
      authorName: "Sam Ortiz",
    });
    await expect(withdrawVouch(secret)).resolves.toEqual({ ok: true });

    expect((await adminDb.collection("vouches").doc(id).get()).exists).toBe(
      false,
    );
    expect(
      (await getVouchesForBuilder(owner)).map((vouch) => vouch.id),
    ).toContain(other.id);
    await expect(withdrawVouch(secret)).resolves.toEqual({
      ok: false,
      reason: "not_found",
    });
    await expect(previewTakeBack(secret)).resolves.toBeNull();
  });

  it("lets only its owner hide it, and only they can show what they hid", async () => {
    const { id } = await receivedVouch();

    await expect(
      setOwnVouchVisibility({ builderId: stranger, id, visible: false }),
    ).resolves.toEqual({ ok: false, reason: "not_found" });

    await expect(
      setOwnVouchVisibility({ builderId: owner, id, visible: false }),
    ).resolves.toEqual({ ok: true });
    expect(
      (await getVouchesForBuilder(owner)).map((vouch) => vouch.id),
    ).not.toContain(id);
    expect(
      (await getVouchesForBuilder(owner, { includeHidden: true })).find(
        (vouch) => vouch.id === id,
      )?.hiddenBy,
    ).toBe("owner");

    await expect(
      setOwnVouchVisibility({ builderId: owner, id, visible: true }),
    ).resolves.toEqual({ ok: true });
    expect(
      (await getVouchesForBuilder(owner)).map((vouch) => vouch.id),
    ).toContain(id);
  });

  it("stays hidden when moderation hid it, even if the owner asks to show it", async () => {
    const { id } = await receivedVouch();
    await setVouchVisibility({ id, visible: false, moderatorId: "moderator" });

    await expect(
      setOwnVouchVisibility({ builderId: owner, id, visible: true }),
    ).resolves.toEqual({ ok: false, reason: "held_by_moderation" });
    expect(
      (await getVouchesForBuilder(owner, { includeHidden: true })).find(
        (vouch) => vouch.id === id,
      )?.hiddenBy,
    ).toBe("moderation");
  });
});
