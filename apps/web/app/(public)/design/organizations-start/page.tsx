import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrganizationStudy } from "./OrganizationStudy";

import { getPublicMapItems } from "@/map/data";
import { projectPublicMapFieldItem } from "@/map/projections";

export const metadata: Metadata = {
  title: { absolute: "Organizations — release layout study" },
  robots: { index: false, follow: false },
};

export default function OrganizationsStartPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  // Fixed public evidence makes the three layouts comparable, independent of
  // private Organization storage. This date is visible in the study controls.
  const organizations = getPublicMapItems("2026-08-26")
    .filter(
      (item) =>
        item.objectType === "organization" &&
        item.openings?.length &&
        item.geometry &&
        item.geometry.coordinates[0] > -78.95 &&
        item.geometry.coordinates[0] < -78.7 &&
        item.geometry.coordinates[1] > 42.8 &&
        item.geometry.coordinates[1] < 43.05,
    )
    .map((item) => ({
      ...item,
      summary: `${item.openings?.length ?? 0} openings appeared in the August 26 source snapshot. Explore the work below, then check availability with the publisher.`,
    }))
    .sort(
      (left, right) =>
        (right.openings?.length ?? 0) - (left.openings?.length ?? 0),
    )
    .slice(0, 8);
  return (
    <OrganizationStudy
      organizations={organizations}
      mapItems={organizations.map(projectPublicMapFieldItem)}
    />
  );
}
