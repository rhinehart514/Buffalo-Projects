import {
  discoverInputSchema,
  type Corpus,
  type IntelligenceRecord,
  type PublicCorpusReader,
} from "../contracts";
import { sealRecord } from "../identity";

export const fixtureTime = new Date("2026-09-22T15:00:00.000Z");
export const fixtureInput = discoverInputSchema.parse({
  request: "CAD physical hardware fabrication",
});
export function fixtureRecord(
  overrides: Partial<Omit<IntelligenceRecord, "id" | "version">> = {},
): IntelligenceRecord {
  return sealRecord({
    kind: "ask",
    domainId: "synthetic-cad-ask",
    title: "CAD help for a sensor enclosure",
    summary:
      "Synthetic fixture. A published request for CAD help on a physical hardware prototype. Fabrication help is useful.",
    organization: "Synthetic fixture organization",
    location: "Buffalo, New York",
    coordinates: { latitude: 42.9, longitude: -78.87 },
    startsOn: null,
    expiresOn: "2026-10-01",
    url: "https://fixture.invalid/ask/cad",
    actionUrl: "https://fixture.invalid/ask/cad/respond",
    evidence: [
      {
        sourceId: "fixture-source",
        name: "Synthetic fixture publisher",
        url: "https://fixture.invalid/source",
        observedAt: "2026-09-21T16:00:00.000Z",
        state: "declared",
      },
    ],
    relations: [],
    visibility: "public",
    requiresRevalidation: true,
    ...overrides,
  });
}
export const fixtureRecords = [
  fixtureRecord(),
  fixtureRecord({
    kind: "event",
    domainId: "synthetic-cad-class",
    title: "CAD and fabrication workshop",
    summary: "Synthetic fixture: hands-on CAD and CNC fabrication class.",
    startsOn: "2026-09-27",
    expiresOn: "2026-09-27",
    requiresRevalidation: false,
  }),
  fixtureRecord({
    kind: "job",
    domainId: "synthetic-cnc-job",
    title: "CNC machinist",
    summary: "Synthetic fixture: CNC machining and manufacturing.",
    expiresOn: null,
    requiresRevalidation: false,
  }),
  fixtureRecord({
    kind: "event",
    domainId: "synthetic-expired",
    title: "CAD hardware night, ended",
    startsOn: "2026-08-01",
    expiresOn: "2026-08-01",
    requiresRevalidation: false,
  }),
  fixtureRecord({
    kind: "job",
    domainId: "synthetic-other-job",
    title: "Bookkeeper",
    summary: "Synthetic fixture: accounting and reconciliation.",
    requiresRevalidation: false,
  }),
];
export function fixtureCorpus(
  records: readonly IntelligenceRecord[] = fixtureRecords,
): Corpus {
  return {
    records,
    coverage: [
      {
        kind: "ask",
        status: "available",
        count: records.filter((record) => record.kind === "ask").length,
        detail: "Synthetic test fixtures only; not Buffalo inventory.",
      },
    ],
  };
}
export function fixtureReader(
  records: readonly IntelligenceRecord[] = fixtureRecords,
): PublicCorpusReader {
  return {
    read: () => Promise.resolve(fixtureCorpus(records)),
    revalidate: (record) =>
      Promise.resolve(records.find((value) => value.id === record.id) ?? null),
  };
}
