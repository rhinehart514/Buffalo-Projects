"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import {
  CHART_DAYS,
  CHART_WEEKS,
  CrosshairProvider,
  DayStrip,
  HeatGrid,
  LineChart,
  ShareArea,
  SinceBullet,
  WeekBars,
} from "@/components/patterns/Chart";
import {
  BrandMark,
  ChartCell,
  ChartRow,
  ChartRowSpan,
  ChartTable,
  EmptySlot,
  Figure,
  FigureGrid,
  LeadRow,
  LeadSentence,
  PageBar,
  RecordRows,
  RowHead,
  SourceStamp,
  StageGlyph,
  StageLadder,
} from "@/components/patterns/Instrument";
import { Button, ButtonLink } from "@/components/ui/Button";

/*
 * Fixture values only, drawn from a fixed pattern so every capture matches.
 * Pages never show a number no source wrote.
 */
const days = Array.from({ length: CHART_DAYS }, (_, d) =>
  (d * 7) % 5 < 3 ? 1 : 0,
);
const pace = Array.from({ length: CHART_DAYS }, (_, d) =>
  d < 28 ? null : 0.8 + ((d * 13) % 9) / 20,
);
const weeks = Array.from({ length: CHART_WEEKS }, (_, w) => (w * 5) % 7);
const behind = weeks.map((n) => Math.min(7, n + 2));
const share = weeks.map((n, w) => (w < 2 ? null : 0.4 + n / 20));
const heat = Array.from({ length: 7 }, (_, r) =>
  Array.from({ length: 24 }, (_, h) => (h > 9 && h < 23 ? (r + h) % 4 : 0)),
);
const tip = (i: number) => ({ when: `Point ${i + 1}`, value: "Fixture" });
const NOW = new Date("2026-12-14T17:00:00Z");
const FILLS = [
  { name: "github", label: "GitHub" },
  { name: "site", label: "a site" },
  { name: "stripe", label: "Stripe" },
  { name: "plausible", label: "Plausible" },
] as const;

function InstrumentFrame() {
  return (
    <Screen>
      <FixtureSection title="PageBar, LeadRow and the chart table">
        <CrosshairProvider>
          <PageBar
            title="Projects"
            purpose="Every project, measured from its sources"
            stamp={{
              from: "GitHub",
              checkedAt: "2026-12-14T11:12:00Z",
              now: NOW,
            }}
            action={<Button size="sm">Add project</Button>}
          />
          <LeadRow label="Across your projects">
            <Figure
              label="Moving this week"
              value="4"
              unit="of 7"
              chart={
                <WeekBars label="Moving" values={weeks} height={40} tip={tip} />
              }
            />
            <Figure
              label="Went live"
              value="47"
              unit="days in 12 weeks"
              chart={
                <WeekBars
                  label="Went live"
                  values={weeks}
                  behind={behind}
                  height={40}
                  tip={tip}
                />
              }
            />
            <Figure
              label="Agent help"
              value="75%"
              unit="of saved work"
              chart={
                <ShareArea
                  label="Agent help"
                  values={share}
                  height={40}
                  tip={tip}
                />
              }
            />
            <Figure
              label="Paying"
              empty={
                <EmptySlot sources={[{ name: "stripe", label: "Stripe" }]} />
              }
            />
          </LeadRow>
          <ChartTable
            caption="Fixture projects"
            head="Project"
            columns={[
              { key: "days", label: "Days worked" },
              { key: "pace", label: "Pace" },
              { key: "live", label: "Went live" },
              { key: "agents", label: "Agent help" },
              { key: "when", label: "When" },
              { key: "quiet", label: "Quiet" },
            ]}
          >
            <ChartRow
              head={
                <RowHead
                  glyph={<StageGlyph stage="live" />}
                  name="A live project"
                  marks={
                    <BrandMark name="github" label="From GitHub" size={12} />
                  }
                />
              }
            >
              <ChartCell value="18/28">
                <DayStrip label="Days" values={days} tip={tip} />
              </ChartCell>
              <ChartCell value="0.92×" tone="warn">
                <LineChart label="Pace" values={pace} tip={tip} />
              </ChartCell>
              <ChartCell value="21">
                <WeekBars
                  label="Went live"
                  values={weeks}
                  behind={behind}
                  max={7}
                  tip={tip}
                />
              </ChartCell>
              <ChartCell value="62%">
                <ShareArea label="Agent help" values={share} tip={tip} />
              </ChartCell>
              <ChartCell value="4pm">
                <HeatGrid
                  label="When"
                  cells={heat}
                  tip={(r, c) => tip(r * 24 + c)}
                />
              </ChartCell>
              <ChartCell value="16d" tone="warn">
                <SinceBullet label="Quiet" days={16} tip={null} />
              </ChartCell>
            </ChartRow>
            <ChartRow
              quiet
              head={
                <RowHead glyph={<StageGlyph stage="idea" />} name="An idea" />
              }
            >
              <ChartRowSpan span={6}>
                <EmptySlot
                  sources={FILLS}
                  action={
                    <ButtonLink href="#" variant="secondary" size="xs">
                      Connect a source
                    </ButtonLink>
                  }
                />
              </ChartRowSpan>
            </ChartRow>
          </ChartTable>
        </CrosshairProvider>
      </FixtureSection>
      <FixtureSection title="LeadSentence: the same slot as the figures">
        <LeadRow label="This week">
          <LeadSentence
            chart={
              <WeekBars label="Moving" values={weeks} height={40} tip={tip} />
            }
          >
            4 projects moving · 3 quiet 14+ days
          </LeadSentence>
        </LeadRow>
      </FixtureSection>
      <FixtureSection title="Stage glyphs, marks and the stamp">
        <div className="flex flex-wrap items-center gap-4">
          <StageGlyph stage="idea" word />
          <StageGlyph stage="building" word />
          <StageGlyph stage="live" word />
          <StageGlyph stage="used" word />
          <StageGlyph stage="paid" word />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {(
            [
              ["github", "GitHub"],
              ["stripe", "Stripe"],
              ["plausible", "Plausible"],
              ["googleAnalytics", "Google Analytics"],
              ["vercel", "Vercel"],
              ["netlify", "Netlify"],
              ["site", "A site"],
              ["claude", "Claude"],
              ["cursor", "Cursor"],
              ["copilot", "Copilot"],
              ["gemini", "Gemini"],
              ["windsurf", "Windsurf"],
              ["cline", "Cline"],
              ["agent", "ChatGPT"],
            ] as const
          ).map(([name, label]) => (
            <BrandMark key={name} name={name} label={label} size={20} />
          ))}
        </div>
        <div className="mt-4">
          <SourceStamp
            from="GitHub"
            checkedAt="2026-12-10T11:12:00Z"
            now={NOW}
          />
        </div>
      </FixtureSection>
      <FixtureSection title="A record: Stage ladder, figure grid, record rows">
        <StageLadder
          stage="live"
          reached={{
            building: {
              at: "2026-09-21T15:00:00Z",
              mark: { name: "github", label: "GitHub" },
            },
            live: {
              at: "2026-09-23T15:00:00Z",
              mark: { name: "github", label: "GitHub" },
            },
          }}
          fills={{
            used: [
              { name: "plausible", label: "Plausible" },
              { name: "site", label: "a site" },
            ],
            paid: [{ name: "stripe", label: "Stripe" }],
          }}
        />
        <div className="mt-6">
          <FigureGrid label="Two to a row" columns={2}>
            <Figure
              label="Sessions"
              value="157"
              unit="sessions"
              note="progress under 90 min apart is one"
              chart={
                <WeekBars
                  label="Sessions"
                  values={weeks}
                  tone="base"
                  height={36}
                  tip={tip}
                />
              }
            />
            <Figure
              label="People using it"
              empty={
                <EmptySlot
                  sources={[{ name: "plausible", label: "Plausible" }]}
                />
              }
            />
          </FigureGrid>
        </div>
        <div className="mt-6">
          <RecordRows
            label="Latest from its record"
            rows={[
              {
                id: "a",
                at: "2026-12-14T15:00:00Z",
                title: "Fixture: a version went live",
                live: true,
                mark: { name: "github", label: "GitHub" },
              },
              {
                id: "b",
                at: "2026-12-13T15:00:00Z",
                title: "Fixture: saved work",
                live: false,
                mark: { name: "github", label: "GitHub" },
              },
            ]}
          />
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default <InstrumentFrame />;
