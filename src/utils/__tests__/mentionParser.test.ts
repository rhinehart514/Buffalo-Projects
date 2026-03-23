import { describe, expect, it } from "vitest";

import {
  buildMentionSuggestions,
  detectActiveTrigger,
  findMentionedUserIds,
  indexMentionCandidates,
  linkifyMentions,
  toMentionHandle,
} from "@/utils/mentionParser";
import type { MentionCandidate } from "@/utils/mentionParser";

const sampleCandidates: MentionCandidate[] = [
  { id: "u1", displayName: "Alice Smith", handle: "alice_smith" },
  { id: "u2", displayName: "Bob Jones" },
  {
    id: "u3",
    displayName: "Charlie Brown",
    handle: "charlie",
    avatarUrl: "https://img.test/charlie.png",
  },
];

describe("toMentionHandle", () => {
  it("converts display name to lowercase handle", () => {
    const handle = toMentionHandle("Alice Smith");
    expect(handle).toMatch(/^[a-z0-9_]+$/);
    expect(handle).toContain("alice");
  });

  it("strips special characters", () => {
    const handle = toMentionHandle("John O'Brien-Doe");
    expect(handle).not.toContain("'");
    expect(handle).not.toContain("-");
  });

  it("handles empty string", () => {
    const handle = toMentionHandle("");
    // createSlug returns random id for empty — handle should still be lowercase alphanumeric
    expect(handle).toMatch(/^[a-z0-9_]*$/);
  });
});

describe("indexMentionCandidates", () => {
  it("indexes candidates by handle", () => {
    const index = indexMentionCandidates(sampleCandidates);
    expect(index.get("alice_smith")).toBeDefined();
    expect(index.get("alice_smith")!.id).toBe("u1");
  });

  it("generates handle from displayName when handle is missing", () => {
    const index = indexMentionCandidates(sampleCandidates);
    // Bob Jones has no handle — should be generated from displayName
    const bobEntry = Array.from(index.values()).find((c) => c.id === "u2");
    expect(bobEntry).toBeDefined();
    expect(bobEntry!.handle.length).toBeGreaterThan(0);
  });

  it("preserves avatarUrl when present", () => {
    const index = indexMentionCandidates(sampleCandidates);
    expect(index.get("charlie")!.avatarUrl).toBe(
      "https://img.test/charlie.png",
    );
  });

  it("omits avatarUrl when not present", () => {
    const index = indexMentionCandidates(sampleCandidates);
    expect(index.get("alice_smith")!.avatarUrl).toBeUndefined();
  });

  it("handles empty candidates list", () => {
    const index = indexMentionCandidates([]);
    expect(index.size).toBe(0);
  });
});

describe("detectActiveTrigger", () => {
  it("detects @ at cursor position", () => {
    expect(detectActiveTrigger("hello @al", 9)).toBe("al");
  });

  it("detects @ with empty query", () => {
    expect(detectActiveTrigger("hello @", 7)).toBe("");
  });

  it("returns null when no @ before cursor", () => {
    expect(detectActiveTrigger("hello world", 11)).toBeNull();
  });

  it("returns null when @ is not right before cursor", () => {
    expect(detectActiveTrigger("hello @alice world", 18)).toBeNull();
  });

  it("only looks at text before cursor", () => {
    expect(detectActiveTrigger("before @after", 7)).toBeNull();
  });

  it("handles cursor at start", () => {
    expect(detectActiveTrigger("@test", 1)).toBe("");
  });
});

describe("findMentionedUserIds", () => {
  it("finds mentioned users", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("Hey @alice_smith check this", index);
    expect(ids).toContain("u1");
  });

  it("returns empty array for no mentions", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("no mentions here", index);
    expect(ids).toEqual([]);
  });

  it("finds multiple mentions", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("@alice_smith and @charlie", index);
    expect(ids).toContain("u1");
    expect(ids).toContain("u3");
  });

  it("deduplicates repeated mentions", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("@alice_smith @alice_smith", index);
    expect(ids).toHaveLength(1);
  });

  it("ignores unknown handles", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("@unknown_person", index);
    expect(ids).toEqual([]);
  });

  it("is case insensitive", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const ids = findMentionedUserIds("@ALICE_SMITH", index);
    expect(ids).toContain("u1");
  });
});

describe("linkifyMentions", () => {
  it("converts known mentions to markdown links", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const result = linkifyMentions("hey @alice_smith", index);
    expect(result).toContain("[");
    expect(result).toContain("/profiles/alice_smith");
  });

  it("leaves unknown mentions unchanged", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const result = linkifyMentions("hey @unknown_person", index);
    expect(result).toBe("hey @unknown_person");
  });

  it("uses custom basePath", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const result = linkifyMentions("@alice_smith", index, {
      basePath: "/users",
    });
    expect(result).toContain("/users/alice_smith");
  });

  it("handles text with no mentions", () => {
    const index = indexMentionCandidates(sampleCandidates);
    expect(linkifyMentions("plain text", index)).toBe("plain text");
  });
});

describe("buildMentionSuggestions", () => {
  it("returns all candidates for empty search", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const suggestions = buildMentionSuggestions("", index);
    expect(suggestions.length).toBe(sampleCandidates.length);
  });

  it("filters by handle prefix", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const suggestions = buildMentionSuggestions("ali", index);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].id).toBe("u1");
  });

  it("filters by displayName substring", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const suggestions = buildMentionSuggestions("brown", index);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].id).toBe("u3");
  });

  it("is case insensitive", () => {
    const index = indexMentionCandidates(sampleCandidates);
    const suggestions = buildMentionSuggestions("CHARLIE", index);
    expect(suggestions.length).toBe(1);
  });

  it("limits to 8 results", () => {
    const manyCandidates = Array.from({ length: 20 }, (_, i) => ({
      id: `u${i}`,
      displayName: `User ${i}`,
      handle: `user${i}`,
    }));
    const index = indexMentionCandidates(manyCandidates);
    const suggestions = buildMentionSuggestions("", index);
    expect(suggestions.length).toBe(8);
  });
});
