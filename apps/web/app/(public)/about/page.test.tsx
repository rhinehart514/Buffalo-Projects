import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage from "./page";

import { COVERAGE_LOG } from "@/jobs/coverageLog";
import { REMOTE_US_LABEL } from "@/jobs/publicPresentation";
import { LANDMARK_PHOTOS, PLACE_PHOTOS } from "@/places/photos";
import { correctionLog } from "@/reports/corrections";

describe("About: jobs coverage", () => {
  it("states the coverage universe, the remote label, and every logged change", () => {
    render(<AboutPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Which jobs we cover" }),
    ).toBeVisible();
    expect(
      screen.getByText(/We cover the employers on our source list/u),
    ).toBeVisible();
    expect(screen.getByText(REMOTE_US_LABEL)).toBeVisible();
    for (const entry of COVERAGE_LOG) {
      expect(
        screen.getByText(entry.change, { exact: false }),
      ).toBeInTheDocument();
    }
  });
});

describe("About: jobs corrections", () => {
  it("lists every dated correction under #corrections", () => {
    const { container } = render(<AboutPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Corrections" }),
    ).toBeVisible();
    const section = container.querySelector("#corrections")?.closest("section");
    const entries = correctionLog();
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(section).toHaveTextContent(entry.text);
      expect(
        section?.querySelector(`time[datetime="${entry.on}"]`),
      ).not.toBeNull();
    }
  });
});

describe("About: one page for what four used to hold", () => {
  it("has every part an old address or the footer points at", () => {
    const { container } = render(<AboutPage />);
    for (const part of [
      "contact",
      "how-we-check",
      "coverage",
      "accuracy",
      "accuracy-method",
      "corrections",
      "credits",
    ]) {
      expect(container.querySelector(`#${part}`), part).not.toBeNull();
    }
  });

  it("credits every place photo with its license and its source", () => {
    const { container } = render(<AboutPage />);
    for (const photo of [
      ...Object.values(PLACE_PHOTOS),
      ...Object.values(LANDMARK_PHOTOS),
    ]) {
      expect(
        container.querySelector(`a[href="${photo.licenseUrl}"]`),
      ).not.toBeNull();
      expect(
        container.querySelector(`a[href="${photo.sourceUrl}"]`),
      ).not.toBeNull();
    }
  });
});
