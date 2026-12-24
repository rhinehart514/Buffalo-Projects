"use client";

import { useState } from "react";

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
import { CommandField } from "@/components/patterns/CommandField";
import {
  AgentPresence,
  BrandMark,
  ChartCell,
  ChartCellEmpty,
  ChartFold,
  EvidenceBody,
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
  SinceMark,
  StageGlyph,
  StageLadder,
} from "@/components/patterns/Instrument";
import { SourceStamp } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { RollingNumber } from "@/components/ui/RollingNumber";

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
            purpose="Where each project stands, from what it’s connected to"
            stamp={{
              from: "GitHub",
              checkedAt: "2026-12-14T11:12:00Z",
              now: NOW,
            }}
            action={<Button size="sm">Start a project</Button>}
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
      <FixtureSection title="Interactions: since, presence, evidence, the fold and the command field">
        <Interactions />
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
            look="frame"
          />
          <SourceStamp
            from="Stripe"
            checkedAt="2026-12-10T11:12:00Z"
            now={NOW}
            look="row"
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

function Interactions() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("connect stripe");
  const [count, setCount] = useState(12);
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        {/* RollingNumber: press to change the count; it rolls, with the change beside it. */}
        <span className="text-page">
          <RollingNumber text={String(count)} />
        </span>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setCount(count + 2)}
        >
          Add 2
        </Button>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setCount(count - 1)}
        >
          Take 1
        </Button>
      </div>
      <div className="mb-4 w-96">
        <CommandField
          value={typed}
          onChange={setTyped}
          suggestions={[
            { key: "c", label: "Connect Stripe to A live project" },
            { key: "f", label: `Find “${typed}”` },
          ]}
          onRun={() => setTyped("")}
          label="Filter projects, or type what to do"
          placeholder="Filter projects"
        />
      </div>
      <CrosshairProvider>
        <ChartTable
          caption="Interactions"
          head="Project"
          columns={[
            { key: "days", label: "Days worked" },
            { key: "live", label: "Went live" },
          ]}
        >
          <ChartRow
            arrived
            head={
              <RowHead
                glyph={<StageGlyph stage="live" />}
                name="A live project"
                note={<SinceMark since="since Tue" />}
              />
            }
          >
            <ChartCell
              value="18/28"
              changed
              evidence={{
                label: "Days worked: what it is made of",
                body: (
                  <EvidenceBody
                    head="18 of 28 days: 64 commits, 9 production deploys, from GitHub"
                    records={[
                      {
                        key: "a",
                        title: "Ship the map",
                        when: "Dec 12",
                        href: null,
                      },
                      {
                        key: "b",
                        title: "Fix the feed",
                        when: "Dec 11",
                        href: null,
                      },
                    ]}
                  />
                ),
              }}
            >
              <DayStrip label="Days" values={days} tip={tip} />
            </ChartCell>
            <ChartCellEmpty sources={FILLS} words="From releases or deploys" />
          </ChartRow>
          <ChartRow
            head={
              <RowHead
                glyph={<StageGlyph stage="building" />}
                name="A project an agent is on"
                presence={
                  <AgentPresence
                    name="claude"
                    label="Claude"
                    focus="migrating sitemap"
                  />
                }
              />
            }
          >
            <ChartCell value="13/28">
              <DayStrip label="Days" values={days} tip={tip} />
            </ChartCell>
            <ChartCell value="2">
              <WeekBars label="Went live" values={weeks} max={7} tip={tip} />
            </ChartCell>
          </ChartRow>
          <ChartFold
            label="3 quiet · 68 to 80 days"
            span={2}
            open={open}
            onToggle={() => setOpen(!open)}
            strips={[0, 1, 2].map((n) => (
              <DayStrip
                key={n}
                label={`Quiet ${n + 1}`}
                values={days}
                tip={tip}
              />
            ))}
          />
        </ChartTable>
      </CrosshairProvider>
    </>
  );
}

export default <InstrumentFrame />;
