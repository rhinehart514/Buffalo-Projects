import ConsentBanner from "./ConsentBanner";
import { PublicAnalytics } from "./PublicAnalytics";

import { CensusPing } from "@/census/CensusPing";

export function PublicMeasurement() {
  return (
    <>
      <CensusPing />
      <PublicAnalytics />
      <ConsentBanner />
    </>
  );
}
