import localFont from "next/font/local";

import { getPublicMapFieldProjection } from "./data";
import { PublicMapShell } from "./PublicMapShell";

const clashDisplay = localFont({
  src: "../../app/fonts/ClashDisplay-Variable.woff2",
  variable: "--font-clash-display",
  display: "swap",
});

export function PublicMapPage() {
  return (
    <div className={clashDisplay.variable}>
      <PublicMapShell
        field={getPublicMapFieldProjection()}
        nowIso={new Date().toISOString()}
        liveClock
      />
    </div>
  );
}
