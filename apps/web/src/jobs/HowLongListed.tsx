import { IndexFacts } from "@/components/patterns/IndexPage";
import type { DaysListed } from "@/jobs/history/listingTenure";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** How long closed postings stayed listed, counted from our own history. */
export function HowLongListed({ daysListed }: { daysListed: DaysListed }) {
  return (
    <IndexFacts
      title="How long postings stay up"
      facts={[["Median days listed", daysListed.days.toLocaleString("en-US")]]}
    >
      <p>
        Across {daysListed.postings.toLocaleString("en-US")} postings that came
        down since {formatBuffaloDate(daysListed.since)}, counted from the day
        Buffalo Projects first saw each one to the day its source stopped
        listing it. Postings still up, and postings already up when we started
        reading the source, are left out.
      </p>
    </IndexFacts>
  );
}
