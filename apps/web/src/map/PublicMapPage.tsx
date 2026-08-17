import localFont from "next/font/local";

import { CohortInterestForm } from "../../app/(public)/_components/CohortInterestForm";

import { getPublicMapItems } from "./data";
import { PublicMapShell } from "./PublicMapShell";

const clashDisplay = localFont({
  src: "../../app/fonts/ClashDisplay-Variable.woff2",
  variable: "--font-clash-display",
  display: "swap",
});

export function PublicMapPage({
  cohortSource = "landing",
}: {
  cohortSource?: "landing" | "calendar";
}) {
  return (
    <div className={clashDisplay.variable}>
      <PublicMapShell
        items={getPublicMapItems()}
        cohortInterest={<CohortInterestForm source={cohortSource} />}
      />
    </div>
  );
}
