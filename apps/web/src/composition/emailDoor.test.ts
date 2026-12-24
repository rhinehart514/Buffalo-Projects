// @vitest-environment node
import { expect, it } from "vitest";

import { doorCompleteDependencies, doorRequestDependencies } from "./emailDoor";

it("finishes every kind of link, each with the words its email has always had", () => {
  const { intents } = doorRequestDependencies();
  expect([...intents].map(([kind, { phrase }]) => [kind, phrase])).toEqual([
    ["account", null],
    ["interest", "keep this on your list"],
    ["jobAsk", "ask if a role is still open"],
    ["alert", "get new matches by email"],
    ["cohortInterest", "hear about Tuesday nights"],
    ["keepProject", "keep your project"],
    ["organizationClaim", "keep your organization's page"],
    ["jobPost", "post your job"],
  ]);
  expect(doorCompleteDependencies().intents).toBe(intents);
});

it("says so, rather than failing the link, when a claim or a job can't be read", async () => {
  const { intents } = doorCompleteDependencies();
  const person = { uid: "ana", email: "ana@example.com" };
  await expect(
    intents.get("organizationClaim")?.finish({}, person),
  ).resolves.toEqual({
    said: "That page isn't available anymore. Nothing changed.",
  });
  await expect(intents.get("jobPost")?.finish({}, person)).resolves.toEqual({
    said: "That job didn’t come through whole. Post it once more.",
  });
  await expect(intents.get("alert")?.finish({}, person)).rejects.toThrow();
});
