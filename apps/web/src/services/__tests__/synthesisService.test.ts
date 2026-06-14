import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── Hoisted mocks for the two LLM clients ────────────────────────────
const { mockGeminiGenerateJSON, mockCreateMessage } = vi.hoisted(() => ({
  mockGeminiGenerateJSON: vi.fn(),
  mockCreateMessage: vi.fn(),
}));

vi.mock("../geminiClient", async () => {
  const actual =
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- vi.importActual mock type
    await vi.importActual<typeof import("../geminiClient")>("../geminiClient");
  return {
    ...actual,
    geminiGenerateJSON: mockGeminiGenerateJSON,
    isGeminiConfigured: () => true,
  };
});

vi.mock("../anthropicClient", async () => {
  const actual =
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- vi.importActual mock type
    await vi.importActual<typeof import("../anthropicClient")>(
      "../anthropicClient",
    );
  return {
    ...actual,
    createMessage: mockCreateMessage,
  };
});

import {
  buildClusterPrompt,
  buildFramingPrompt,
  buildIdentityPrompt,
  clusterProjects,
  CLUSTER_SYSTEM_INSTRUCTION,
  frameProject,
  FRAMING_SYSTEM_INSTRUCTION,
  IDENTITY_SYSTEM_PROMPT,
  normalizeFraming,
  normalizeIdentity,
  reconcileClusterOutput,
  synthesizeIdentity,
  workWeight,
} from "../synthesisService";
import type { RawItem, SynthesisProject } from "@/types/synthesis";

const ITEMS: RawItem[] = [
  {
    id: "i1",
    type: "github",
    title: "civic-map",
    description: "A map of Buffalo civic services.",
    sourceUrl: "https://github.com/jane/civic-map",
    evidenceLinks: ["https://github.com/jane/civic-map"],
  },
  {
    id: "i2",
    type: "url",
    title: "Civic Map live demo",
    description: "Deployed civic map.",
    sourceUrl: "https://civic-map.example.com",
  },
  {
    id: "i3",
    type: "text",
    title: "Notes app",
    description: "A small notes app.",
  },
];

const PROJECT: SynthesisProject = {
  id: "p1",
  title: "Civic Map",
  description: "A map of Buffalo civic services.",
  sourceItemIds: ["i1", "i2"],
  evidenceTrack: "code",
  tags: ["maps", "civic"],
  confidence: 0.9,
};

beforeEach(() => {
  vi.clearAllMocks();
  // synthesizeIdentity gates on ANTHROPIC_API_KEY (read directly from env);
  // the Claude client itself is mocked, so any non-empty value unblocks it.
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// ── Prompt builders ──────────────────────────────────────────────────

describe("prompt builders", () => {
  it("cluster prompt includes every item id and a flat-JSON instruction", () => {
    const prompt = buildClusterPrompt(ITEMS);
    expect(prompt).toContain('"i1"');
    expect(prompt).toContain('"i2"');
    expect(prompt).toContain('"i3"');
    expect(prompt).toContain("sourceItemIds");
    expect(CLUSTER_SYSTEM_INSTRUCTION).toMatch(/FLAT JSON/i);
    expect(CLUSTER_SYSTEM_INSTRUCTION).toMatch(/FAITHFUL/i);
  });

  it("identity prompt computes register as the more generous of slider vs work-weight", () => {
    const prompt = buildIdentityPrompt(ITEMS, [PROJECT], { stageSlider: 0.9 });
    // slider 0.9 dominates the modest work-weight → register 0.90
    expect(prompt).toContain("register to write at (the more generous");
    expect(prompt).toContain("0.90");
    expect(IDENTITY_SYSTEM_PROMPT).toMatch(/needsQuestion/);
    expect(IDENTITY_SYSTEM_PROMPT).toMatch(/never invent a persona/i);
  });

  it("identity prompt threads intent as flavor only", () => {
    const prompt = buildIdentityPrompt(ITEMS, [PROJECT], {
      intent: "find a co-founder",
    });
    expect(prompt).toContain("find a co-founder");
    expect(prompt).toContain("flavor only");
  });

  it("framing prompt scopes to the project's own source items", () => {
    const prompt = buildFramingPrompt(PROJECT, ITEMS);
    expect(prompt).toContain("civic-map"); // i1, in sourceItemIds
    expect(prompt).not.toContain("Notes app"); // i3, not in this project
    expect(FRAMING_SYSTEM_INSTRUCTION).toMatch(/FAITHFUL/i);
  });
});

// ── work-weight ──────────────────────────────────────────────────────

describe("workWeight", () => {
  it("is 0 for no work and rises with projects/items/evidence", () => {
    expect(workWeight([], [])).toBe(0);
    const heavy = workWeight(ITEMS, [PROJECT]);
    expect(heavy).toBeGreaterThan(0);
    expect(heavy).toBeLessThanOrEqual(1);
  });
});

// ── Cluster reconciliation (the provenance guard) ────────────────────

describe("reconcileClusterOutput", () => {
  const validIds = new Set(["i1", "i2", "i3"]);

  it("drops invented sourceItemIds and recovers forgotten items as unmerged", () => {
    const out = {
      projects: [
        {
          id: "p1",
          title: "Civic Map",
          description: "desc",
          sourceItemIds: ["i1", "i2", "GHOST"], // GHOST never existed
          evidenceTrack: "code",
          tags: ["maps"],
          confidence: 0.8,
        },
      ],
      unmergedItemIds: [],
    };
    const result = reconcileClusterOutput(out, validIds);
    expect(result.projects[0]!.sourceItemIds).toEqual(["i1", "i2"]);
    // i3 was never claimed → recovered as unmerged even though model omitted it
    expect(result.unmergedItemIds).toEqual(["i3"]);
  });

  it("drops a project left with no real provenance", () => {
    const out = {
      projects: [
        {
          id: "p1",
          title: "Hallucinated",
          sourceItemIds: ["GHOST"],
          confidence: 0.9,
        },
      ],
    };
    const result = reconcileClusterOutput(out, validIds);
    expect(result.projects).toHaveLength(0);
    expect(result.unmergedItemIds).toEqual(["i1", "i2", "i3"]);
  });

  it("never lets two projects claim the same item", () => {
    const out = {
      projects: [
        { id: "a", title: "A", sourceItemIds: ["i1"], confidence: 0.5 },
        { id: "b", title: "B", sourceItemIds: ["i1", "i2"], confidence: 0.5 },
      ],
    };
    const result = reconcileClusterOutput(out, validIds);
    expect(result.projects[0]!.sourceItemIds).toEqual(["i1"]);
    expect(result.projects[1]!.sourceItemIds).toEqual(["i2"]); // i1 already claimed
  });

  it("coerces an unknown evidenceTrack to a valid default", () => {
    const out = {
      projects: [
        {
          id: "p1",
          title: "X",
          sourceItemIds: ["i1"],
          evidenceTrack: "nonsense",
          confidence: 0.5,
        },
      ],
    };
    const result = reconcileClusterOutput(out, validIds);
    expect(result.projects[0]!.evidenceTrack).toBe("code");
  });
});

describe("clusterProjects", () => {
  it("returns empty for empty input without calling the model", async () => {
    const result = await clusterProjects([]);
    expect(result).toEqual({ projects: [], unmergedItemIds: [] });
    expect(mockGeminiGenerateJSON).not.toHaveBeenCalled();
  });

  it("calls Gemini and reconciles the output against real ids", async () => {
    mockGeminiGenerateJSON.mockResolvedValueOnce({
      projects: [
        {
          id: "p1",
          title: "Civic Map",
          description: "civic services map",
          sourceItemIds: ["i1", "i2"],
          evidenceTrack: "code",
          tags: ["civic"],
          confidence: 0.9,
        },
      ],
      unmergedItemIds: ["i3"],
    });
    const result = await clusterProjects(ITEMS);
    expect(mockGeminiGenerateJSON).toHaveBeenCalledOnce();
    expect(result.projects).toHaveLength(1);
    expect(result.projects[0]!.sourceItemIds).toEqual(["i1", "i2"]);
    expect(result.unmergedItemIds).toEqual(["i3"]);
  });
});

// ── Identity normalization (honesty valve) ───────────────────────────

describe("normalizeIdentity", () => {
  it("server owns the register number regardless of model output", () => {
    const identity = normalizeIdentity(
      { register: 0.1, throughLine: "You build civic tools.", stats: [] },
      0.85,
    );
    expect(identity.register).toBe(0.85);
  });

  it("keeps only well-formed stats, capped at 3", () => {
    const identity = normalizeIdentity(
      {
        throughLine: "civic builder",
        stats: [
          { label: "Shipped", value: "7" },
          { label: "", value: "x" }, // dropped — no label
          { label: "Busiest", value: "March" },
          { label: "Track", value: "civic" },
          { label: "Extra", value: "drop me" }, // over cap of 3
        ],
      },
      0.5,
    );
    expect(identity.stats).toHaveLength(3);
    expect(identity.stats[0]).toEqual({ label: "Shipped", value: "7" });
  });

  it("honors the model's needsQuestion valve and supplies a fallback question", () => {
    const identity = normalizeIdentity(
      { throughLine: "", stats: [], needsQuestion: true },
      0.2,
    );
    expect(identity.needsQuestion).toBe(true);
    expect(identity.question).toBeTruthy();
  });

  it("fires the valve when the read is hollow even if the model didn't flag it", () => {
    const identity = normalizeIdentity(
      { throughLine: "", stats: [], needsQuestion: false },
      0.2,
    );
    expect(identity.needsQuestion).toBe(true);
    expect(identity.question).toBeTruthy();
  });

  it("omits the question when the read is real", () => {
    const identity = normalizeIdentity(
      {
        throughLine: "You build civic tools for Buffalo.",
        stats: [{ label: "Shipped", value: "7" }],
        needsQuestion: false,
      },
      0.7,
    );
    expect(identity.needsQuestion).toBe(false);
    expect(identity.question).toBeUndefined();
  });
});

describe("synthesizeIdentity", () => {
  it("calls strong Claude and normalizes the JSON, owning the register", async () => {
    mockCreateMessage.mockResolvedValueOnce({
      content: JSON.stringify({
        register: 0.1,
        throughLine: "You build civic tools for Buffalo.",
        stats: [{ label: "Shipped", value: "2" }],
        needsQuestion: false,
      }),
      usage: {},
      stopReason: "end_turn",
    });
    const identity = await synthesizeIdentity(ITEMS, [PROJECT], {
      stageSlider: 0.9,
    });
    expect(mockCreateMessage).toHaveBeenCalledOnce();
    // register = max(slider 0.9, work-weight) → server overrides the 0.1
    expect(identity.register).toBeGreaterThanOrEqual(0.9);
    expect(identity.throughLine).toContain("civic");
  });

  it("parses Claude output wrapped in a markdown code fence", async () => {
    mockCreateMessage.mockResolvedValueOnce({
      content:
        "```json\n" +
        JSON.stringify({
          throughLine: "x",
          stats: [{ label: "a", value: "b" }],
          needsQuestion: false,
        }) +
        "\n```",
      usage: {},
      stopReason: "end_turn",
    });
    const identity = await synthesizeIdentity(ITEMS, [PROJECT], {});
    expect(identity.throughLine).toBe("x");
  });
});

// ── Framing normalization ────────────────────────────────────────────

describe("normalizeFraming", () => {
  it("keeps only known angles with real text, deduped", () => {
    const framing = normalizeFraming(
      {
        framings: [
          { angle: "build", text: "Built a civic map." },
          { angle: "build", text: "dup angle dropped" },
          { angle: "impact", text: "Helped residents find services." },
          { angle: "nonsense", text: "unknown angle dropped" },
          { angle: "growth", text: "" }, // empty text dropped
        ],
      },
      "p1",
    );
    expect(framing.projectId).toBe("p1");
    expect(framing.framings).toEqual([
      { angle: "build", text: "Built a civic map." },
      { angle: "impact", text: "Helped residents find services." },
    ]);
  });
});

describe("frameProject", () => {
  it("calls Gemini and normalizes framings", async () => {
    mockGeminiGenerateJSON.mockResolvedValueOnce({
      framings: [{ angle: "build", text: "Built a civic map." }],
    });
    const framing = await frameProject(PROJECT, ITEMS);
    expect(mockGeminiGenerateJSON).toHaveBeenCalledOnce();
    expect(framing.framings).toHaveLength(1);
    expect(framing.framings[0]!.angle).toBe("build");
  });
});
