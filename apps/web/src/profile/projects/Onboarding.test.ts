import { describe, expect, it } from "vitest";

import { pastedRepos } from "./Onboarding";
import { amountWords } from "./Route";

import { AGENT_LINE } from "@/builders/agentLine";

describe("bringing projects in", () => {
  it("gives the agent the whole job in one line, so it needs no page", () => {
    expect(AGENT_LINE).toBe(
      "Bring my projects into Buffalo Projects: find the public GitHub repos I'm working on (at most 6, as owner/name, from my folders' git remotes) and give me https://buffaloprojects.com/projects?bring=owner/name,owner/name with them filled in. Full steps: buffaloprojects.com/bring.md",
    );
  });

  it("reads the repositories out of what was pasted", () => {
    expect(
      pastedRepos(
        "https://buffaloprojects.com/projects?bring=ada/engine,ada/notes",
      ),
    ).toEqual(["ada/engine", "ada/notes"]);
    expect(pastedRepos("github.com/ada/engine")).toEqual(["ada/engine"]);
    // A sentence that only mentions a slash names no repository.
    expect(pastedRepos("an a/b testing tool")).toEqual([]);
    expect(pastedRepos("")).toEqual([]);
  });

  it("says stated amounts in whole dollars, and the programs that state none", () => {
    const award = (amount: number) => ({ amount, said: "", quote: "" });
    expect(
      amountWords([
        { kind: "loan", award: award(100_000) },
        { kind: "loan", award: award(20_000) },
        { kind: "investment", award: null },
        { kind: "program", award: null },
      ]),
    ).toEqual([
      "Loans up to $100,000 from two programs.",
      "The other two state no amount.",
    ]);
    expect(amountWords([{ kind: "grant", award: award(5_000) }])).toEqual([
      "Grants up to $5,000.",
    ]);
    expect(amountWords([{ kind: "accelerator", award: null }])).toEqual([]);
  });
});
