"use client";

import {
  ArrowRight,
  Bell,
  Check,
  CircleAlert,
  CircleDot,
  ClipboardCheck,
  Columns3,
  Command,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FileWarning,
  GitBranch,
  Home,
  LayoutDashboard,
  Link2,
  ListFilter,
  Lock,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState } from "react";

import {
  ActionItemRow,
  Badge,
  BadgeButton,
  BadgeDot,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
  CoreObjectFrame,
  Dot,
  EmptyState,
  EvidenceReviewDrawer,
  EvidenceRow,
  EvidenceRail,
  FeaturedProjectProof,
  Filter,
  Input,
  InspectionDrawer,
  MetricTile,
  ProjectRow,
  ProjectComposer,
  ProjectClaimHeader,
  PublicProjectHero,
  PublicProofTimeline,
  OperatorQueueTable,
  Rail,
  RailItem,
  RailSection,
  ProofTimeline,
  ReadinessGate,
  SendKit,
  Skeleton,
  SignalNextAction,
  SourceHealthRow,
  StatusPill,
  SupportActionRow,
  Surface,
  Textarea,
  TrustGapCard,
  VouchBlock,
  VoiceInput,
  WorkspaceRegion,
  WorkspaceShell,
} from "@/components/ui-next";

const foundations = [
  {
    name: "Canvas",
    value: "hsl(var(--background))",
    className: "bg-background",
    note: "Warm native workspace",
  },
  {
    name: "Panel",
    value: "hsl(var(--surface-elevated))",
    className: "bg-surface-elevated",
    note: "Quiet inspection layer",
  },
  {
    name: "Ink",
    value: "hsl(var(--foreground))",
    className: "bg-foreground",
    note: "Primary text and action",
  },
  {
    name: "Focus",
    value: "hsl(var(--primary))",
    className: "bg-primary",
    note: "Selection and send path",
  },
  {
    name: "Success",
    value: "hsl(var(--success))",
    className: "bg-success",
    note: "Verified proof",
  },
  {
    name: "Warning",
    value: "hsl(var(--warning))",
    className: "bg-warning",
    note: "Evidence gap",
  },
];

const proofItems = [
  {
    label: "Repository",
    value: "github.com/maya/civic-signal-map",
    state: "Verified",
    icon: GitBranch,
  },
  {
    label: "Outcome",
    value: "11 neighborhood groups used the map in grant review",
    state: "Needs source",
    icon: ClipboardCheck,
  },
  {
    label: "Vouch",
    value: "Professor review confirms role and research scope",
    state: "Private",
    icon: ShieldCheck,
  },
];

const migrationSteps = [
  "Foundations",
  "Controls",
  "Project cards",
  "Evidence objects",
  "Public proof pages",
  "Operator review",
];

const navItems = [
  { label: "Now", icon: Home, active: true },
  { label: "Projects", icon: Columns3 },
  { label: "Sources", icon: Link2 },
  { label: "Signals", icon: Bell },
  { label: "Settings", icon: Settings },
];

const reviewQueue = [
  {
    id: "maya",
    student: "Maya Chen",
    project: "Civic signal map",
    status: "Ready",
    gap: "Outcome source",
    score: "84",
  },
  {
    id: "jon",
    student: "Jon Bell",
    project: "Campus pantry intake",
    status: "Needs review",
    gap: "Role clarity",
    score: "71",
  },
  {
    id: "ari",
    student: "Ari Patel",
    project: "Research poster archive",
    status: "Private",
    gap: "Publish approval",
    score: "68",
  },
];

const longProofUrl =
  "https://buffaloprojects.com/b/maya-chen/civic-signal-map-for-neighborhood-grants-and-reviewer-ready-evidence?token=link-only-proof-packet-with-long-review-context";

function SectionIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5 flex flex-col gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
        {eyebrow}
      </p>
      <h2 className="text-2xl font-semibold tracking-normal text-foreground">
        {title}
      </h2>
      <p className="max-w-2xl text-sm leading-6 text-foreground-secondary">
        {description}
      </p>
    </div>
  );
}

function MiniRule({ children }: { children: string }) {
  return (
    <li className="flex gap-2 text-sm leading-6 text-foreground-secondary">
      <Check aria-hidden className="mt-1 size-4 shrink-0 text-success" />
      <span>{children}</span>
    </li>
  );
}

function EvidenceObject() {
  return (
    <Surface variant="raised" radius="xl" padding="lg" className="space-y-5">
      <CoreObjectFrame
        eyebrow="Project"
        icon={<GitBranch aria-hidden />}
        title="Civic signal map for neighborhood grants"
        description="A research and mapping project that helped local groups compare funding eligibility, documentation gaps, and reviewer-ready claims."
        owner="Maya Chen"
        source="GitHub + field notes"
        timestamp="2h ago"
        visibility="Link-only"
        evidenceCount={7}
        trustState="success"
        trustLabel="3 verified sources"
        readinessState="warning"
        readinessLabel="2 gaps"
        strongestArtifact="Live map used in a neighborhood grant review packet."
        primaryAction={
          <Button size="sm" rightIcon={<ExternalLink aria-hidden />}>
            Open page
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile value="84" label="density score" />
        <MetricTile value="7" label="evidence links" />
        <MetricTile value="2" label="reviewer questions" />
      </div>

      <div className="divide-y divide-glass-border border-y border-glass-border">
        {proofItems.map((item) => {
          const Icon = item.icon;

          return (
            <div key={item.label} className="flex items-start gap-3 py-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-glass-border bg-background text-foreground-secondary">
                <Icon aria-hidden className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">
                    {item.label}
                  </p>
                  <Badge
                    variant={
                      item.state === "Verified"
                        ? "success"
                        : item.state === "Private"
                          ? "secondary"
                          : "warning"
                    }
                    appearance="light"
                    size="sm"
                  >
                    {item.state}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-sm text-foreground-secondary">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </Surface>
  );
}

function ComposerPreview() {
  const [value, setValue] = useState("");

  return (
    <ProjectComposer
      value={value}
      onValueChange={setValue}
      onSubmit={() => setValue("")}
      emptyTitle="What are you trying to prove?"
      emptyDescription="Capture raw work, repo links, screenshots, metrics, voice notes, or reviewer questions from one dark command surface."
      approval={{
        label: "Approval flow",
        description:
          "Captured work stays private until proof and visibility checks pass.",
        state: value.length > 20 ? "ready" : "needs-review",
      }}
    />
  );
}

function VoiceCapturePreview() {
  return (
    <Surface
      variant="raised"
      radius="xl"
      padding="lg"
      className="space-y-5 bg-background"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="primary" appearance="light">
            Voice mode
          </Badge>
          <h3 className="mt-4 text-xl font-semibold tracking-normal text-foreground">
            Log the messy middle without typing
          </h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
            Darker capture mode should feel like belief: focused, private,
            serious, and ready to turn spoken work into project evidence or new
            feature ideas.
          </p>
        </div>
        <VoiceInput label="Start voice log" />
      </div>
      <div className="grid divide-y divide-glass-border border-y border-glass-border md:grid-cols-3 md:divide-x md:divide-y-0">
        {[
          ["Work log", "What changed, what shipped, what blocked you."],
          ["Evidence note", "Why this source matters and who can verify it."],
          [
            "Feature idea",
            "New workflow capture without interrupting build mode.",
          ],
        ].map(([title, description]) => (
          <div key={title} className="py-3 md:px-3 md:first:pl-0 md:last:pr-0">
            <p className="text-sm font-medium text-foreground">{title}</p>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              {description}
            </p>
          </div>
        ))}
      </div>
    </Surface>
  );
}

function CardSystemPreview() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
      <Card variant="evidence" radius="xl" padding="lg">
        <CoreObjectFrame
          eyebrow="Evidence card"
          icon={<GitBranch aria-hidden />}
          title="Repository supports the build claim"
          description="Cards make one bounded object easier to trust: source, provenance, confidence, gap, and next action."
          source="GitHub"
          timestamp="Fresh"
          visibility="Public"
          trustState="success"
          trustLabel="Verified"
          readinessState="warning"
          readinessLabel="1 open gap"
          strongestArtifact="26 commits, README, and live deployment detected."
          primaryAction={
            <Button size="sm" rightIcon={<ExternalLink aria-hidden />}>
              Inspect source
            </Button>
          }
          secondaryAction={
            <Button size="sm" variant="secondary">
              Add note
            </Button>
          }
        />
      </Card>

      <div className="grid gap-4">
        <Card variant="warning" padding="md">
          <CardHeader>
            <div>
              <CardMeta>Trust gap</CardMeta>
              <CardTitle className="mt-2">
                Outcome claim needs a source
              </CardTitle>
            </div>
            <Badge variant="warning" appearance="light">
              Fix first
            </Badge>
          </CardHeader>
          <CardDescription>
            Warning cards should be specific and actionable, not generic alert
            containers.
          </CardDescription>
        </Card>
        <Card variant="note" padding="md">
          <CardTitle className="flex items-center gap-2">
            <MessageSquareText aria-hidden className="size-4" />
            Coach note
          </CardTitle>
          <CardDescription className="mt-2">
            The strongest proof is the organizer test. Attach that note before
            sending this to a reviewer.
          </CardDescription>
        </Card>
      </div>
    </div>
  );
}

function ProofWorkflowPrimitives() {
  return (
    <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
      <ReadinessGate
        status="not-ready"
        title="Grant reviewer send is not ready yet"
        description="Readiness is a workflow gate, not a dashboard score. It should show what is ready, what is risky, and the next repair."
        checks={[
          {
            label: "Repository evidence",
            status: "ready",
            description: "README, commits, and deployment are inspectable.",
          },
          {
            label: "Outcome source",
            status: "missing",
            description: "Attach the organizer note before publishing.",
          },
          {
            label: "Mentor vouch",
            status: "private",
            description: "Stored privately until Maya approves visibility.",
          },
        ]}
        nextAction={<Button size="sm">Add outcome source</Button>}
        secondaryAction={
          <Button size="sm" variant="secondary">
            Keep private
          </Button>
        }
      />

      <div className="grid gap-4">
        <TrustGapCard
          title="Outcome claim needs a source"
          gap="The page says 11 neighborhood groups used the map, but no source is attached."
          whyItMatters="The repository proves the build, but the strongest impact claim still needs provenance."
          reviewerImpact="A reviewer may trust the craft while doubting the result."
          repairAction={<Button size="sm">Attach source</Button>}
          dismissAction={
            <Button size="sm" variant="ghost">
              Defer
            </Button>
          }
        />
        <SendKit
          audience="grant reviewer"
          strongestLink="buffaloprojects.com/b/maya/civic-map"
          snippet="I built a civic signal map with repo, live map, and field notes attached. One outcome source is still marked as a repair item."
          privacyWarning="Mentor vouch stays private until Maya approves it."
          vouchAsk="Can you confirm Maya's role in the field research?"
          signalToWatch="Did the reviewer open the live map after reading the claim?"
          primaryAction={
            <Button size="sm" rightIcon={<Send aria-hidden />}>
              Draft send
            </Button>
          }
          secondaryAction={
            <Button size="sm" variant="secondary">
              Copy snippet
            </Button>
          }
        />
      </div>
    </div>
  );
}

function PatternGallery() {
  return (
    <div className="grid gap-4 lg:grid-cols-[0.72fr_1.08fr_0.72fr]">
      <Surface variant="solid" radius="xl" padding="lg" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">
              Navigation shell
            </p>
            <p className="text-xs text-foreground-secondary">
              Compact, stable, current route obvious.
            </p>
          </div>
          <Button size="icon-sm" variant="ghost" aria-label="More options">
            <MoreHorizontal aria-hidden />
          </Button>
        </div>
        <div className="rounded-shell border border-glass-border bg-background p-2">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className={`flex items-center gap-3 rounded-control px-3 py-2 text-sm ${
                  item.active
                    ? "bg-foreground text-background"
                    : "text-foreground-secondary"
                }`}
              >
                <Icon aria-hidden className="size-4" />
                <span className="font-medium">{item.label}</span>
              </div>
            );
          })}
        </div>
      </Surface>

      <Surface variant="solid" radius="xl" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              Filters, rows, and dense lists
            </p>
            <p className="text-xs text-foreground-secondary">
              The product needs scan-first components for repeat work.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Filter active>Needs action</Filter>
            <Filter>Verified</Filter>
            <Filter>Private</Filter>
          </div>
        </div>
        <div className="divide-y divide-glass-border overflow-hidden rounded-panel border border-glass-border bg-background">
          <ProjectRow
            title="Civic signal map for neighborhood grants"
            claim="Maps eligibility, documentation gaps, and reviewer-ready claims."
            readiness="needs-evidence"
            evidenceCount={3}
            updatedAt="2h"
          />
          <EvidenceRow
            icon={<GitBranch aria-hidden />}
            sourceType="Repository"
            title="github.com/maya/civic-signal-map"
            description="README, commits, and live deployment detected."
            state="verified"
            freshness="Fresh"
          />
          <SourceHealthRow
            icon={<ShieldCheck aria-hidden />}
            title="Mentor vouch"
            description="Private until Maya approves visibility."
            state="contributing"
            contribution="1 vouch"
          />
          <SignalNextAction
            title="Reviewer opened twice without clicking the repo"
            description="Move the strongest artifact above the fold and draft a shorter send note."
            signal="viewed"
            actionLabel="Draft send"
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <ActionItemRow
            animated={false}
            label="Attach outcome source"
            description="Needed before this proof page is reviewer ready."
            icon={<FileCheck2 aria-hidden className="size-5" />}
          />
          <ActionItemRow
            animated={false}
            completed
            label="Connect repository"
            description="Code source is verified and visible."
          />
        </div>
      </Surface>

      <Rail
        title="Readiness rail"
        description="Persistent side context for proof, privacy, and send readiness."
        actions={
          <Badge variant="warning" appearance="light">
            2 gaps
          </Badge>
        }
      >
        <RailSection title="Evidence">
          <RailItem
            active
            icon={<ShieldCheck aria-hidden />}
            label="Repository"
            value="Verified"
            description="README, commits, and live URL are attached."
            status="success"
            statusLabel="Ready"
          />
          <RailItem
            icon={<FileWarning aria-hidden />}
            label="Outcome source"
            value="Missing"
            description="Attach a source before this can be sent."
            status="warning"
            statusLabel="Missing source"
          />
        </RailSection>
        <RailSection title="Privacy">
          <RailItem
            icon={<Eye aria-hidden />}
            label="Mentor vouch"
            value="Private"
            description="Stored in the workspace until approved."
            status="secondary"
            statusLabel="Private"
          />
        </RailSection>
        <RailSection title="Next action">
          <Button size="sm" className="w-full" rightIcon={<Send aria-hidden />}>
            Draft send
          </Button>
        </RailSection>
      </Rail>
    </div>
  );
}

function StateGallery() {
  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <Surface variant="solid" radius="xl" padding="lg">
        <p className="text-sm font-medium text-foreground">Loading</p>
        <div className="mt-4 space-y-3">
          <Skeleton variant="row" />
          <Skeleton variant="row" />
          <Skeleton className="h-20 rounded-panel" />
        </div>
      </Surface>
      <Surface variant="solid" radius="xl" padding="lg">
        <p className="text-sm font-medium text-foreground">Disabled</p>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          Publish stays unavailable until the student resolves privacy and
          provenance checks.
        </p>
        <Button className="mt-4" disabled>
          Publish page
        </Button>
      </Surface>
      <Surface variant="solid" radius="xl" padding="lg">
        <p className="text-sm font-medium text-foreground">Error</p>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          Source sync failed. Keep the previous evidence visible and let the
          student retry.
        </p>
        <Button className="mt-4" variant="danger">
          Retry sync
        </Button>
      </Surface>
      <Surface variant="solid" radius="xl" padding="lg">
        <p className="text-sm font-medium text-foreground">Permission</p>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          Private vouches appear in workspace review, not on public proof pages.
        </p>
        <StatusPill className="mt-4" status="archived" label="Private" />
      </Surface>
    </div>
  );
}

function ComponentStressGallery() {
  const [disabledComposerValue, setDisabledComposerValue] = useState(
    "Draft proof locked while privacy review is running. The composer keeps the full text visible enough to inspect without allowing accidental send.",
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Surface variant="raised" radius="xl" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-glass-border pb-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              Long content and narrow containers
            </p>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
              Rows should wrap descriptions, truncate URLs intentionally, and
              keep actions reachable when content is messy.
            </p>
          </div>
          <Badge variant="info" appearance="light">
            Stress pass
          </Badge>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 overflow-hidden rounded-panel border border-glass-border bg-background">
            <ProjectRow
              title="Civic signal map for neighborhood grants, field research, reviewer packet preparation, and post-send learning"
              claim="Maps eligibility, documentation gaps, organizer interviews, reviewer objections, and the exact proof that needs to be repaired before this can be sent again."
              readiness="needs-evidence"
              evidenceCount={12}
              updatedAt="just now"
            />
            <EvidenceRow
              icon={<GitBranch aria-hidden />}
              sourceType="Repository"
              title="github.com/maya-chen/civic-signal-map-with-extremely-long-repository-name-and-review-notes"
              description={longProofUrl}
              state="verified"
              freshness="Fresh"
            />
            <SourceHealthRow
              icon={<Link2 aria-hidden />}
              title="Organizer notes, spreadsheet exports, and public meeting archive"
              description="Several sources contribute to one claim. The row needs to explain contribution without becoming a card grid."
              state="stale"
              contribution="Needs refresh"
            />
            <SignalNextAction
              title="Reviewer opened the page three times, clicked the live map, then asked where the outcome source came from"
              description="Treat this as a trust gap, not a vanity metric. Move the source near the outcome claim before sending another follow-up."
              signal="asked"
              actionLabel="Fix gap"
            />
          </div>

          <div className="min-w-0 space-y-3">
            <Card disabled variant="warning" padding="md">
              <CardMeta>Disabled object</CardMeta>
              <CardTitle className="mt-2">
                Publish locked until private vouch is approved
              </CardTitle>
              <CardDescription className="mt-2">
                Disabled cards preserve the object and reason without inviting
                an unsafe action.
              </CardDescription>
            </Card>
            <EmptyState
              title="No reviewer questions yet"
              description="Questions appear after someone inspects the project or asks for proof. Keep the empty state specific to the workflow."
              action={{ label: "Send proof", href: "/app" }}
            />
          </div>
        </div>
      </Surface>

      <div className="grid gap-4">
        <ProjectComposer
          value={disabledComposerValue}
          onValueChange={setDisabledComposerValue}
          onSubmit={() => undefined}
          disabled
          emptyTitle="Privacy review in progress"
          emptyDescription="Disabled composer state keeps capture context visible while preventing accidental changes during proof review."
          approval={{
            label: "Visibility",
            description: "One private source needs approval before sending.",
            state: "blocked",
          }}
        />
        <Surface variant="solid" radius="xl" padding="lg">
          <p className="text-sm font-medium text-foreground">Loading rows</p>
          <div className="mt-4 space-y-3">
            <Skeleton variant="row" />
            <Skeleton variant="row" />
            <Skeleton className="h-16 rounded-panel" />
          </div>
        </Surface>
      </div>
    </div>
  );
}

function WorkspacePreview() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const nav = (
    <nav aria-label="Buffalo workspace" className="space-y-1">
      <div className="mb-4 flex items-center gap-2 px-2">
        <div className="flex size-8 items-center justify-center rounded-full bg-foreground text-background">
          <Command aria-hidden className="size-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">Buffalo</p>
          <p className="text-xs text-foreground-secondary">Workspace</p>
        </div>
      </div>
      {navItems.slice(0, 4).map((item) => {
        const Icon = item.icon;

        return (
          <button
            key={item.label}
            type="button"
            aria-pressed={item.active}
            className={`flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm transition-colors ${
              item.active
                ? "bg-foreground text-background"
                : "text-foreground-secondary hover:bg-surface-elevated hover:text-foreground"
            }`}
          >
            <Icon aria-hidden className="size-4" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );

  const rail = (
    <Rail
      title="Send readiness"
      description="Context stays visible while the project is shaped into proof."
      variant="ghost"
      padding="none"
      actions={
        <Badge variant="warning" appearance="light">
          2 gaps
        </Badge>
      }
    >
      <RailSection title="Trust">
        <RailItem
          icon={<ShieldCheck aria-hidden />}
          label="Repository"
          value="Verified"
          status="success"
          statusLabel="Ready"
        />
        <RailItem
          icon={<FileWarning aria-hidden />}
          label="Outcome source"
          value="Missing"
          description="Needed before sending to a grant reviewer."
          status="warning"
          statusLabel="Trust gap"
        />
      </RailSection>
      <RailSection title="Next action">
        <Button className="w-full" size="sm" rightIcon={<Send aria-hidden />}>
          Draft send
        </Button>
      </RailSection>
    </Rail>
  );

  return (
    <>
      <WorkspaceShell nav={nav} rail={rail}>
        <WorkspaceRegion
          header={
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge variant="info" appearance="light">
                  Spatial operating system
                </Badge>
                <h3 className="mt-3 text-2xl font-semibold text-foreground">
                  What should become sendable today?
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
                  The app shell keeps navigation, composer, dense rows, context
                  rail, and inspection drawer in one proof workspace.
                </p>
              </div>
              <StatusPill status="building" label="Drafting" />
            </div>
          }
          composer={<ComposerPreview />}
        >
          <div className="overflow-hidden rounded-panel border border-glass-border bg-surface-elevated">
            <EvidenceRow
              icon={<GitBranch aria-hidden />}
              sourceType="Repository"
              title="github.com/maya/civic-signal-map"
              description="README, commits, and live deployment detected."
              state="verified"
              freshness="Fresh"
              onClick={() => setDrawerOpen(true)}
              data-testid="design-system-evidence-drawer-trigger"
            />
            <EvidenceRow
              icon={<FileWarning aria-hidden />}
              sourceType="Outcome"
              title="11 neighborhood groups used the map"
              description="Useful reviewer claim, but the source still needs to be attached."
              state="missing-source"
              freshness="Repair"
              onClick={() => setDrawerOpen(true)}
            />
            <SignalNextAction
              title="Mentor asked what changed after the pilot"
              description="Answer the reviewer question and add it to the send kit."
              signal="asked"
              actionLabel="Answer"
              onClick={() => setDrawerOpen(true)}
            />
          </div>
        </WorkspaceRegion>
      </WorkspaceShell>

      <InspectionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Evidence inspection"
        description="Review provenance, visibility, contribution, and repair action without leaving the project."
        actions={
          <Badge variant="success" appearance="light">
            Inspectable
          </Badge>
        }
      >
        <div className="space-y-4">
          <Surface variant="panel" radius="lg" padding="md">
            <p className="text-sm font-medium text-foreground">
              Source contribution
            </p>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              Public repository evidence confirms the project is inspectable,
              but the outcome claim still needs an attached source before send.
            </p>
          </Surface>
          <Button size="sm" rightIcon={<Send aria-hidden />}>
            Add to send kit
          </Button>
        </div>
      </InspectionDrawer>
    </>
  );
}

function ProjectProofWorkspacePreview() {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <ProjectClaimHeader
          title="Civic signal map for neighborhood grants"
          claim="Maps eligibility, documentation gaps, and reviewer-ready claims so local organizations can shape stronger grant packets."
          owner="Maya Chen"
          visibility="link-only"
          readiness="needs-proof"
          evidenceCount={7}
          updatedAt="2h ago"
          strongestArtifact="Live map used in a neighborhood grant review packet."
          primaryAction={
            <Button size="sm" rightIcon={<Send aria-hidden />}>
              Draft send
            </Button>
          }
          secondaryAction={
            <Button
              size="sm"
              variant="secondary"
              rightIcon={<ExternalLink aria-hidden />}
            >
              Open page
            </Button>
          }
        />
        <ProofTimeline
          strongestArtifact="Live map used in a neighborhood grant review packet."
          milestones={[
            {
              id: "prototype",
              title: "Prototype shipped",
              description: "Built first eligibility map from public data.",
              date: "Feb 12",
            },
            {
              id: "pilot",
              title: "Organizer tested",
              description: "Field note confirms real review workflow.",
              date: "Mar 03",
            },
          ]}
          evidence={[
            {
              id: "repo",
              sourceType: "Repository",
              title: "github.com/maya/civic-signal-map",
              description: "README, commits, and live deployment detected.",
              state: "verified",
              freshness: "Fresh",
              icon: <GitBranch aria-hidden />,
            },
            {
              id: "outcome",
              sourceType: "Outcome",
              title: "11 neighborhood groups used the map",
              description:
                "Useful reviewer claim, but the source still needs to be attached.",
              state: "missing-source",
              freshness: "Repair",
              icon: <FileWarning aria-hidden />,
            },
            {
              id: "vouch",
              sourceType: "Vouch",
              title: "Professor review confirms research scope",
              description: "Private until Maya approves visibility.",
              state: "private",
              freshness: "Private",
              icon: <ShieldCheck aria-hidden />,
            },
          ]}
          questions={[
            {
              id: "role",
              question: "What exactly was Maya responsible for?",
              answer: "Mapping, interface, and grant packet structure.",
              state: "answered",
            },
            {
              id: "outcome-source",
              question: "Where is the outcome source?",
              state: "open",
            },
          ]}
        />
      </div>
      <EvidenceRail
        evidenceCount={7}
        verifiedCount={4}
        privateCount={1}
        missingCount={1}
        weakCount={1}
        freshness="Repository checked 2h ago"
        sourceHealth="missing"
      />
    </div>
  );
}

function PublicProjectPreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="flex items-center justify-between border-b border-glass-border bg-surface-elevated px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-destructive" />
          <span className="size-2.5 rounded-full bg-warning" />
          <span className="size-2.5 rounded-full bg-success" />
        </div>
        <div className="rounded-full border border-glass-border bg-background px-3 py-1 text-xs text-foreground-secondary">
          buffaloprojects.com/b/maya/civic-map
        </div>
        <Eye aria-hidden className="size-4 text-foreground-secondary" />
      </div>
      <div className="space-y-4 p-5 sm:p-7">
        <PublicProjectHero
          maker="Maya Chen"
          title="Civic signal map"
          claim="A concise proof page with role, artifacts, evidence, outcomes, and the remaining gaps a reviewer should know about."
          visibility="link-only"
          evidenceCount={7}
          strongestArtifact="Live map used in a neighborhood grant review packet."
          primaryInspectionHref="#timeline"
        />
        <PublicProofTimeline
          strongestArtifact="Live map used in a neighborhood grant review packet."
          milestones={[
            {
              id: "prototype",
              title: "Prototype shipped",
              description: "Built first eligibility map from public data.",
              date: "Feb 12",
            },
            {
              id: "organizer",
              title: "Organizer tested",
              description: "Source attached, provenance visible.",
              date: "Mar 03",
            },
            {
              id: "packet",
              title: "Grant packet used",
              description: "Outcome claim is visible with one source repair.",
              date: "Apr 18",
            },
          ]}
          evidence={[
            {
              id: "repo",
              sourceType: "Repository",
              title: "github.com/maya/civic-signal-map",
              description: "README, commits, and live deployment detected.",
              state: "verified",
              freshness: "Fresh",
              icon: <GitBranch aria-hidden />,
            },
          ]}
          questions={[
            {
              id: "role",
              question: "What exactly was Maya responsible for?",
              answer: "Mapping, interface, and grant packet structure.",
              state: "answered",
            },
          ]}
        />
        <VouchBlock
          state="success"
          title="Role confirmed by professor review"
          description="The vouch confirms Maya led the mapping interface and field research structure."
          witness="Professor Lee, Community Research Lab"
        />
      </div>
    </div>
  );
}

function PublicProfilePreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="grid gap-0 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="border-b border-glass-border bg-surface-elevated p-5 sm:p-7 lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full bg-foreground text-background">
              MC
            </div>
            <div>
              <h3 className="text-xl font-semibold text-foreground">
                Maya Chen
              </h3>
              <p className="text-sm text-foreground-secondary">
                Civic tech, mapping, community research
              </p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-foreground-secondary">
            Builds tools that help neighborhood groups turn scattered local data
            into grant-ready evidence packets.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge variant="success" appearance="light">
              4 sendable projects
            </Badge>
            <Badge variant="secondary">Owner controls hidden</Badge>
          </div>
        </div>
        <div className="p-5 sm:p-7">
          <p className="text-sm font-medium text-foreground">Featured proof</p>
          <div className="mt-4">
            <FeaturedProjectProof
              title="Civic signal map"
              claim="Reviewer sees the strongest artifact, evidence density, and trust gap before profile decoration."
              maker="Maya Chen"
              href="#project"
              evidenceCount={7}
              openGapCount={1}
              strongestArtifact="Live map used in a neighborhood grant review packet."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function OperatorPreview() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-border bg-surface-elevated px-5 py-4">
          <div className="flex items-center gap-3">
            <LayoutDashboard aria-hidden className="size-5 text-foreground" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Operator review
              </p>
              <p className="text-xs text-foreground-secondary">
                Prioritize trust gaps, not generic activity.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<ListFilter aria-hidden />}
          >
            Filter queue
          </Button>
        </div>
        <div className="space-y-3 p-3">
          <OperatorQueueTable
            items={reviewQueue.map((row) => ({
              id: row.id,
              builder: row.student,
              project: row.project,
              trustGap: row.gap,
              readiness:
                row.status === "Ready"
                  ? "ready"
                  : row.status === "Private"
                    ? "private"
                    : "needs-review",
              risk:
                row.status === "Ready"
                  ? "low"
                  : row.status === "Private"
                    ? "medium"
                    : "high",
              lastActivity: "2h ago",
              score: Number(row.score),
            }))}
            onInspect={() => setDrawerOpen(true)}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <SupportActionRow
              title="Approve source repair"
              description="Marks the attached source as usable for reviewer proof."
              auditContext="operator id, project id, source id, timestamp"
              risk="medium"
              icon={<ShieldCheck aria-hidden />}
            />
            <SupportActionRow
              title="Hide unsafe evidence"
              description="Keeps a private artifact out of the public proof page."
              auditContext="operator id, visibility change, reason"
              risk="high"
              icon={<FileWarning aria-hidden />}
            />
          </div>
        </div>
      </div>
      <EvidenceReviewDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Civic signal map evidence"
        source="github.com/maya/civic-signal-map"
        provenance="Repository, README, deployment, and public commits detected."
        visibility="link-only"
        contribution="Confirms the build exists; outcome source still needs repair."
        risk="Outcome claim needs an organizer source before reviewer send."
        actions={
          <>
            <Button size="sm">Approve repair</Button>
            <Button size="sm" variant="secondary">
              Flag risk
            </Button>
          </>
        }
      />
    </>
  );
}

export function RedesignShowcase() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-10 sm:px-6 lg:px-8">
        <header className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
          <div>
            <Badge variant="info" appearance="light">
              Buffalo Projects redesign system
            </Badge>
            <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-normal text-foreground sm:text-6xl">
              Calm enough to trust. Precise enough to send.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-foreground-secondary">
              A full-system showcase for refining Buffalo around native Apple
              polish and ChatGPT-like clarity: simple surfaces, exact controls,
              visible evidence, and no decorative theater.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button rightIcon={<ArrowRight aria-hidden />}>
                Start migration
              </Button>
              <Button variant="secondary" leftIcon={<FileText aria-hidden />}>
                Review rules
              </Button>
            </div>
          </div>
          <Surface variant="raised" radius="xl" padding="lg">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-foreground">
                  System posture
                </p>
                <p className="text-xs text-foreground-secondary">
                  Product register, evidence workspace.
                </p>
              </div>
              <Badge variant="success" appearance="light">
                Direction locked
              </Badge>
            </div>
            <ul className="mt-5 space-y-2">
              <MiniRule>
                Use one focused accent for selection and send paths.
              </MiniRule>
              <MiniRule>
                Make project artifacts carry more weight than chrome.
              </MiniRule>
              <MiniRule>
                Prefer native controls, tight rhythm, and quiet panels.
              </MiniRule>
              <MiniRule>
                Show gaps, provenance, privacy, and recovery states.
              </MiniRule>
            </ul>
          </Surface>
        </header>

        <section>
          <SectionIntro
            eyebrow="01 Foundations"
            title="Tokens that make the product feel native"
            description="The palette stays restrained: tinted surfaces, sharp ink, low-noise borders, and semantic colors reserved for trust decisions."
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {foundations.map((item) => (
              <Surface key={item.name} variant="panel" radius="lg" padding="md">
                <div
                  className={`h-24 rounded-panel border border-glass-border ${item.className}`}
                />
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-foreground-secondary">
                      {item.note}
                    </p>
                  </div>
                  <code className="rounded-md bg-surface-elevated px-2 py-1 text-[11px] text-foreground-secondary">
                    {item.value}
                  </code>
                </div>
              </Surface>
            ))}
          </div>
        </section>

        <section>
          <SectionIntro
            eyebrow="02 Atoms"
            title="Controls with familiar behavior"
            description="Buttons, fields, labels, and status atoms should feel like a precise product workspace: compact, readable, keyboard-visible, and easy to repeat."
          />
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <Surface variant="solid" radius="xl" padding="lg">
              <p className="text-sm font-medium text-foreground">Buttons</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button isLoading>Saving</Button>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button size="icon-sm" aria-label="Add project">
                  <Plus aria-hidden />
                </Button>
                <Button size="icon-sm" variant="secondary" aria-label="Search">
                  <Search aria-hidden />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="Copy link">
                  <Link2 aria-hidden />
                </Button>
              </div>
            </Surface>
            <Surface variant="solid" radius="xl" padding="lg">
              <p className="text-sm font-medium text-foreground">Fields</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Input
                  label="Project title"
                  placeholder="Civic signal map"
                  helperText="Use the name a reviewer will recognize."
                />
                <Input
                  label="Public URL"
                  placeholder="https://..."
                  error="Add a source before publishing."
                />
              </div>
              <Textarea
                className="mt-4 min-h-24"
                label="Reviewer summary"
                placeholder="What did you build, what proof exists, and what changed because of it?"
              />
            </Surface>
          </div>
          <Surface variant="panel" radius="xl" padding="lg" className="mt-4">
            <p className="text-sm font-medium text-foreground">
              Badges and states
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge>Primary</Badge>
              <Badge variant="secondary">Private</Badge>
              <Badge variant="info" appearance="light">
                Selected
              </Badge>
              <Badge variant="success" appearance="light">
                Verified
              </Badge>
              <Badge variant="warning" appearance="light">
                Missing evidence
              </Badge>
              <Badge variant="destructive" appearance="light">
                Blocked
              </Badge>
              <Badge variant="outline" shape="circle">
                <BadgeDot />
                Source
                <BadgeButton aria-label="Remove source">
                  <X aria-hidden />
                </BadgeButton>
              </Badge>
              <span className="inline-flex items-center gap-2 text-sm text-foreground-secondary">
                <Dot variant="success" /> Autosaved
              </span>
            </div>
          </Surface>
        </section>

        <section>
          <SectionIntro
            eyebrow="03 Components"
            title="Product objects before decoration"
            description="Every composed component should clarify the project, the evidence, the next action, or the risk. Nothing exists just to make the surface busier."
          />
          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <EvidenceObject />
            <div className="grid gap-4">
              <ComposerPreview />
              <Card variant="note" padding="md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquareText aria-hidden className="size-4" />
                    Coach note
                  </CardTitle>
                  <CardDescription>
                    The strongest proof is the organizer test. Attach that note
                    before sending this to a reviewer.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" variant="secondary">
                    Attach source
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
          <div className="mt-4">
            <VoiceCapturePreview />
          </div>
          <div className="mt-4">
            <CardSystemPreview />
          </div>
          <div className="mt-4">
            <ProofWorkflowPrimitives />
          </div>
        </section>

        <section>
          <SectionIntro
            eyebrow="04 Patterns"
            title="Reusable workflow grammar"
            description="The redesign needs more than polished atoms. Navigation, filters, rows, status patterns, and recovery states need one shared language."
          />
          <div className="grid gap-4">
            <PatternGallery />
            <StateGallery />
            <ComponentStressGallery />
          </div>
        </section>

        <section>
          <SectionIntro
            eyebrow="05 Full surfaces"
            title="Representative pages for refinement"
            description="Whole surfaces keep the aesthetic honest: authenticated workspace, public profile, public proof page, operator queue, and edge states all share one vocabulary."
          />
          <div className="grid gap-4">
            <WorkspacePreview />
            <ProjectProofWorkspacePreview />
            <PublicProfilePreview />
            <PublicProjectPreview />
            <OperatorPreview />
            <div className="grid gap-4 lg:grid-cols-3">
              <EmptyState
                title="No evidence attached yet"
                description="Add a repo, screenshot, source note, or reviewer vouch so the project can be inspected."
                icon={<CircleDot aria-hidden className="size-5" />}
                action={{ label: "Add first source", href: "/app/settings" }}
              />
              <Surface variant="solid" radius="xl" padding="lg">
                <div className="flex items-start gap-3">
                  <CircleAlert
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-warning"
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Reviewer risk
                    </p>
                    <p className="mt-1 text-sm leading-6 text-foreground-secondary">
                      The outcome claim needs a source. Keep it private or
                      attach a note before publishing.
                    </p>
                  </div>
                </div>
              </Surface>
              <Surface variant="solid" radius="xl" padding="lg">
                <div className="flex items-start gap-3">
                  <Lock
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-foreground-secondary"
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Permission state
                    </p>
                    <p className="mt-1 text-sm leading-6 text-foreground-secondary">
                      Vouches can be stored privately until a student approves
                      them for a public proof page.
                    </p>
                  </div>
                </div>
              </Surface>
            </div>
          </div>
        </section>

        <section>
          <SectionIntro
            eyebrow="06 Migration map"
            title="Refine everything from one command center"
            description="This gives us a shared place to tune the aesthetic before replacing route-specific styles across the product."
          />
          <Surface variant="raised" radius="xl" padding="lg">
            <div className="grid divide-y divide-glass-border border-y border-glass-border md:grid-cols-6 md:divide-x md:divide-y-0">
              {migrationSteps.map((step, index) => (
                <div
                  key={step}
                  className="py-3 md:px-3 md:first:pl-0 md:last:pr-0"
                >
                  <p className="text-xs font-medium text-foreground-secondary">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <p className="mt-2 text-sm font-medium text-foreground">
                    {step}
                  </p>
                  <div className="mt-4 border-t border-glass-border pt-4">
                    <Skeleton className="h-2 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        </section>
      </div>
    </div>
  );
}
