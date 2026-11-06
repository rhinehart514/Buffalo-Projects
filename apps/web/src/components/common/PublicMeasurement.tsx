import ConsentBanner from "./ConsentBanner";
import { PublicAnalytics } from "./PublicAnalytics";

export function PublicMeasurement() {
  return (
    <>
      <PublicAnalytics />
      <ConsentBanner />
    </>
  );
}
