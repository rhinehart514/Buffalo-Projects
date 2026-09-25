import type { Metadata } from "next";

import { NewThisWeekView } from "./NewThisWeekView";

import { selectNewThisWeek } from "@/changes/newThisWeek";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const title = "New this week in Buffalo and WNY";
const description =
  "Jobs and upcoming events that first appeared in the Buffalo Projects index during the past seven days.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "https://buffaloprojects.com/new-this-week" },
};

export default function NewThisWeekPage() {
  return (
    <NewThisWeekView
      title={title}
      update={selectNewThisWeek(getBuffaloNowProjection())}
    />
  );
}
