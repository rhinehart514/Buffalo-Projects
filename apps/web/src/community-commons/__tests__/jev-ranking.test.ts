import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { retrieveCandidates } from "../candidates";
import { assessmentOrder, evidenceFor, rankCandidates } from "../jev-ranking";
import type { IndexedPerson } from "../types";
import type { JevRunner } from "@/services/jev";
function person(id: string, expertise = ""): IndexedPerson {
  return {
    id,
    name: `Example ${id}`,
    collector: "researchers",
    organization: "Buffalo Test University",
    role: "Researcher",
    location: "",
    regional_tie: "historical",
    evidence_date: "2020",
    observed_at: "2026-01-01",
    claimCount: 0,
    searchFields: {
      name: `Example ${id}`,
      organization: "Buffalo Test University",
      expertise,
      regional_evidence: "Publication affiliation in 2020.",
    },
  };
}
const choiceAnswer = (
  labels: string[],
  selected: string,
  confidence = 0.9,
) => ({
  type: "choice",
  choice: selected,
  confidence,
  probabilities: Object.fromEntries(
    labels.map((label) => [
      label,
      label === selected ? 0.9 : 0.1 / (labels.length - 1),
    ]),
  ),
});
describe("JEV retrieval and typed ranking", () => {
  it("retrieves on meaningful words and favors rare expertise over common geography", () => {
    const index = Array.from({ length: 60 }, (_, i) =>
      person(String(i), i === 59 ? "robotics" : ""),
    );
    const found = retrieveCandidates(
      index,
      "Find people with robotics expertise in Buffalo",
      "",
    );
    expect(found.total).toBe(60);
    expect(found.candidates).toHaveLength(40);
    expect(found.candidates[0]?.person.id).toBe("59");
    expect(retrieveCandidates(index, "find people for me", "").total).toBe(0);
    expect(retrieveCandidates(index, "Buffalo", "developers").total).toBe(0);
  });
  it("bounds shared evidence and does not include private annotations", () => {
    const candidate = retrieveCandidates(
      [person("a", "x".repeat(3000))],
      "Buffalo",
      "",
    ).candidates[0]!;
    expect(evidenceFor(candidate)["expertise"]).toHaveLength(1000);
    expect(evidenceFor(candidate)).not.toHaveProperty("notes");
  });
  it("validates every answer and associates it with the fixed candidate identity", async () => {
    const candidates = retrieveCandidates(
      [person("a", "robotics")],
      "robotics",
      "",
    ).candidates;
    const fake = vi.fn((request: SystemOneRequest<Questions>) =>
      Promise.resolve({
        model: "test",
        usage: { input_tokens: 1, output_tokens: 1 },
        answers: Object.fromEntries(
          Object.entries(request.questions).map(([key, q]) => [
            key,
            choiceAnswer(
              Object.keys(q.criteria ?? {}),
              key.startsWith("field") ? "expertise" : "strong",
            ),
          ]),
        ),
      }),
    );
    const result = await rankCandidates(
      "robotics",
      candidates,
      fake as unknown as JevRunner,
    );
    expect(result).toEqual([
      { id: "a", relevance: "strong", confidence: 0.9, field: "expertise" },
    ]);
    expect(JSON.stringify(fake.mock.calls[0])).toContain(
      "does not establish current residence",
    );
  });
  it("rejects invented labels rather than passing them through to the interface", async () => {
    const fake = (() =>
      Promise.resolve({
        answers: {
          relevance_0: choiceAnswer(
            ["strong", "partial", "insufficient"],
            "invented",
          ),
        },
      })) as unknown as JevRunner;
    await expect(
      rankCandidates(
        "robotics",
        retrieveCandidates([person("a", "robotics")], "robotics", "")
          .candidates,
        fake,
      ),
    ).rejects.toThrow();
  });
  it("ranks confident partial evidence above uncertain strong labels", () => {
    const base = { id: "a", field: "expertise" as const };
    expect(
      assessmentOrder(
        { ...base, relevance: "partial", confidence: 0.9 },
        { ...base, relevance: "strong", confidence: 0.5 },
      ),
    ).toBeLessThan(0);
  });
});
