import { beforeEach, expect, it, vi } from "vitest";

import { agentsApi } from "./agentsApi";

import { readingsKey } from "@/profile/ownerData";
import { agentHelp } from "@/projectRecord/agentHelp";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads, readOwnerMany } from "@/stores/ownerReads";

const IDS = ["one", "two"];
const KEYS = IDS.map((id) => readingsKey(id));
const HELP = agentHelp([], new Date("2026-12-24T12:00:00.000Z"));

beforeEach(() => {
  forgetOwnerReads();
  // SAFETY: agent help reads only who is signed in from the auth store.
  useAuthStore.setState({ user: { uid: "ada" } } as never);
});

it("takes agent help from the readings Projects is already reading, with no request of its own", async () => {
  let answer = () => undefined as void;
  const arrived = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const read = vi.fn(async (keys: readonly string[]) => {
    await arrived;
    // The second project may no longer be read: it is left out, not guessed.
    return Object.fromEntries(
      keys.map((key) => [key, key === KEYS[0] ? { agentHelp: HELP } : null]),
    );
  });
  const projects = readOwnerMany("ada", KEYS, read);

  // Signed out of Firebase here, so any request of its own would throw.
  const help = agentsApi.help(IDS);
  answer();

  await projects;
  expect(await help).toEqual({ one: HELP });
  expect(read).toHaveBeenCalledTimes(1);
});

it("says agent help failed when those readings did, rather than none", async () => {
  const projects = readOwnerMany("ada", KEYS, () =>
    Promise.reject(new Error("Offline.")),
  );
  const help = agentsApi.help(IDS);
  await projects;
  expect(await help).toBeNull();
});
