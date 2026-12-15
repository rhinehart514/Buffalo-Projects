import type { Metadata } from "next";

import { WeekScreen } from "@/profile/week/WeekScreen";

export const metadata: Metadata = {
  title: "Your week",
  robots: { index: false, follow: false },
};

/** Your week: signed in only; the screen sends anyone else to sign in. */
export default function WeekRoute() {
  return <WeekScreen />;
}
