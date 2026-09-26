import { describe, expect, it } from "vitest";

import { inspectContext } from "./context";
import {
  fixtureCorpus,
  fixtureReader,
  fixtureRecord,
  fixtureTime,
} from "./tests/fixtures";

const relation = {
  predicate: "published_by" as const,
  targetId: "reviewed-fixture-org",
  evidenceUrl: "https://fixture.invalid/organization",
};
const a = fixtureRecord({ domainId: "a", relations: [relation] });
const b = fixtureRecord({
  domainId: "b",
  kind: "job",
  requiresRevalidation: false,
  relations: [relation],
});
describe("source-backed context", () => {
  it("derives connections from shared canonical references without inferring a relationship", async () => {
    const result = await inspectContext(
      { id: a.id },
      fixtureReader([a, b]),
      fixtureTime,
    );
    expect(result.related).toHaveLength(1);
    expect(result.related[0]?.epistemicState).toBe("derived");
    expect(result.related[0]?.reason).toContain(
      "does not establish a partnership",
    );
    expect(result.related[0]?.sharedReferenceIds).toEqual([relation.targetId]);
  });
  it("does not connect equal names with different source identities", async () => {
    const other = fixtureRecord({
      domainId: "other",
      title: a.title,
      relations: [{ ...relation, targetId: "unrelated" }],
    });
    const result = await inspectContext(
      { id: a.id },
      fixtureReader([a, other]),
      fixtureTime,
    );
    expect(result.related).toHaveLength(0);
  });
  it("does not reconstruct an unavailable primary record", async () => {
    const result = await inspectContext(
      { id: a.id },
      { read: async () => fixtureCorpus([a, b]), revalidate: async () => null },
      fixtureTime,
    );
    expect(result.record).toBeNull();
    expect(result.related).toHaveLength(0);
  });
  it("checks the primary again after resolving neighbors", async () => {
    let primaryReads = 0;
    const result = await inspectContext(
      { id: a.id },
      {
        read: async () => fixtureCorpus([a, b]),
        revalidate: async (record) =>
          record.id === a.id && ++primaryReads > 1 ? null : record,
      },
      fixtureTime,
    );
    expect(result.record).toBeNull();
    expect(result.related).toHaveLength(0);
  });
  it("excludes expired neighbors and bounds the neighbor window", async () => {
    const expired = fixtureRecord({
      domainId: "expired",
      expiresOn: "2026-08-01",
      relations: [relation],
    });
    const records = [
      a,
      expired,
      ...Array.from({ length: 40 }, (_, index) =>
        fixtureRecord({ domainId: `related-${index}`, relations: [relation] }),
      ),
    ];
    const result = await inspectContext(
      { id: a.id, limit: 3 },
      fixtureReader(records),
      fixtureTime,
    );
    expect(result.related).toHaveLength(3);
    expect(result.related.some((item) => item.record.id === expired.id)).toBe(
      false,
    );
  });
});
