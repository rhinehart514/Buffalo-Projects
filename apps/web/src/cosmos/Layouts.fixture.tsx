"use client";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { FormPage } from "@/components/patterns/FormPage";
import {
  IndexFacts,
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import {
  PageCrumbs,
  PageHead,
  SectionHead,
} from "@/components/patterns/PageHead";
import { Properties, Property } from "@/components/patterns/Properties";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

const ROWS = [
  ["Software Engineer II", "M&T Bank", "Buffalo · Hybrid", "Posted Nov 28"],
  ["Data Analyst", "Kaleida Health", "Buffalo · On site", "Posted Nov 27"],
  ["Junior Web Developer", "ACV Auctions", "Buffalo · Hybrid", "Posted Nov 25"],
  [
    "IT Support Specialist with a very long title that has to wrap on a phone",
    "University at Buffalo",
    "Amherst · On site",
    "Posted Nov 21",
  ],
] as const;

/** A listing page with rows, facts beside them and links after. */
function Index() {
  return (
    <IndexPage
      crumbs={[{ label: "Jobs", href: "/jobs" }]}
      title="Entry-level tech jobs in Buffalo"
      summary="4 open roles from 4 employers, checked this morning"
      aside={
        <IndexFacts
          title="This list"
          facts={[
            ["Open roles", "4"],
            ["Employers", "4"],
            ["Checked", "Today"],
          ]}
        />
      }
      more={
        <>
          <IndexLinks
            title="Other lists"
            links={[
              { href: "/jobs/remote", label: "Remote", count: 31 },
              { href: "/jobs/internships", label: "Internships", count: 12 },
            ]}
          />
          <IndexNote>
            Every role links to the employer&apos;s own posting.
          </IndexNote>
        </>
      }
    >
      <IndexGroup
        id="this-week"
        title="This week"
        count={ROWS.length}
        rows={ROWS.map(([title, employer, where, when]) => (
          <IndexRow
            key={title}
            href="/jobs"
            title={title}
            meta={`${employer} · ${where}`}
            side={when}
          />
        ))}
      />
    </IndexPage>
  );
}

/** A listing page whose source returned nothing. */
function IndexEmpty() {
  return (
    <IndexPage
      crumbs={[{ label: "Events", href: "/events" }]}
      title="Events this weekend"
      summary="Nothing listed yet"
    >
      <IndexNote>
        No events are listed for this weekend yet. New events arrive every
        morning.
      </IndexNote>
    </IndexPage>
  );
}

/** One record: crumbs, its head, a section, and its properties in the rail. */
function Detail() {
  return (
    <DetailPage
      trail={[
        { label: "Jobs", href: "/jobs" },
        { label: "M&T Bank", href: "/organizations/mt-bank" },
        { label: "Software Engineer II" },
      ]}
      actions={
        <Button variant="secondary" size="sm">
          Share
        </Button>
      }
      side={
        <DetailProperties title="This role">
          <DetailProperty label="Pay">Not posted</DetailProperty>
          <DetailProperty label="Where">Buffalo · Hybrid</DetailProperty>
          <DetailProperty label="Status">
            <DetailWord tone="live">Open</DetailWord>
          </DetailProperty>
        </DetailProperties>
      }
    >
      <DetailHead
        title="Software Engineer II"
        lede="Builds the bank's customer apps with a team of eight in Buffalo."
      />
      <DetailSection id="detail-steps" title="How to apply" count={2}>
        <DetailRows>
          <DetailRow state="open" title="Apply on the employer's site" />
          <DetailRow state="plain" title="Hear back within two weeks" />
        </DetailRows>
      </DetailSection>
    </DetailPage>
  );
}

/** Read: Detail without a rail, one column on the gutter. */
function Read() {
  return (
    <DetailPage
      trail={[{ label: "Reports", href: "/reports" }, { label: "November" }]}
    >
      <DetailHead
        title="Buffalo tech jobs in November"
        lede="What changed in the month's listings, from the employers' own pages."
      />
      <DetailSection id="read-summary" title="What changed">
        <p>
          Hiring held steady through the month. Hybrid roles outnumbered fully
          on-site roles for the first time, and three employers posted pay on
          every opening.
        </p>
      </DetailSection>
    </DetailPage>
  );
}

/** The shared parts every layout is assembled from, on their own. */
function Parts() {
  return (
    <div className="grid gap-8 bg-canvas p-6">
      <PageCrumbs
        crumbs={[
          { label: "Jobs", href: "/jobs" },
          { label: "Entry level", href: "/jobs/entry-level" },
        ]}
      />
      <PageHead
        title="Entry-level tech jobs in Buffalo"
        summary="4 open roles from 4 employers, checked this morning"
        actions={<a href="/jobs.ics">Subscribe</a>}
      />
      <SectionHead
        id="parts-week"
        title="This week"
        count={4}
        aside="Newest first"
      />
      <Properties title="This list" note={<p>Counted this morning.</p>}>
        <Property label="Open roles">4</Property>
        <Property label="Employers">4</Property>
      </Properties>
    </div>
  );
}

/** One task in one narrow column. */
function Form() {
  return (
    <FormPage width="narrow" fineprint="We only use your email to sign you in.">
      <form className="grid gap-4">
        <h1 className="text-page font-display">Sign in</h1>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input type="email" placeholder="you@example.com" />
        </Field.Root>
        <Button type="submit">Send me a link</Button>
      </form>
    </FormPage>
  );
}

/** A longer form with its title set by FormPage. */
function FormWithTitle() {
  return (
    <FormPage
      align="top"
      title="Correct this organization"
      summary="Tell us what the source got wrong; we check it before it changes."
    >
      <form className="grid gap-4">
        <Field.Root>
          <Field.Label>What is wrong</Field.Label>
          <Input placeholder="The address moved" />
        </Field.Root>
        <Button type="submit">Send the correction</Button>
      </form>
    </FormPage>
  );
}

export default {
  Index,
  "Index, empty": IndexEmpty,
  Detail,
  Read,
  Parts,
  Form,
  "Form, titled": FormWithTitle,
};
