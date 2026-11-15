import { cohortInterestSubmissionSchema } from "@buffalo/schema";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CohortInterestForm,
  cohortDoorPayload,
} from "@/map/CohortInterestForm";

const signUp = () => screen.getByRole("button", { name: "Sign up with email" });

describe("CohortInterestForm", () => {
  it("labels the choices in the server-rendered HTML", () => {
    const html = renderToStaticMarkup(
      <CohortInterestForm
        cohortGroups={["startup"]}
        initialExploration="Learn about Buffalo jobs"
      />,
    );
    // Insert the server HTML without hydrating the form: a layout effect
    // would otherwise repair the label mismatch and hide the crawler bug.
    const { container: page } = render(
      <div dangerouslySetInnerHTML={{ __html: html }} />,
    );
    expect(page.querySelector('input[name="name"]')).toHaveAccessibleName(
      "Name (optional)",
    );
    expect(
      page.querySelector('textarea[name="exploration"]'),
    ).toHaveAccessibleName("What would you like to learn or build?");
  });

  it("holds the email step until a cohort is chosen and the consent box is ticked", async () => {
    const user = userEvent.setup();
    render(<CohortInterestForm cohortGroups={[]} />);
    expect(signUp()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Choose a cohort");
    await user.click(screen.getByRole("checkbox", { name: "Startup people" }));
    expect(signUp()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Tick the box");
    await user.click(
      screen.getByRole("checkbox", { name: /Email me about these cohorts/ }),
    );
    expect(signUp()).toBeEnabled();
  });

  it("only needs the consent box when no cohort is on offer", async () => {
    const user = userEvent.setup();
    render(<CohortInterestForm source="map" compact />);
    expect(signUp()).toBeDisabled();
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the planned working room/,
      }),
    );
    expect(signUp()).toBeEnabled();
  });

  it("keeps planning questions closed until asked for", async () => {
    const user = userEvent.setup();
    render(<CohortInterestForm cohortGroups={["business"]} />);
    expect(
      screen.getByLabelText("Anything that would make it easier to attend?"),
    ).not.toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Add planning details (optional)" }),
    );
    expect(
      screen.getByLabelText("Anything that would make it easier to attend?"),
    ).toBeVisible();
  });

  it("keeps a Map search editable and says it is saved only if left", async () => {
    render(
      <CohortInterestForm
        source="map"
        initialExploration="Prototype a neighborhood history tool"
      />,
    );
    expect(
      screen.getByLabelText(/What would you like to learn or build/i),
    ).toHaveValue("Prototype a neighborhood history tool");
    expect(
      screen.getByText(/saved with your signup only if you leave it/i),
    ).toBeVisible();
  });
});

describe("cohortDoorPayload", () => {
  const base = {
    source: "landing" as const,
    name: "",
    exploration: "",
    accessNeeds: "",
    availability: [],
  };

  it("carries consent, the chosen groups and only the answers that were given", () => {
    const payload = cohortDoorPayload({
      ...base,
      groups: ["business", "startup"],
      name: " Ana ",
      availability: ["tuesday_evening"],
    });
    expect(payload).toEqual({
      communicationConsent: true,
      source: "open_cohorts_landing",
      groups: ["business", "startup"],
      participation: "in_person",
      name: "Ana",
      availability: ["tuesday_evening"],
    });
    expect(
      cohortInterestSubmissionSchema.omit({ email: true }).safeParse(payload)
        .success,
    ).toBe(true);
  });

  it("names the Map as the source and leaves out empty answers", () => {
    expect(cohortDoorPayload({ ...base, source: "map" })).toEqual({
      communicationConsent: true,
      source: "map_search",
    });
  });
});
