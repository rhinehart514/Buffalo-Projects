import { FixtureSection } from "./FixtureSection";

import {
  Peek,
  PeekAction,
  PeekCover,
  PeekFacts,
  PeekLinks,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import { ButtonLink } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";

// A real event from the Oct 23 snapshot, as it opens beside an events grid.
function EventRecord() {
  return (
    <Peek
      title="InfoTech WNY BETAS 2026"
      subtitle="Hosted by InfoTech WNY"
      action={
        <PeekAction note="Opens infotechwny.starchapter.com">
          <ButtonLink
            variant="primary"
            href="https://infotechwny.starchapter.com/meetinginfo.php?p_or_f=f"
          >
            Event page ↗
          </ButtonLink>
        </PeekAction>
      }
    >
      <PeekFacts
        facts={[
          { label: "Date", value: "Wednesday, October 28, 2026" },
          { label: "Time", value: "4:00 PM to 9:00 PM" },
          { label: "Venue", value: "The Powerhouse Buffalo" },
          { label: "Host", value: <a href="/organizations">InfoTech WNY</a> },
          { label: "Admission", value: "Not stated", unstated: true },
        ]}
      />
      <PeekSection title="Open roles">
        <PeekLinks
          links={[
            {
              href: "/jobs/example-analyst",
              label: "Research Data Analyst",
              meta: "Amherst, NY",
            },
            { href: "/jobs/example-nurse", label: "RN - Registered Nurse" },
          ]}
        />
      </PeekSection>
      <PeekNote>
        Every event is independently organized. Check the time, cost and
        registration with the host before you go.
      </PeekNote>
    </Peek>
  );
}

function PeekStates() {
  return (
    <main className="mx-auto grid max-w-md gap-12 py-6">
      <FixtureSection title="A record beside a grid">
        <EventRecord />
      </FixtureSection>
      <FixtureSection title="An event with the picture its host published">
        <Peek
          title="43North Finals 2026"
          subtitle="Hosted by 43North"
          cover={
            <PeekCover
              src="/events/43north-finals-2026.jpg"
              alt="Founders and judges on stage beneath the 43North Finals wordmark"
              credit={
                <>
                  Image from{" "}
                  <a href="https://43north.org/app/uploads/2023/12/2023-FINALS_MEDIA-PHOTOS-5-1024x683.jpg">
                    43north.org
                  </a>
                </>
              }
            />
          }
        />
      </FixtureSection>
      <FixtureSection title="An organization, with its logo beside its name">
        <Peek
          title="Tapecon"
          subtitle="Built from public listings. Tapecon has not confirmed this page yet."
          mark={<Mark name="Tapecon" src="/jobs/brands/tapecon-mark.png" />}
        >
          <PeekFacts
            facts={[
              { label: "Open roles", value: "2 roles" },
              { label: "Upcoming events", value: "0 events" },
            ]}
          />
        </Peek>
      </FixtureSection>
      <FixtureSection title="Gone from the listings">
        <PeekNote>
          This event is no longer in the current listings.{" "}
          <a href="/events">Open its page</a> for what we last saw.
        </PeekNote>
      </FixtureSection>
    </main>
  );
}

export default <PeekStates />;
