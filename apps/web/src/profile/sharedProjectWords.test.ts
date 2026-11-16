import { describe, expect, it } from "vitest";

import {
  addressLabel,
  afterSend,
  copyLabel,
  sendTerms,
  sentOn,
} from "./sharedProjectWords";

describe("the shared page's words", () => {
  it("writes a date with one space", () => {
    expect(sentOn("2026-11-13T15:00:00Z")).toBe("Nov 13");
  });

  it("writes an address without its scheme, www or trailing slash", () => {
    expect(addressLabel("https://www.puck.dev/")).toBe("puck.dev");
    expect(addressLabel("https://github.com/me/puckapi")).toBe(
      "github.com/me/puckapi",
    );
    expect(addressLabel("http://puck.dev/a/b?x=1#top")).toBe("puck.dev/a/b");
  });
});

describe("the send sheet's words", () => {
  it("names whose link the button copies, by first word", () => {
    expect(copyLabel("Coach Dana")).toBe("Copy Coach’s link");
    expect(copyLabel("@octocat")).toBe("Copy octocat’s link");
    expect(copyLabel("  ")).toBe("Copy their link");
  });

  it("says a private project opens to the link only when one is private", () => {
    expect(sendTerms(1, 1)).toBe(
      "Sending sets it to Link only, so anyone with the link can open it. They see only this project, nothing else of yours.",
    );
    expect(sendTerms(1, 0)).toBe(
      "They see only this project, nothing else of yours.",
    );
    expect(sendTerms(3, 2)).toMatch(/^Sending sets the private ones/);
    expect(sendTerms(3, 0)).toBe(
      "They see only these projects, nothing else of yours.",
    );
  });

  it("never says the link was delivered", () => {
    const said = afterSend("Coach Dana", 1);
    expect(said).toMatch(/^Paste it to Coach/);
    expect(said).not.toMatch(/sent|emailed|delivered/i);
    expect(afterSend("Sam", 3)).toMatch(
      /^Paste them to Sam.*that project’s page\.$/,
    );
  });
});
