import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { withOwnBuilder } from "./ensureBuilder";

import { ClientRequestError } from "@/services/http/clientRequest";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";

const made = vi.fn(async () => Response.json({ created: true }));
const refused = (status: number) => new ClientRequestError("No", status);

beforeEach(() => {
  mockAuth.currentUser = mockUser;
  made.mockClear();
  vi.stubGlobal("fetch", made);
});
afterEach(() => vi.unstubAllGlobals());

it("makes a new account's Builder when it is refused, and asks once more", async () => {
  const run = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(refused(401))
    .mockResolvedValue("read");
  await expect(withOwnBuilder(run)).resolves.toBe("read");
  expect(made).toHaveBeenCalledWith("/api/builder/me", expect.anything());
  expect(run).toHaveBeenCalledTimes(2);
});

it("makes nothing for any other failure", async () => {
  const run = vi.fn(() => Promise.reject(refused(500)));
  await expect(withOwnBuilder(run)).rejects.toMatchObject({ status: 500 });
  expect(made).not.toHaveBeenCalled();
  expect(run).toHaveBeenCalledTimes(1);
});
