"use client";

import { FormPage } from "@/components/patterns/FormPage";
import {
  IndexFacts,
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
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

/** One task in one column. */
function Form() {
  return (
    <FormPage fineprint="We only use your email to sign you in.">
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

export default {
  Index,
  "Index, empty": IndexEmpty,
  Form,
};
