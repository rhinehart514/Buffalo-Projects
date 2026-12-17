"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import {
  CHART_DAYS,
  CHART_WEEKS,
  CrosshairProvider,
  DayStrip,
  WeekBars,
} from "@/components/patterns/Chart";
import { Empty } from "@/components/patterns/Empty";
import { EventItem, EventItemLoading } from "@/components/patterns/EventItem";
import { IndexFilters } from "@/components/patterns/IndexFilters";
import {
  IndexGroup,
  IndexNew,
  IndexPage,
  IndexRow,
  IndexRowsLoading,
  IndexTile,
} from "@/components/patterns/IndexPage";
import {
  Figure,
  LeadLegend,
  LeadRow,
  LeadSentence,
  PageBar,
} from "@/components/patterns/Instrument";
import { Note, Notice } from "@/components/patterns/Note";
import { Slot } from "@/components/patterns/Slot";
import { PhoneBar } from "@/components/public/PhoneBar";
import { IndexSearch } from "@/components/public/PublicShellSearch";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { BookmarkSimple, Briefcase, Globe, Plus } from "@/icons";

/*
 * Fixture values only, from a fixed pattern so every capture matches. The
 * pages fill these pieces from their own published data; never ship these.
 */
const days = Array.from({ length: CHART_DAYS }, (_, d) =>
  d > 70 ? ((d * 7) % 5) + 1 : (d * 3) % 7 === 0 ? 2 : 0,
);
const weeks = Array.from({ length: CHART_WEEKS }, (_, w) => 2 + ((w * 5) % 7));
const tip = (i: number) => ({ when: `Point ${i + 1}`, value: "Fixture" });

const strip = (label: string) => (
  <span style={{ width: 168, display: "block" }}>
    <DayStrip label={label} values={days} height={20} tip={tip} />
  </span>
);

const filters = [
  { href: "/jobs", label: "All", count: 3846 },
  { href: "/jobs?show=full-time", label: "Full-time", count: 1721 },
  { href: "/jobs?show=part-time", label: "Part-time", count: 875 },
  { href: "/jobs?show=remote", label: "Remote", count: 305 },
];

const employers = [
  ["Employer A", "Retail & food · 82 open", "· 52 new", "See 82"],
  ["Employer B", "Healthcare · 613 open", "· 18 new", "See 613"],
  ["Employer C", "Healthcare · 281 open", "· 14 new", "See 281"],
  ["Employer D", "Retail & food · 55 open", "· 9 new", "See 55"],
  ["Employer E", "Retail & food · 140 open", "· 9 new", "See 140"],
  ["Employer F", "Technology · 12 open", "· 2 new", "See 12"],
] as const;

/** The board language on a public Index page, as /jobs draws it (DI3ib). */
function Board() {
  return (
    <CrosshairProvider>
      <IndexPage
        crumbs={[]}
        title="Jobs"
        summary={null}
        bar={
          <PageBar
            title="Jobs"
            purpose="Every opening in Western New York"
            filters={
              <IndexFilters
                look="bar"
                label="Show"
                current="/jobs"
                filters={filters}
              />
            }
            stamp={{
              from: "138 career sites",
              checkedAt: "2026-12-16T12:17:00Z",
            }}
            action={
              <Button>
                <BookmarkSimple aria-hidden />
                Save this search
              </Button>
            }
          />
        }
        head={
          <>
            <LeadRow label="Jobs this week">
              <Figure
                label="Open now"
                value="3,846"
                chart={
                  <WeekBars label="Open each week" values={weeks} tip={tip} />
                }
                note="from 180 employers"
              />
              <Figure
                label="Posted since Monday"
                value="301"
                chart={
                  <DayStrip
                    label="Posted each day"
                    values={days}
                    height={20}
                    tip={tip}
                  />
                }
                note="Employer A posted 52 of them"
              />
              <Figure
                label="Show pay"
                value="3,081"
                note="80% state the employer's own range"
              />
              <Figure
                label="Remote or hybrid"
                value="305"
                note="235 remote · 70 hybrid"
              />
            </LeadRow>
            <IndexSearch
              action="/jobs"
              placeholder="Filter jobs: nurse, remote, Amherst, over $25/hr…"
              label="Filter Buffalo jobs"
            />
            <LeadSentence
              legend={
                <LeadLegend
                  label="Jobs by field"
                  items={[
                    { label: "Healthcare", count: 1247, on: true },
                    { label: "Retail & food", count: 935 },
                    { label: "Education", count: 476 },
                    { label: "Technology", count: 154 },
                  ]}
                />
              }
            >
              301 jobs went up since Monday. Employer A alone posted 52.
            </LeadSentence>
          </>
        }
      >
        <IndexGroup
          id="posting"
          look="board"
          title="Posting this week"
          count={employers.length}
          order="Most new since Monday first"
          moreLabel={(left) => `${left} more employers`}
          rows={employers.map(([name, meta, fresh, see]) => (
            <IndexRow
              key={name}
              href="/jobs"
              mark={
                <IndexTile>
                  <Briefcase />
                </IndexTile>
              }
              title={name}
              meta={
                <>
                  {meta} <IndexNew>{fresh}</IndexNew>
                </>
              }
              middle={strip(`${name} postings each day`)}
              right="Store Associate · $16/hr"
              rightDetail="Newest · Dec 15"
              action={
                <ButtonLink href="/jobs" variant="secondary" size="sm">
                  {see}
                </ButtonLink>
              }
            />
          ))}
        />
        <IndexGroup
          id="remote"
          look="board"
          title="Remote or hybrid"
          count={305}
          order="Newest first"
          rows={[
            <IndexRow
              key="a"
              href="/jobs"
              mark={
                <IndexTile>
                  <Globe />
                </IndexTile>
              }
              title="Senior Data Engineer"
              meta={
                <>
                  Employer F · remote <IndexNew>· Dec 15</IndexNew>
                </>
              }
              middle={
                <>
                  <Tag tone="success">$150k–200k</Tag>
                  <Tag>Technology</Tag>
                </>
              }
              right="Posted Dec 15 on the employer's career site."
              rightDetail="Applies on the employer's site"
              action={
                <ButtonLink href="/jobs" variant="secondary" size="sm">
                  Apply
                </ButtonLink>
              }
            />,
          ]}
        />
      </IndexPage>
    </CrosshairProvider>
  );
}

function States() {
  return (
    <Screen>
      <FixtureSection title="Note: one line on its tone">
        <div className="grid gap-2">
          <Note>Slots lock while the host confirms.</Note>
          <Note tone="warn">All 16 slots are booked.</Note>
          <Note tone="error">3:20 was just taken. 4:20 is open.</Note>
          <Note tone="done">Booked for 3:20 PM.</Note>
        </div>
      </FixtureSection>
      <FixtureSection title="Notice: a Note with the one thing to do">
        <Notice
          tone="warn"
          action={
            <Button variant="secondary" size="sm">
              Try again
            </Button>
          }
        >
          A career site didn&apos;t answer at 10:44 AM. Up to 300 jobs may be
          missing.
        </Notice>
        <Notice
          action={
            <Button variant="secondary" size="sm">
              Undo
            </Button>
          }
        >
          Saved. We&apos;ll remind you 3 days before it closes.
        </Notice>
      </FixtureSection>
      <FixtureSection title="Slot: rest, picked, taken, disabled">
        <div
          role="radiogroup"
          aria-label="Times"
          className="flex flex-wrap gap-2"
        >
          <Slot>3:20 PM</Slot>
          <Slot picked>3:20 PM</Slot>
          <Slot taken>3:20 PM</Slot>
          <Slot disabled>3:20 PM</Slot>
        </div>
      </FixtureSection>
      <FixtureSection title="EventItem: every state">
        <div className="grid grid-cols-4 gap-2">
          <EventItem href="/events" time="2:00 PM" title="Office hours" />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            picked
          />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            status={{ kind: "host", by: "A project" }}
          />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            status={{ kind: "going" }}
          />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            status={{ kind: "booked", time: "3:20" }}
          />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            status={{ kind: "cancelled" }}
          />
          <EventItem
            href="/events"
            time="2:00 PM"
            title="Office hours"
            status={{ kind: "happened", went: 12 }}
          />
          <EventItemLoading />
        </div>
      </FixtureSection>
      <FixtureSection title="Empty and loading">
        <Empty
          variant="nothing-yet"
          title="Nothing to match yet."
          description="Add a project and we'll mark the jobs that ask for what you've shipped."
          action={
            <Button variant="secondary" size="sm">
              <Plus aria-hidden />
              Add a project
            </Button>
          }
        />
        <IndexRowsLoading label="Loading jobs" />
      </FixtureSection>
      <FixtureSection
        title="PhoneBar"
        note="Fixed to the foot of a phone; shown here under 1024px wide."
      >
        <PhoneBar />
      </FixtureSection>
    </Screen>
  );
}

export default {
  Board: <Board />,
  States: <States />,
};
