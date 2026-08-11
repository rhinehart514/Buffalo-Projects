import { describe, expect, it, vi } from "vitest";

const { mockAdminDb } = vi.hoisted(() => ({
  mockAdminDb: { collection: vi.fn() },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: mockAdminDb,
}));

import { normalizeJobPosting } from "@/jobs/normalize";
import { BUFFALO_JOBS } from "@/data/buffalo-jobs";
import { JOB_SOURCES } from "@/data/job-sources";
import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import {
  buildSeedJobPostings,
  isPostingActiveAtRead,
  MAX_CACHE_DOCUMENT_BYTES,
  MAX_CACHED_DESCRIPTION_LENGTH,
  MAX_CACHED_TITLE_LENGTH,
  MAX_CACHED_POSTINGS_PER_SOURCE,
  parseJobPostingCacheDocument,
  readJobSupply,
  reconcileJobPostings,
  writeJobPostingCache,
  type JobPostingCacheAdapter,
  type JobPostingCacheDocument,
} from "@/services/jobSupplyService";

const READ_AT = new Date("2026-08-10T12:00:00.000Z");
const REGISTRY_SEED =
  JOB_SOURCES.find((source) => source.imageCandidate) ?? JOB_SOURCES[0];
if (!REGISTRY_SEED) {
  throw new Error(
    "Test requires at least one immutable source registry record",
  );
}
const REGISTRY_SOURCE_ID = REGISTRY_SEED.id;
const REGISTRY_IMAGE = REGISTRY_SEED.imageCandidate
  ? {
      url: REGISTRY_SEED.imageCandidate.url,
      sourceUrl: REGISTRY_SEED.imageCandidate.sourceUrl,
      provenance: "official_careers_page" as const,
      reviewState: "reviewed" as const,
    }
  : null;

function posting(
  overrides: Partial<Parameters<typeof normalizeJobPosting>[0]> = {},
) {
  return normalizeJobPosting({
    source: {
      sourceId: REGISTRY_SOURCE_ID,
      organization: REGISTRY_SEED.organization,
      sourceUrl: REGISTRY_SEED.sourceUrl,
      sourceTier: REGISTRY_SEED.sourceTier,
      sector: "healthcare",
      verifiedAt: "2026-08-10",
      image: REGISTRY_IMAGE,
    },
    externalId: "req-1",
    title: "Registered Nurse",
    employer: "Test Employer",
    url: "https://example.com/jobs/req-1",
    applicationUrl: "https://example.com/jobs/req-1",
    location: "Buffalo, NY",
    freshness: "current",
    ...overrides,
  });
}

function adapterWith(
  documents: readonly JobPostingCacheDocument[],
): JobPostingCacheAdapter {
  return {
    readAll: vi.fn(async () => documents),
    writeSource: vi.fn(async () => undefined),
  };
}

describe("job supply seed and reconciliation", () => {
  it("normalizes the generated representative-opening seed corpus", () => {
    const seed = buildSeedJobPostings();

    expect(seed.length).toBe(
      BUFFALO_JOBS.filter((entry) => entry.activeAtSource === true).length,
    );
    expect(
      seed.every((entry) => entry.id && entry.title && entry.applicationUrl),
    ).toBe(true);
    expect(seed.some((entry) => entry.sector === "healthcare")).toBe(true);
    expect(seed[0]).toMatchObject({
      activeAtSource: true,
      checkedAt: "2026-08-10",
      validationEvidence: expect.any(String),
      sourceProvenance: expect.any(Array),
    });
  });

  it("uses local approved image paths and preserves audited seed metadata across the full corpus", () => {
    const manifestBySourceId = new Map(
      JOB_SOURCE_IMAGES.map((entry) => [entry.sourceId, entry]),
    );
    const seedBySourceAndExternalId = new Map(
      BUFFALO_JOBS.map((entry) => [
        `${entry.sourceId}\u0000${entry.externalId}`,
        entry,
      ]),
    );
    const runtime = buildSeedJobPostings();
    const mismatches = runtime.flatMap((posting) => {
      const seed = seedBySourceAndExternalId.get(
        `${posting.sourceId}\u0000${posting.externalId}`,
      );
      const manifest = manifestBySourceId.get(posting.sourceId);
      if (!seed?.image) {
        return manifest &&
          (posting.image.url !== manifest.localPath ||
            posting.image.reviewState !== "reviewed")
          ? [posting.sourceId]
          : [];
      }
      if (!manifest) {
        return posting.image.url === null ? [] : [posting.sourceId];
      }
      return posting.image.url === manifest.localPath &&
        posting.image.sourceUrl === seed.image.sourceUrl &&
        posting.image.provenance === seed.image.provenance &&
        posting.image.reviewState === seed.image.reviewState
        ? []
        : [posting.sourceId];
    });

    expect(mismatches).toEqual([]);
    expect(
      runtime.filter((posting) => posting.image.url?.startsWith("https://")),
    ).toHaveLength(0);
    expect(
      runtime.filter((posting) =>
        posting.image.url?.startsWith("/jobs/sources/"),
      ),
    ).not.toHaveLength(0);
  });

  it("uses the local manifest for every approved registry source image", async () => {
    const adapter: JobPostingCacheAdapter = {
      readAll: vi.fn(async () => []),
      writeSource: vi.fn(async () => undefined),
    };

    const documents = await Promise.all(
      JOB_SOURCE_IMAGES.map((entry) =>
        writeJobPostingCache(
          {
            sourceId: entry.sourceId,
            postings: [],
            status: "empty",
          },
          adapter,
        ),
      ),
    );

    expect(
      documents.every((document, index) => {
        const entry = JOB_SOURCE_IMAGES[index];
        const auditedSeed = BUFFALO_JOBS.find(
          (seed) => seed.sourceId === entry?.sourceId && seed.image,
        );
        return (
          document.source.image.url === entry?.localPath &&
          document.source.image.sourceUrl ===
            (auditedSeed?.image?.sourceUrl ?? entry?.imageSourceUrl) &&
          document.source.image.reviewState === "reviewed"
        );
      }),
    ).toBe(true);
    expect(adapter.writeSource).not.toHaveBeenCalled();
  });

  it("keeps a date-only deadline active on its deadline date and removes it after", () => {
    const deadline = posting({ deadline: "2026-08-10" });

    expect(isPostingActiveAtRead(deadline, READ_AT)).toBe(true);
    expect(
      isPostingActiveAtRead(deadline, new Date("2026-08-11T00:00:00.000Z")),
    ).toBe(false);
    expect(
      isPostingActiveAtRead(posting({ freshness: "stale" }), READ_AT),
    ).toBe(false);
  });

  it("lets a canonical employer win a URL/duplicate collision", () => {
    const canonical = posting({
      source: {
        sourceId: "hospital-careers",
        organization: "Hospital Careers",
        sourceUrl: "https://hospital.example/careers",
        sourceTier: "canonical-employer",
        sector: "healthcare",
      },
      externalId: "nurse-42",
      title: "Registered Nurse",
      employer: "Hospital Careers",
      url: "https://hospital.example/jobs/nurse-42",
    });
    const boardCopy = posting({
      source: {
        sourceId: "local-board",
        organization: "Hospital Careers",
        sourceUrl: "https://board.example/healthcare",
        sourceTier: "local-board",
        sector: "healthcare",
      },
      externalId: "copy-42",
      title: "Registered Nurse",
      employer: "Hospital Careers",
      url: "https://hospital.example/jobs/nurse-42",
    });

    const merged = reconcileJobPostings([canonical], [boardCopy]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.sourceId).toBe("hospital-careers");
  });

  it("does not merge distinct same-title requisitions by the review key", () => {
    const first = posting({
      externalId: "req-1",
      url: "https://example.com/jobs/req-1",
      applicationUrl: "https://example.com/jobs/req-1",
    });
    const second = posting({
      externalId: "req-2",
      url: "https://example.com/jobs/req-2",
      applicationUrl: "https://example.com/jobs/req-2",
    });

    const merged = reconcileJobPostings([first, second], []);

    expect(merged).toHaveLength(2);
    expect(merged.map((entry) => entry.externalId)).toEqual(["req-1", "req-2"]);
    expect(first.duplicateClusteringKey).toBe(second.duplicateClusteringKey);
  });

  it("preserves a reviewed registry image when a cache candidate lacks one", () => {
    const image = REGISTRY_IMAGE;
    if (!image) {
      throw new Error("Test requires an approved registry image");
    }
    const seeded = posting({ image });
    const cached = posting({ image: null });

    const merged = reconcileJobPostings([seeded], [cached]);

    expect(merged[0]?.image.url).toBe(image.url);
    expect(merged[0]?.image.reviewState).toBe("reviewed");
  });

  it("does not let a remote cache image replace a local approved source image", () => {
    const seeded = buildSeedJobPostings().find((entry) => entry.image.url);
    if (!seeded || !seeded.image.url) {
      throw new Error("Test requires a local approved seed image");
    }
    const remoteImage = {
      url: "https://remote.example/cache-logo.png",
      sourceUrl: "https://remote.example/careers",
      provenance: "source_page" as const,
      reviewState: "reviewed" as const,
    };
    const cached = normalizeJobPosting({
      source: { ...seeded.source, image: remoteImage },
      sourceId: seeded.sourceId,
      externalId: seeded.externalId,
      title: seeded.title,
      employer: seeded.employer,
      url: seeded.url,
      applicationUrl: seeded.applicationUrl,
      location: seeded.location,
      freshness: "current",
      image: remoteImage,
    });

    const merged = reconcileJobPostings([seeded], [cached]);

    expect(merged[0]?.image.url).toBe(seeded.image.url);
    expect(merged[0]?.image.url).toMatch(/^\/jobs\/sources\//);
  });

  it("keeps validated seed provenance when a cache copy wins the tie", () => {
    const seed = Object.assign(
      posting({
        externalId: "seed-provenance",
        url: "https://example.com/jobs/seed-provenance",
        applicationUrl: "https://example.com/jobs/seed-provenance",
      }),
      {
        activeAtSource: true as const,
        checkedAt: "2026-08-10",
        validationEvidence: "HTTP 200 canonical detail",
        sourceProvenance: [
          {
            dataset: "wave3",
            validationFile: "opening-validation",
            sourceId: REGISTRY_SOURCE_ID,
            sourceTier: REGISTRY_SEED.sourceTier,
            organization: REGISTRY_SEED.organization,
            sourceUrl: REGISTRY_SEED.sourceUrl,
            openingUrl: "https://example.com/jobs/seed-provenance",
            applicationUrl: "https://example.com/jobs/seed-provenance",
            title: "Registered Nurse",
            pay: null,
            location: "Buffalo, NY",
            deadline: null,
            checkedAt: "2026-08-10",
          },
        ],
      },
    );
    const cached = posting({
      externalId: "seed-provenance",
      url: "https://example.com/jobs/seed-provenance",
      applicationUrl: "https://example.com/jobs/seed-provenance",
    });

    const merged = reconcileJobPostings([seed], [cached]);

    expect(merged[0]).toMatchObject({
      activeAtSource: true,
      checkedAt: "2026-08-10",
      validationEvidence: "HTTP 200 canonical detail",
    });
  });
});

describe("job posting cache gates", () => {
  it("writes a bounded healthy document only with deterministic active evidence", async () => {
    const captured: JobPostingCacheDocument[] = [];
    const adapter: JobPostingCacheAdapter = {
      readAll: vi.fn(async () => captured),
      writeSource: vi.fn(async (document) => {
        captured.push(document);
      }),
    };
    const oversizedPostings = Array.from(
      { length: MAX_CACHED_POSTINGS_PER_SOURCE + 5 },
      (_, index) =>
        posting({
          externalId: `req-${index}`,
          title: `Registered Nurse ${index}`,
          description: "x".repeat(MAX_CACHED_DESCRIPTION_LENGTH + 100),
        }),
    );

    const healthy = await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: oversizedPostings[0]?.source,
        postings: oversizedPostings,
        fetchedAt: READ_AT,
        scan: {
          deterministicNormalization: true,
          activeEvidence: true,
          method: "json-ld",
          endpoint: "https://example.com/jobs",
        },
      },
      adapter,
    );
    const quarantined = await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        postings: [posting({ externalId: "unverified" })],
        fetchedAt: READ_AT,
      },
      adapter,
    );

    expect(healthy.status).toBe("healthy");
    expect(healthy.postings).toHaveLength(MAX_CACHED_POSTINGS_PER_SOURCE);
    expect(healthy.postings[0]?.description).toHaveLength(
      MAX_CACHED_DESCRIPTION_LENGTH,
    );
    expect(healthy.postings[0]?.title).toHaveLength(
      "Registered Nurse 0".length,
    );
    expect(quarantined.status).toBe("quarantined");
  });

  it("bounds UTF-8-heavy fields below the Firestore document limit", async () => {
    const captured: JobPostingCacheDocument[] = [];
    const adapter: JobPostingCacheAdapter = {
      readAll: vi.fn(async () => captured),
      writeSource: vi.fn(async (document) => {
        captured.push(document);
      }),
    };
    const healthy = await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: posting().source,
        postings: [
          posting({
            title: "😀".repeat(4_000),
            description: "😀".repeat(4_000),
          }),
        ],
        fetchedAt: READ_AT,
        scan: { deterministicNormalization: true, activeEvidence: true },
      },
      adapter,
    );

    expect(healthy.postings[0]?.title?.length).toBeLessThanOrEqual(
      MAX_CACHED_TITLE_LENGTH,
    );
    expect(Buffer.byteLength(JSON.stringify(healthy))).toBeLessThanOrEqual(
      MAX_CACHE_DOCUMENT_BYTES,
    );
    expect(adapter.writeSource).toHaveBeenCalledTimes(1);
  });

  it("rejects unknown or mismatched source metadata before writing", async () => {
    const writeSource = vi.fn(async () => undefined);
    const adapter: JobPostingCacheAdapter = {
      readAll: vi.fn(async () => []),
      writeSource,
    };

    await expect(
      writeJobPostingCache(
        {
          sourceId: "not-in-registry",
          source: posting().source,
          postings: [posting()],
          scan: { deterministicNormalization: true, activeEvidence: true },
        },
        adapter,
      ),
    ).rejects.toThrow("unknown job source");
    await expect(
      writeJobPostingCache(
        {
          sourceId: REGISTRY_SOURCE_ID,
          source: {
            ...posting().source,
            sourceId: "different-source",
          },
          postings: [posting()],
          scan: { deterministicNormalization: true, activeEvidence: true },
        },
        adapter,
      ),
    ).rejects.toThrow("metadata does not match");
    expect(writeSource).not.toHaveBeenCalled();
  });

  it("rejects forged cache documents and unsafe image URLs", () => {
    expect(
      parseJobPostingCacheDocument({
        sourceId: "not-in-registry",
        source: { sourceId: "not-in-registry" },
        postings: [],
        fetchedAt: READ_AT.toISOString(),
        status: "healthy",
        scan: { deterministicNormalization: true, activeEvidence: true },
      }),
    ).toBeNull();
    expect(
      parseJobPostingCacheDocument({
        sourceId: REGISTRY_SOURCE_ID,
        source: { sourceId: REGISTRY_SOURCE_ID, id: "different-source" },
        postings: [],
        fetchedAt: READ_AT.toISOString(),
        status: "healthy",
        scan: { deterministicNormalization: true, activeEvidence: true },
      }),
    ).toBeNull();
    const registryMetadata = parseJobPostingCacheDocument({
      sourceId: REGISTRY_SOURCE_ID,
      source: {
        sourceId: REGISTRY_SOURCE_ID,
        id: REGISTRY_SOURCE_ID,
        organization: "forged organization",
        sourceTier: "secondary",
        sector: "technology",
        image: {
          url: "https://evil.example/logo.png",
          sourceUrl: "https://evil.example/careers",
          provenance: "source_page",
          reviewState: "reviewed",
        },
      },
      postings: [
        {
          sourceId: REGISTRY_SOURCE_ID,
          externalId: "forged-metadata",
          title: "Forged metadata",
          url: "https://example.com/jobs/forged-metadata",
          applicationUrl: "https://example.com/jobs/forged-metadata",
          sector: "technology",
          sourceTier: "secondary",
          freshness: "current",
        },
      ],
      fetchedAt: READ_AT.toISOString(),
      status: "healthy",
      scan: { deterministicNormalization: true, activeEvidence: true },
    });
    expect(registryMetadata?.source.organization).toBe(
      REGISTRY_SEED.organization,
    );
    expect(registryMetadata?.postings[0]?.sourceTier).toBe(
      registryMetadata?.source.sourceTier,
    );
    expect(registryMetadata?.postings[0]?.sector).toBe(
      registryMetadata?.source.sector,
    );
    const parsed = parseJobPostingCacheDocument({
      sourceId: REGISTRY_SOURCE_ID,
      source: { sourceId: REGISTRY_SOURCE_ID },
      postings: [
        {
          sourceId: REGISTRY_SOURCE_ID,
          externalId: "unsafe",
          title: "Unsafe",
          url: "https://example.com/jobs/unsafe",
          applicationUrl: "https://example.com/jobs/unsafe",
          image: {
            url: "javascript:alert(1)",
            sourceUrl: "https://evil.example/image.png",
            provenance: "third_party",
            reviewState: "unreviewed",
          },
          freshness: "current",
        },
      ],
      fetchedAt: READ_AT.toISOString(),
      status: "healthy",
      scan: { deterministicNormalization: true, activeEvidence: true },
    });
    expect(parsed?.postings[0]?.image.url).not.toBe("javascript:alert(1)");
    expect(parsed?.postings[0]?.sourceId).toBe(REGISTRY_SOURCE_ID);
  });

  it("does not publish a posting whose freshness is unknown", () => {
    expect(
      isPostingActiveAtRead(posting({ freshness: "unknown" }), READ_AT),
    ).toBe(false);
    expect(
      isPostingActiveAtRead(posting({ deadline: "2026-02-30" }), READ_AT),
    ).toBe(false);
  });

  it("does not replace a healthy source with quarantine or failure state", async () => {
    const captured: JobPostingCacheDocument[] = [];
    const adapter: JobPostingCacheAdapter = {
      readAll: vi.fn(async () => captured),
      writeSource: vi.fn(async (document) => {
        captured.splice(0, captured.length, document);
      }),
    };
    await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: posting().source,
        postings: [posting({ title: "Healthy role" })],
        fetchedAt: READ_AT,
        scan: { deterministicNormalization: true, activeEvidence: true },
      },
      adapter,
    );
    await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: posting().source,
        postings: [posting({ title: "Quarantined role" })],
        status: "quarantined",
        fetchedAt: READ_AT,
      },
      adapter,
    );
    await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: posting().source,
        postings: [],
        status: "failed",
        fetchedAt: READ_AT,
      },
      adapter,
    );

    expect(adapter.writeSource).toHaveBeenCalledTimes(1);
    expect(captured[0]?.status).toBe("healthy");
    expect(captured[0]?.postings[0]?.title).toBe("Healthy role");
  });

  it("publishes only fresh healthy scans and retains quarantine diagnostics", async () => {
    const cached = await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        source: {
          sourceId: REGISTRY_SOURCE_ID,
          organization: "Fresh Employer",
          sourceUrl: "https://fresh.example/careers",
          sourceTier: "canonical-employer",
          sector: "healthcare",
        },
        postings: [
          posting({
            externalId: "fresh-1",
            title: "Fresh Respiratory Therapist",
            url: "https://fresh.example/jobs/fresh-1",
            deadline: "2026-08-20",
          }),
        ],
        fetchedAt: READ_AT,
        scan: {
          deterministicNormalization: true,
          activeEvidence: true,
        },
      },
      adapterWith([]),
    );
    const quarantined = await writeJobPostingCache(
      {
        sourceId: REGISTRY_SOURCE_ID,
        postings: [posting({ externalId: "q-1", title: "Unverified Opening" })],
        fetchedAt: READ_AT,
      },
      adapterWith([]),
    );

    const result = await readJobSupply({
      now: READ_AT,
      cacheAdapter: adapterWith([cached, quarantined]),
    });

    expect(
      result.postings.some(
        (entry) => entry.title === "Fresh Respiratory Therapist",
      ),
    ).toBe(true);
    expect(
      result.postings.some((entry) => entry.title === "Unverified Opening"),
    ).toBe(false);
    expect(result.metadata.healthySourceCount).toBe(1);
    expect(result.metadata.quarantinedSourceCount).toBe(1);
  }, 15_000);

  it("degrades to active seed postings when Firestore/cache reads fail", async () => {
    const result = await readJobSupply({
      now: READ_AT,
      cacheAdapter: {
        readAll: vi.fn(async () => {
          throw new Error("cache unavailable");
        }),
        writeSource: vi.fn(async () => undefined),
      },
    });

    expect(result.metadata.cacheReadStatus).toBe("failed");
    expect(result.metadata.cacheError).toContain("cache unavailable");
    expect(result.postings.length).toBeGreaterThan(0);
  }, 15_000);
});
