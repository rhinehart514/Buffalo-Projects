import { beforeEach, describe, expect, it, vi } from "vitest";

import { NO_BACKGROUND, type Background } from "@/background/contracts";
import type {
  PublicBuilderRecordProjection,
  resolvePublicBuilderRecord,
} from "@/composition/publicBuilderReads";
import type { BuilderReadModel } from "@/domain/builderContract";
import type { PresenceMark } from "@/presence/model";
import { createBuilderProofPage } from "@/profile/public/builderPage";
import type { ImportState } from "@/projectImport/model";
import { NO_WANTS, type Wants } from "@/wants/contracts";

const PROJECTION = {
  builder: {
    name: "Jordan Reyes",
    handle: "jreyes",
    track: "builder",
    tags: [],
    oneLiner: "Building PuckTracker",
  },
  privacy: "public",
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
} satisfies PublicBuilderRecordProjection;

const readRecord: typeof resolvePublicBuilderRecord = async () => ({
  status: "found",
  value: PROJECTION,
});

// SAFETY: the page reads only the owner's uid from this lookup.
const OWNER = { uid: "builder-1", handle: "jreyes" } as BuilderReadModel;

const readers = {
  getBuilderByHandle: vi.fn(
    async (): Promise<BuilderReadModel | null> => OWNER,
  ),
  readImportState: vi.fn(async (): Promise<ImportState | null> => null),
  marksFor: vi.fn(async (): Promise<PresenceMark[]> => []),
  readWants: vi.fn(async (): Promise<Wants> => NO_WANTS),
  readBackground: vi.fn(async (): Promise<Background> => NO_BACKGROUND),
};

const { BuilderProofPage } = createBuilderProofPage(
  readRecord,
  async () => null,
  readers,
);

function open() {
  return BuilderProofPage({
    params: Promise.resolve({ handle: "jreyes" }),
    searchParams: Promise.resolve({}),
  });
}

describe("builder page: what the owner let out", () => {
  beforeEach(() => {
    readers.getBuilderByHandle.mockResolvedValue(OWNER);
    readers.readImportState.mockResolvedValue(null);
    readers.marksFor.mockResolvedValue([]);
    readers.readWants.mockResolvedValue(NO_WANTS);
    readers.readBackground.mockResolvedValue(NO_BACKGROUND);
  });

  it("renders when every read answers", async () => {
    await expect(open()).resolves.toBeTruthy();
  });

  it.each([
    ["the Grid", () => readers.readImportState],
    ["the nights", () => readers.marksFor],
    ["what they're after", () => readers.readWants],
    ["past roles", () => readers.readBackground],
    ["the owner", () => readers.getBuilderByHandle],
  ] as const)(
    "surfaces a failed read of %s instead of rendering it as empty",
    async (_, reader) => {
      reader().mockRejectedValue(new Error("store down"));
      await expect(open()).rejects.toThrow("store down");
    },
  );
});
