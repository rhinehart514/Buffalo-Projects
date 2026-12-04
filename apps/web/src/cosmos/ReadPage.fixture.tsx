import { ReadPage } from "@/components/patterns/ReadPage";

/** The Read layout with its facts column, as a guide uses it. */
export default (
  <ReadPage
    crumbs={[{ label: "Buffalo Projects", href: "/" }]}
    eyebrow="Guide"
    title="How to find a tech job in Buffalo"
    lede="Start with the employers that post on their own career pages; every opening here links back to one."
    meta={<p>Last reviewed December 3, 2026</p>}
  >
    <p>
      Most Buffalo openings are posted by the employer first. We read each one
      from there every night.
    </p>
  </ReadPage>
);
