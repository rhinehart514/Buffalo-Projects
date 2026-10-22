import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InternshipsScreen } from "../screen";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { internshipSections } from "@/services/internshipSections";

describe("InternshipsScreen", () => {
  it("shows a section per study area and both sides of the campaign", () => {
    render(
      <InternshipsScreen
        sections={internshipSections({
          now: new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt),
        })}
        offers={[]}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Buffalo internships, by what you study.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Software, data and IT/ }),
    ).toHaveAttribute("href", "/internships/software-data");
    expect(
      screen.getAllByRole("link", { name: "Offer an internship" })[0],
    ).toHaveAttribute("href", "/internships/offer");
    expect(
      screen.getByRole("button", { name: "Show my matches" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
