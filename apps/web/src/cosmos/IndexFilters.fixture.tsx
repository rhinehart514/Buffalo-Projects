import { IndexFilters } from "@/components/patterns/IndexFilters";

/**
 * The chips above an Index list, with rows that carry their tags: pressing
 * Remote marks it picked and hides the rows that aren't remote at once.
 */
export default (
  <div data-layout="index">
    <IndexFilters
      label="Show"
      current="/jobs"
      filters={[
        { href: "/jobs", label: "All", count: 3 },
        { href: "/jobs?show=remote", label: "Remote", count: 1, tag: "remote" },
        { href: "/jobs?show=pay", label: "Posts pay", count: 2, tag: "pay" },
      ]}
    />
    <ul>
      <li data-tags="remote pay">Data engineer · Remote · $120k</li>
      <li data-tags="pay">Line cook · Elmwood · $18/hr</li>
      <li data-tags="">Lab tech · Amherst</li>
    </ul>
  </div>
);
