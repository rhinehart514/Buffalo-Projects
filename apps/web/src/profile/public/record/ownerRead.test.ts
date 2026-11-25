import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readOwnerPage, type OwnerReadDependencies } from "./ownerRead";

import { NO_BACKGROUND } from "@/background/contracts";
import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import type { Builder } from "@/domain/builderContract";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { NO_WANTS } from "@/wants/contracts";

const SUBJECT: NetworkSubject = {
  uid: "u1",
  email: "jordan@example.com",
  emailVerified: true,
  isAdmin: false,
};

// SAFETY: only the fields the owner read uses are filled in.
const BUILDER = {
  uid: "u1",
  handle: "jreyes",
  name: "Jordan Reyes",
  oneLiner: "Building PuckTracker",
} as Builder;

const PREVIEW = {
  builder: {
    name: "Jordan Reyes",
    handle: "jreyes",
    track: "builder",
    tags: [],
    oneLiner: "Building PuckTracker",
  },
  privacy: "private",
  profileUrl: "https://buffalo.test/b/jreyes",
  jsonUrl: "https://buffalo.test/b/jreyes/json",
  cacheScope: "public",
  agentIdentity: { seekingTypes: [], metric: null, createdAt: null },
  projects: [],
  vouches: [],
  workEntries: [],
  ownerCreditsByProject: {},
  organizationCredits: [],
  personCredits: [],
  partyCredits: [],
  hiddenProjectCount: 0,
} satisfies PublicBuilderRecordProjection;

function dependencies() {
  return {
    getBuilder: vi.fn<OwnerReadDependencies["getBuilder"]>(async () => BUILDER),
    readPreview: vi.fn<OwnerReadDependencies["readPreview"]>(async () => ({
      status: "found",
      value: PREVIEW,
    })),
    readWants: vi.fn<OwnerReadDependencies["readWants"]>(async () => NO_WANTS),
    readBackground: vi.fn<OwnerReadDependencies["readBackground"]>(
      async () => NO_BACKGROUND,
    ),
    readGrid: vi.fn<OwnerReadDependencies["readGrid"]>(async () => null),
    profilesOpen: () => false,
  } satisfies OwnerReadDependencies;
}

describe("readOwnerPage", () => {
  beforeEach(() => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "jordan@example.com");
    vi.stubEnv("ADMIN_EMAILS", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("opens the owner's own page while profiles are closed", async () => {
    const read = await readOwnerPage(SUBJECT, "jreyes", dependencies());
    expect(read.status).toBe("owner");
    if (read.status === "owner") {
      expect(read.facts).toMatchObject({
        handle: "jreyes",
        privacy: "private",
        profilesOpen: false,
      });
    }
  });

  it("asks for what the owner hid, which only their own page keeps", async () => {
    const deps = dependencies();
    await readOwnerPage(SUBJECT, "jreyes", deps);
    expect(deps.readPreview).toHaveBeenCalledWith(
      expect.objectContaining({ includeHiddenVouches: true }),
    );
  });

  it("matches the handle whatever its case", async () => {
    expect(
      (await readOwnerPage(SUBJECT, "JReyes", dependencies())).status,
    ).toBe("owner");
  });

  it("reads nothing for someone else's handle", async () => {
    const deps = dependencies();
    expect((await readOwnerPage(SUBJECT, "someone", deps)).status).toBe(
      "visitor",
    );
    expect(deps.readPreview).not.toHaveBeenCalled();
  });

  it("keeps an account outside the beta a visitor on its own page", async () => {
    vi.stubEnv("PROFILES_BETA_EMAILS", "");
    const deps = dependencies();
    expect((await readOwnerPage(SUBJECT, "jreyes", deps)).status).toBe(
      "visitor",
    );
    expect(deps.getBuilder).not.toHaveBeenCalled();
  });
});
