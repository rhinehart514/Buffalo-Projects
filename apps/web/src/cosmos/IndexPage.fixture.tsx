import { IndexPage } from "@/components/patterns/IndexPage";

/** The Index layout with a short list, facts beside it and a note after it. */
export default (
  <IndexPage
    crumbs={[
      { label: "Buffalo Projects", href: "/" },
      { label: "Events", href: "/events" },
    ]}
    title="Events this week in Buffalo"
    summary="46 events from 31 hosts, each read from its host's own page"
    jump={[
      { id: "tue", label: "Tuesday", count: 12 },
      { id: "wed", label: "Wednesday", count: 9 },
    ]}
    aside={
      <p>Hosts post here; we read each event from its own page every night.</p>
    }
    more={<p>Every row links to the host&apos;s page, where you register.</p>}
  >
    <ul>
      <li id="tue">Tuesday build night · Buffalo Projects · 6:30 pm</li>
      <li id="wed">AI for small business · Buffalo State · 9:00 am</li>
    </ul>
  </IndexPage>
);
