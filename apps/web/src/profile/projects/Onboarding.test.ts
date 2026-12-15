import { describe, expect, it } from "vitest";

import { AGENT_LINE, pastedRepos } from "./Onboarding";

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
});
