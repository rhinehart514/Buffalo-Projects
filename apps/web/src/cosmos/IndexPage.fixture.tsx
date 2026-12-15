import { IndexPage } from "@/components/patterns/IndexPage";

/** The Index layout with a short list, facts beside it and a note after it. */
export default (
  <IndexPage
    crumbs={[
      { label: "Buffalo Projects", href: "/" },
      { label: "Events", href: "/events" },
    ]}
    title="Events this week in Buffalo"
    summary="Worth leaving the house for."
    stamp={{
      from: "31 organizers’ own pages",
      checkedAt: "2026-12-14T11:12:00Z",
      ask: true,
      now: new Date("2026-12-14T14:00:00Z"),
    }}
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
