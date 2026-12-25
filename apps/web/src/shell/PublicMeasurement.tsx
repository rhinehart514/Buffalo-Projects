import { CensusPing } from "@/census/CensusPing";
import ConsentBanner from "@/components/common/ConsentBanner";
import { PublicAnalytics } from "@/components/common/PublicAnalytics";

export function PublicMeasurement() {
  return (
    <>
      <CensusPing />
      <PublicAnalytics />
      <ConsentBanner />
    </>
  );
}
