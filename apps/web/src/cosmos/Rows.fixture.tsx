"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { LinkPending } from "@/components/ui/LinkPending";
import { Row, Rows } from "@/components/ui/Rows";

function RowsStates() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Primitives</p>
        <h1 className="mt-2 text-page font-medium">Rows and link states</h1>
      </header>

      <FixtureSection title="Rows: a table with no rules">
        <Rows
          label="Open roles at Moog"
          lead="Three roles the employer posted this week."
        >
          <Row
            lead="Analytics Engineer III, Transportation"
            detail="Posted by the employer, Nov 24"
            figure="Full time"
            action={
              <Button size="sm" variant="secondary">
                View
              </Button>
            }
          />
          <Row
            lead="Manufacturing Technician"
            detail="Posted by the employer, Nov 21"
            action={
              <Button size="sm" variant="secondary">
                View
              </Button>
            }
          />
          <Row
            lead="Field Service Engineer"
            detail="Checked Nov 10"
            note="Source page no longer lists it"
            weight={0.6}
            broken
          />
        </Rows>
      </FixtureSection>

      <FixtureSection title="Rows: quiet label, no lead">
        <Rows label="Sources behind this record" quiet>
          <Row lead="Employer careers page" detail="Last checked Nov 26" />
          <Row lead="Erie County business filing" detail="Last checked Nov 3" />
        </Rows>
      </FixtureSection>

      <FixtureSection
        title="LinkPending: inside a link"
        note="Pending shows only while a Next navigation is in flight and not prefetched, so at rest the mark is invisible. Without the Next router it renders the resting state."
      >
        <div className="relative">
          <Link href="/jobs" className="relative block py-3 text-body">
            Analytics Engineer III, Transportation
            <LinkPending />
          </Link>
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default RowsStates;
