"use client";

import { useMemo, useState } from "react";

import {
  Alert,
  Badge,
  Button,
  Chip,
  Combobox,
  Disclosure,
  EmptyState,
  Icon,
  SegmentedControl,
  Skeleton,
  Tabs,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsTrigger,
  Tooltip,
} from "@/components/ui";

type ProjectStatus = "active" | "paused" | "finished";
type RecommendationFeedback = "useful" | "not-useful" | "not-sure";

const LOCATION_OPTIONS = [
  {
    value: "all",
    label: "All Western New York",
    description: "Any listed geography",
  },
  {
    value: "buffalo",
    label: "Buffalo · in person",
    description: "Work physically located in Buffalo",
  },
  {
    value: "wny-remote",
    label: "Remote from WNY",
    description: "Remote roles explicitly eligible from WNY",
  },
  {
    value: "unknown",
    label: "Geography unknown",
    description: "Source needs clarification",
  },
] as const;

const SOURCE_OPTIONS = [
  {
    value: "all",
    label: "All source conditions",
    description: "Active, retained, and unknown",
  },
  {
    value: "active",
    label: "Active at employer source",
    description: "Checked successfully on the shown date",
  },
  {
    value: "retained",
    label: "Retained after failure",
    description: "Last-known listing; current status unknown",
  },
] as const;

const JOBS = [
  {
    id: "coordinator",
    title: "Digital Projects Coordinator",
    employer: "Prototype employer",
    pay: "$58,000–$68,000",
    place: "Buffalo · in person",
    location: "buffalo",
    source: "active",
    sourceLabel: "Active at employer source · Aug 14",
    sourceTone: "success" as const,
    assisted: true,
  },
  {
    id: "data-ops",
    title: "Junior Data Operations Associate",
    employer: "Prototype employer",
    pay: "$50,000–$60,000",
    place: "Remote · eligible from WNY",
    location: "wny-remote",
    source: "retained",
    sourceLabel: "Status unknown after failed refresh · Aug 14",
    sourceTone: "warning" as const,
    assisted: false,
  },
  {
    id: "support",
    title: "Technical Support Apprentice",
    employer: "Prototype employer",
    pay: "$22–$26 / hour",
    place: "Geography needs confirmation",
    location: "unknown",
    source: "active",
    sourceLabel: "Partner-reported · Aug 13",
    sourceTone: "secondary" as const,
    assisted: false,
  },
] as const;

function FixtureNotice() {
  return (
    <div className="flex items-center gap-2 border-l-2 border-success pl-3 text-xs leading-relaxed text-foreground-secondary">
      <Icon name="file-unknown" className="size-4 text-success" />
      <span>
        Prototype Fixtures — representative states, not real employers,
        openings, people, or activity.
      </span>
    </div>
  );
}

function JobRow({
  job,
  saved,
  onToggleSaved,
  feedback,
  onFeedback,
}: {
  job: (typeof JOBS)[number];
  saved: boolean;
  onToggleSaved: () => void;
  feedback: RecommendationFeedback;
  onFeedback: (value: RecommendationFeedback) => void;
}) {
  return (
    <article className="border-b border-border py-4 first:border-t">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(230px,0.8fr)_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {job.title}
            </h4>
            {job.assisted ? (
              <Badge variant="info" appearance="outline" size="sm">
                Assisted suggestion
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-[13px] text-foreground">
            {job.employer} · {job.pay}
          </p>
          <p className="mt-0.5 text-xs text-foreground-secondary">
            {job.place}
          </p>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Badge
            variant={job.sourceTone}
            appearance="outline"
            size="sm"
            className="max-w-full"
          >
            <span className="truncate">{job.sourceLabel}</span>
          </Badge>
          <span className="text-[11px] text-foreground-secondary">
            Independently owned employer source
          </span>
        </div>
        <Button
          variant={saved ? "secondary" : "outline"}
          size="sm"
          onClick={onToggleSaved}
          leftIcon={<Icon name={saved ? "check" : "plus"} />}
          aria-pressed={saved}
        >
          {saved ? "Saved privately" : "Keep privately"}
        </Button>
      </div>

      {job.assisted ? (
        <Disclosure
          title="Why shown"
          summary="The reason, source condition, uncertainty, and your controls"
          meta="Private"
          className="mt-4 border-b-0"
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <p className="eyebrow-strong">Confirmed facts used</p>
              <p className="mt-1.5 leading-relaxed">
                Your private Project says you organize small community projects
                and document what changed.
              </p>
            </div>
            <div>
              <p className="eyebrow-strong">Inference</p>
              <p className="mt-1.5 leading-relaxed">
                That experience may relate to coordination work. Buffalo
                Projects has not assessed qualification or fit.
              </p>
            </div>
            <div>
              <p className="eyebrow-strong">Still unknown</p>
              <p className="mt-1.5 leading-relaxed">
                Experience equivalency and schedule flexibility are not stated
                at the employer source.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button variant="link" size="sm">
              Correct what was used
            </Button>
            <SegmentedControl<RecommendationFeedback>
              aria-label="Was this suggestion useful?"
              value={feedback}
              onValueChange={onFeedback}
              size="sm"
              options={[
                { value: "useful", label: "Useful" },
                { value: "not-useful", label: "Not useful" },
                { value: "not-sure", label: "Not sure" },
              ]}
            />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-foreground-secondary">
            Your response and the facts above remain private. No employer is
            contacted and nothing is submitted.
          </p>
        </Disclosure>
      ) : null}
    </article>
  );
}

function JobsComposition() {
  const [tab, setTab] = useState<"all" | "saved">("all");
  const [location, setLocation] = useState("all");
  const [source, setSource] = useState("all");
  const [saved, setSaved] = useState(() => new Set<string>(["data-ops"]));
  const [feedback, setFeedback] = useState<RecommendationFeedback>("not-sure");

  const filtered = useMemo(
    () =>
      JOBS.filter(
        (job) =>
          (location === "all" || job.location === location) &&
          (source === "all" || job.source === source) &&
          (tab === "all" || saved.has(job.id)),
      ),
    [location, source, tab, saved],
  );

  const toggleSaved = (id: string) => {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow-strong">Live product composition</p>
          <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-foreground">
            Source-backed Jobs
          </h3>
          <p className="mt-1 max-w-[64ch] text-[13px] leading-relaxed text-foreground-secondary">
            Filters remain close to the results. Saving is private. Reasons and
            unknowns expand in place instead of leaving the list.
          </p>
        </div>
        <FixtureNotice />
      </div>

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as "all" | "saved")}
      >
        <TabsList aria-label="Jobs views">
          <TabsTrigger value="all">All jobs</TabsTrigger>
          <TabsTrigger value="saved">
            Saved <Badge appearance="ghost">{saved.size}</Badge>
          </TabsTrigger>
          <TabsTrigger value="recommended" disabled>
            Introductions unavailable
          </TabsTrigger>
          <TabsIndicator />
        </TabsList>

        <div className="grid gap-3 border-b border-border py-4 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_minmax(220px,1fr)_auto] lg:items-end">
          <Combobox
            label="Location"
            options={LOCATION_OPTIONS}
            value={location}
            onValueChange={setLocation}
            placeholder="Search locations"
          />
          <Combobox
            label="Source condition"
            options={SOURCE_OPTIONS}
            value={source}
            onValueChange={setSource}
            placeholder="Search source conditions"
          />
          <div className="flex flex-wrap gap-2 lg:pb-px">
            {location !== "all" ? (
              <Chip dismissible onDismiss={() => setLocation("all")}>
                {
                  LOCATION_OPTIONS.find((item) => item.value === location)
                    ?.label
                }
              </Chip>
            ) : null}
            {source !== "all" ? (
              <Chip dismissible onDismiss={() => setSource("all")}>
                {SOURCE_OPTIONS.find((item) => item.value === source)?.label}
              </Chip>
            ) : null}
          </div>
        </div>

        <TabsContent value="all" className="py-0">
          {filtered.length ? (
            filtered.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                saved={saved.has(job.id)}
                onToggleSaved={() => toggleSaved(job.id)}
                feedback={feedback}
                onFeedback={setFeedback}
              />
            ))
          ) : (
            <EmptyState
              title="No jobs match these filters"
              description="Clear a filter to widen the source-backed results. Nothing is silently substituted."
              icon={<Icon name="search" />}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLocation("all");
                    setSource("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </TabsContent>
        <TabsContent value="saved" className="py-0">
          {filtered.length ? (
            filtered.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                saved
                onToggleSaved={() => toggleSaved(job.id)}
                feedback={feedback}
                onFeedback={setFeedback}
              />
            ))
          ) : (
            <EmptyState
              title="No Saved Opportunities"
              description="Use “Keep privately” on a job to retain it here. Saving never reveals your interest to an employer."
              icon={<Icon name="lock" />}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PrimitiveStates() {
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [source, setSource] = useState("active");

  return (
    <div className="space-y-8 border-t border-border pt-8">
      <div>
        <p className="eyebrow-strong">Stable primitives · real roles</p>
        <p className="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
          One Buffalo Component serves multiple compositions. The examples below
          expose active, disabled, error, focus, and disclosure behavior without
          introducing a second visual skin.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="border-t border-border pt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow-strong">Segmented control</p>
              <h4 className="mt-1 text-sm font-semibold">Project Status</h4>
            </div>
            <Tooltip content="Project visibility is private">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Project visibility is private"
              >
                <Icon name="lock" />
              </Button>
            </Tooltip>
          </div>
          <div className="mt-4 space-y-4">
            <SegmentedControl<ProjectStatus>
              aria-label="Project Status"
              value={status}
              onValueChange={setStatus}
              options={[
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
                { value: "finished", label: "Finished" },
              ]}
            />
            <p className="text-xs text-foreground-secondary">
              Current state:{" "}
              <strong className="text-foreground">{status}</strong>
            </p>
            <SegmentedControl<ProjectStatus>
              aria-label="Disabled Project Status"
              value="paused"
              onValueChange={() => undefined}
              disabled
              options={[
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
                { value: "finished", label: "Finished" },
              ]}
            />
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <p className="eyebrow-strong">Combobox</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Combobox
              label="Source condition"
              options={SOURCE_OPTIONS}
              value={source}
              onValueChange={setSource}
              helperText="Filterable because the option set can grow."
            />
            <Combobox
              label="Required source"
              options={SOURCE_OPTIONS}
              value=""
              error="Choose a source condition."
              onValueChange={() => undefined}
            />
            <Combobox
              label="Disabled"
              options={SOURCE_OPTIONS}
              value="active"
              disabled
              onValueChange={() => undefined}
            />
            <Combobox
              label="Empty search"
              options={[]}
              emptyMessage="No source conditions found."
              onValueChange={() => undefined}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 border-t border-border pt-5 md:grid-cols-3">
        <div role="status" aria-label="Loading jobs" className="space-y-3">
          <p className="eyebrow-strong">Loading</p>
          <Skeleton variant="title" />
          <Skeleton variant="text" />
          <Skeleton variant="text" className="w-4/5" />
        </div>
        <EmptyState
          size="sm"
          title="Nothing saved yet"
          description="A quiet empty state remains in the page flow."
          icon={<Icon name="inbox" />}
        />
        <Alert variant="destructive" title="Sources could not refresh">
          Retained results must say their current status is unknown.
        </Alert>
      </div>
    </div>
  );
}

export function SelectionDisclosureDemos() {
  return (
    <div className="space-y-12">
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        Base UI supplies keyboard, focus, selection, positioning, and disclosure
        semantics. Shadcn informed the composable part APIs. Buffalo Projects
        owns the visual language, state labels, and product compositions.
      </p>
      <JobsComposition />
      <PrimitiveStates />
    </div>
  );
}
