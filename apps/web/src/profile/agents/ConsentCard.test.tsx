import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { ConsentCard } from "./ConsentCard";

import { OAUTH_CONSENT } from "@/projectRecord/consentLines";

it("names the agent and lists every line it gets, then what it can't, with no switches", () => {
  render(
    <ConsentCard
      agent="Claude"
      can={OAUTH_CONSENT.can}
      cannot={OAUTH_CONSENT.cannot}
      signedInAs="ana@example.test"
      note="That is everything it gets."
      actions={<button type="button">Allow</button>}
    />,
  );
  expect(screen.getByText("Claude")).toBeVisible();
  const can = screen.getByRole("region", { name: "It will be able to" });
  expect(within(can).getAllByRole("listitem")).toHaveLength(4);
  const terms = screen.getByRole("region", { name: "Where and for how long" });
  expect(
    within(terms).getByText("Until you switch it off on Agents"),
  ).toBeVisible();
  const cannot = screen.getByRole("region", { name: "It can’t" });
  expect(within(cannot).getByText("See your password")).toBeVisible();
  expect(screen.queryByRole("switch")).toBeNull();
});
