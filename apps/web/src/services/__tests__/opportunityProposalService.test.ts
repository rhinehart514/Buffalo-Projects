import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Opportunity } from "@/data/buffalo-opportunities";

// ── Hoisted mocks: an in-memory Firestore + the Anthropic client ─────────────
const { store, mockAdminDb, mockCreateMessage } = vi.hoisted(() => {
  const _store = new Map<string, Map<string, Record<string, unknown>>>();

  function coll(name: string): Map<string, Record<string, unknown>> {
    let c = _store.get(name);
    if (!c) {
      c = new Map();
      _store.set(name, c);
    }
    return c;
  }

  function makeCollection(name: string) {
    const c = coll(name);
    const api: Record<string, unknown> = {
      doc: (id: string) => ({
        get: async () => ({
          exists: c.has(id),
          id,
          data: () => c.get(id),
        }),
        set: async (
          data: Record<string, unknown>,
          opts?: { merge?: boolean },
        ) => {
          const prev = opts?.merge ? (c.get(id) ?? {}) : {};
          c.set(id, { ...prev, ...data });
        },
      }),
      where: (field: string, _op: string, value: unknown) => {
        const filtered = [...c.entries()].filter(([, v]) => v[field] === value);
        const queryApi: Record<string, unknown> = {
          limit: (_n: number) => queryApi,
          get: async () => ({
            docs: filtered.map(([id, v]) => ({ id, data: () => v })),
          }),
        };
        return queryApi;
      },
    };
    return api;
  }

  return {
    store: _store,
    mockAdminDb: { collection: (name: string) => makeCollection(name) },
    mockCreateMessage: vi.fn(),
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: mockAdminDb,
  adminAuth: {},
}));

vi.mock("@/services/anthropicClient", async () => {
  const actual = await vi.importActual<
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- vi.importActual mock type
    typeof import("@/services/anthropicClient")
  >("@/services/anthropicClient");
  return { ...actual, createMessage: mockCreateMessage };
});

import {
  buildTailOpportunity,
  decideProposal,
  enqueueProposal,
  evidenceQuoteIsGrounded,
  getProposal,
  listProposals,
  normalizeForVerbatimMatch,
  passesAutoFillGate,
  proposeStatusFromChange,
  type DiscoveryCandidate,
  type OpportunityProposal,
} from "@/services/opportunityProposalService";

const NOW = new Date("2026-06-14T00:00:00.000Z");

const OPP: Opportunity = {
  id: "z80-spring",
  name: "Z80 Spring 2026",
  type: "accelerator",
  host: "Z80 Labs",
  description: "An accelerator",
  award: "Pre-seed",
  deadlineOrCadence: "Apply by March 1, 2026",
  eligibility: "Early founders",
  geography: "wny-local",
  stage: "early-founder",
  skillTags: ["software"],
  status: "open-2026",
  priority: "P0",
  sourceUrl: "https://z80labs.com/apply",
  lastVerified: "2026-06-08",
  deadline: null,
  isRolling: false,
};

beforeEach(() => {
  store.clear();
  mockCreateMessage.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── The mechanical gate (pure, exhaustive) ──────────────────────────────────

describe("passesAutoFillGate — the non-bypassable HTTP-200 + verbatim gate", () => {
  const DEADLINE = "Applications close November 15, 2026";
  const PAGE = `Welcome to the program.\nApplications close November 15, 2026.\nApply now.`;

  it("passes when HTTP 200 AND the deadline appears verbatim in the page", () => {
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: PAGE,
        claimedDeadline: DEADLINE,
      }),
    ).toEqual({ passed: true, reason: "" });
  });

  it("rejects a non-200 status even when the deadline is present", () => {
    expect(
      passesAutoFillGate({
        httpStatus: 404,
        pageText: PAGE,
        claimedDeadline: DEADLINE,
      }),
    ).toEqual({ passed: false, reason: "http-not-200" });
    expect(
      passesAutoFillGate({
        httpStatus: 301,
        pageText: PAGE,
        claimedDeadline: DEADLINE,
      }).passed,
    ).toBe(false);
    expect(
      passesAutoFillGate({
        httpStatus: 0,
        pageText: PAGE,
        claimedDeadline: DEADLINE,
      }).reason,
    ).toBe("http-not-200");
  });

  it("rejects an empty deadline (nothing to verify = fabrication risk)", () => {
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: PAGE,
        claimedDeadline: "   ",
      }),
    ).toEqual({ passed: false, reason: "empty-deadline" });
  });

  it("rejects when the claimed deadline is NOT in the page (fabricated)", () => {
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: PAGE,
        claimedDeadline: "Applications close December 31, 2026",
      }),
    ).toEqual({ passed: false, reason: "deadline-not-found-verbatim" });
  });

  it("tolerates whitespace/case differences but NOT different words", () => {
    // Whitespace collapse + case-insensitivity is the only relaxation.
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: "Closes   on\n\nApril 5, 2027 sharp",
        claimedDeadline: "closes on April 5, 2027",
      }).passed,
    ).toBe(true);
    // A near-miss with a changed token must still fail.
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: "Closes on April 5, 2027",
        claimedDeadline: "Closes on April 6, 2027",
      }).passed,
    ).toBe(false);
  });

  it("rejects an empty page (dead/empty body) under HTTP 200", () => {
    expect(
      passesAutoFillGate({
        httpStatus: 200,
        pageText: "",
        claimedDeadline: DEADLINE,
      }).passed,
    ).toBe(false);
  });
});

describe("normalizeForVerbatimMatch", () => {
  it("collapses whitespace and lowercases", () => {
    expect(normalizeForVerbatimMatch("  Hello   \n World ")).toBe(
      "hello world",
    );
  });
  it("returns empty for whitespace-only input", () => {
    expect(normalizeForVerbatimMatch("   \n\t ")).toBe("");
  });
});

describe("evidenceQuoteIsGrounded", () => {
  it("true only when the quote is a verbatim substring of the page", () => {
    const page = "The program is now closed for the 2026 cycle.";
    expect(evidenceQuoteIsGrounded("now closed for the 2026 cycle", page)).toBe(
      true,
    );
    expect(evidenceQuoteIsGrounded("now open for applications", page)).toBe(
      false,
    );
    expect(evidenceQuoteIsGrounded("", page)).toBe(false);
  });
});

// ── Flat-JSON change-detect extraction (LLM mocked) ─────────────────────────

describe("proposeStatusFromChange — quote-required flat-JSON extraction", () => {
  const PAGE_CLOSED =
    "Thank you for your interest. Applications for 2026 are now closed.";

  it("PROPOSES a pending status flip when the page says closed AND the quote is grounded", async () => {
    mockCreateMessage.mockResolvedValue({
      content: JSON.stringify({
        closed: true,
        evidenceQuote: "Applications for 2026 are now closed",
      }),
      usage: {},
      stopReason: "end_turn",
    });

    const proposal = await proposeStatusFromChange(
      { opportunity: OPP, pageText: PAGE_CLOSED },
      NOW,
    );

    expect(proposal).not.toBeNull();
    expect(proposal?.kind).toBe("status-update");
    expect(proposal?.status).toBe("pending");
    expect(proposal?.opportunityId).toBe("z80-spring");
    expect(proposal?.proposedPatch?.status).toBe("closed-change-detected");
    expect(proposal?.evidenceQuote).toBe(
      "Applications for 2026 are now closed",
    );
    // It NEVER returns an applied/confirmed proposal — only pending.
    expect(proposal?.proposedStatus).toBe("closed-change-detected");
  });

  it("returns null when the model says it is NOT closed (no proposal)", async () => {
    mockCreateMessage.mockResolvedValue({
      content: JSON.stringify({ closed: false, evidenceQuote: "" }),
      usage: {},
      stopReason: "end_turn",
    });
    const proposal = await proposeStatusFromChange(
      { opportunity: OPP, pageText: "Applications are open!" },
      NOW,
    );
    expect(proposal).toBeNull();
  });

  it("DROPS the proposal when the model's quote is NOT in the page (hallucination guard)", async () => {
    mockCreateMessage.mockResolvedValue({
      content: JSON.stringify({
        closed: true,
        evidenceQuote: "This deadline was never on the page",
      }),
      usage: {},
      stopReason: "end_turn",
    });
    const proposal = await proposeStatusFromChange(
      { opportunity: OPP, pageText: PAGE_CLOSED },
      NOW,
    );
    expect(proposal).toBeNull();
  });

  it("returns null on unparseable model output (never throws)", async () => {
    mockCreateMessage.mockResolvedValue({
      content: "not json at all",
      usage: {},
      stopReason: "end_turn",
    });
    const proposal = await proposeStatusFromChange(
      { opportunity: OPP, pageText: PAGE_CLOSED },
      NOW,
    );
    expect(proposal).toBeNull();
  });
});

// ── Tail opportunity construction ───────────────────────────────────────────

describe("buildTailOpportunity", () => {
  const CANDIDATE: DiscoveryCandidate = {
    slug: "acme-fellowship",
    name: "ACME Fellowship",
    host: "ACME",
    description: "A national fellowship",
    award: "$10k",
    claimedDeadline: "Apply by October 1, 2026",
    eligibility: "US residents",
    skillTags: ["research"],
    sourceUrl: "https://acme.org/fellowship",
  };

  it("ALWAYS builds a national-geography listing (never the local core)", () => {
    const opp = buildTailOpportunity(CANDIDATE, NOW);
    expect(opp.geography).toBe("national");
    expect(opp.id).toBe("discovered-acme-fellowship");
    // The verbatim deadline is preserved exactly as displayed-and-gated text.
    expect(opp.deadlineOrCadence).toBe("Apply by October 1, 2026");
    expect(opp.status).toBe("open-discovered");
    expect(opp.priority).toBe("P3");
  });
});

// ── Queue transitions (confirm / reject), against the in-memory store ───────

describe("queue transitions — enqueue / list / decide", () => {
  function pending(id: string): OpportunityProposal {
    return {
      id,
      kind: "status-update",
      status: "pending",
      opportunityId: "z80-spring",
      opportunityName: "Z80 Spring 2026",
      sourceUrl: "https://z80labs.com/apply",
      evidenceQuote: "now closed",
      summary: "Propose closing",
      proposedStatus: "closed-change-detected",
      proposedPatch: { status: "closed-change-detected" },
      source: "change-detect",
      createdAt: NOW.toISOString(),
    };
  }

  it("enqueues as pending and lists it", async () => {
    await enqueueProposal(pending("p1"));
    const list = await listProposals("pending");
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe("p1");
    expect(list[0]?.status).toBe("pending");
  });

  it("confirm transitions pending → confirmed and stamps the human", async () => {
    await enqueueProposal(pending("p2"));
    const decided = await decideProposal("p2", "confirm", "admin-uid", NOW);
    expect(decided?.status).toBe("confirmed");
    expect(decided?.decidedBy).toBe("admin-uid");
    expect(decided?.decidedAt).toBe(NOW.toISOString());
    // It's no longer pending.
    expect(await listProposals("pending")).toHaveLength(0);
    expect(await listProposals("confirmed")).toHaveLength(1);
  });

  it("reject transitions pending → rejected", async () => {
    await enqueueProposal(pending("p3"));
    const decided = await decideProposal("p3", "reject", "admin-uid", NOW);
    expect(decided?.status).toBe("rejected");
    expect(await listProposals("pending")).toHaveLength(0);
  });

  it("NEVER re-decides an already-decided proposal (no double-apply)", async () => {
    await enqueueProposal(pending("p4"));
    await decideProposal("p4", "confirm", "admin-uid", NOW);
    const second = await decideProposal("p4", "reject", "other-admin", NOW);
    expect(second).toBeNull();
    const stored = await getProposal("p4");
    // Stays confirmed — the second decision was a no-op.
    expect(stored?.status).toBe("confirmed");
    expect(stored?.decidedBy).toBe("admin-uid");
  });

  it("returns null deciding a non-existent proposal", async () => {
    expect(await decideProposal("missing", "confirm", "a", NOW)).toBeNull();
  });
});
