import { describe, expect, it } from "vitest";

import { AGENT_LINE, pastedRepos } from "./Onboarding";

describe("bringing projects in", () => {
  it("gives the agent one line that points at the instructions", () => {
    expect(AGENT_LINE).toBe(
      "Read buffaloprojects.com/bring.md and bring my projects into Buffalo Projects.",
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
