import {
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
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
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

import {
  ActionItemRow,
  ActivityRow,
  Badge,
  BadgeButton,
  BadgeDot,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  Dot,
  EmptyState,
  Filter,
  Input,
  MetricTile,
  Skeleton,
  StatusPill,
  Surface,
  Textarea,
  VoiceInput,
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
    student: "Maya Chen",
    project: "Civic signal map",
    status: "Ready",
    gap: "Outcome source",
    score: "84",
  },
  {
    student: "Jon Bell",
    project: "Campus pantry intake",
    status: "Needs review",
    gap: "Role clarity",
    score: "71",
  },
  {
    student: "Ari Patel",
    project: "Research poster archive",
    status: "Private",
    gap: "Publish approval",
    score: "68",
  },
];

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info" appearance="light">
              Public proof page
            </Badge>
            <Badge variant="success" appearance="light">
              3 verified sources
            </Badge>
            <Badge variant="warning" appearance="light">
              2 gaps
            </Badge>
          </div>
          <h3 className="mt-4 text-2xl font-semibold tracking-normal text-foreground">
            Civic signal map for neighborhood grants
          </h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
            A research and mapping project that helped local groups compare
            funding eligibility, documentation gaps, and reviewer-ready claims.
          </p>
        </div>
        <Button size="sm" rightIcon={<ExternalLink aria-hidden />}>
          Open page
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile value="84" label="density score" />
        <MetricTile value="7" label="evidence links" />
        <MetricTile value="2" label="reviewer questions" />
      </div>

      <div className="space-y-2">
        {proofItems.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-start gap-3 rounded-panel border border-glass-border bg-glass-fill-elevated p-3"
            >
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
  return (
    <Surface variant="solid" radius="xl" padding="lg" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">
            Project command surface
          </p>
          <p className="text-xs text-foreground-secondary">
            Capture, repair, publish, send.
          </p>
        </div>
        <Badge variant="info" appearance="light">
          <Sparkles aria-hidden className="mr-1 size-3" />
          Coach ready
        </Badge>
      </div>
      <div className="rounded-panel border border-glass-border bg-background p-3">
        <p className="text-sm leading-6 text-foreground-secondary">
          I built a tool that helps mutual aid groups track supply requests. I
          have a repo, screenshots, and notes from the organizer who tested it.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" leftIcon={<Plus aria-hidden />}>
          Add evidence
        </Button>
        <Button size="sm" variant="secondary" leftIcon={<Search aria-hidden />}>
          Find gaps
        </Button>
        <Button size="sm" variant="ghost" leftIcon={<Send aria-hidden />}>
          Prepare send
        </Button>
      </div>
    </Surface>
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
      <div className="grid gap-3 md:grid-cols-3">
        {[
          ["Work log", "What changed, what shipped, what blocked you."],
          ["Evidence note", "Why this source matters and who can verify it."],
          [
            "Feature idea",
            "New workflow capture without interrupting build mode.",
          ],
        ].map(([title, description]) => (
          <div
            key={title}
            className="rounded-panel border border-glass-border bg-glass-fill-elevated p-3"
          >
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
        <CardHeader>
          <div>
            <CardMeta>Evidence card</CardMeta>
            <CardTitle className="mt-2">
              Repository supports the build claim
            </CardTitle>
          </div>
          <Badge variant="success" appearance="light">
            Verified
          </Badge>
        </CardHeader>
        <CardContent>
          <CardDescription>
            Cards should make one bounded object easier to trust: source,
            provenance, confidence, gap, and next action.
          </CardDescription>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["26", "commits"],
              ["4", "contributors"],
              ["1", "open gap"],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-panel border border-glass-border bg-background p-3"
              >
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {value}
                </p>
                <p className="text-xs text-foreground-secondary">{label}</p>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <Button size="sm" rightIcon={<ExternalLink aria-hidden />}>
            Inspect source
          </Button>
          <Button size="sm" variant="secondary">
            Add note
          </Button>
        </CardFooter>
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

function PatternGallery() {
  return (
    <div className="grid gap-4 lg:grid-cols-[0.75fr_1.25fr]">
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
        <div className="rounded-panel border border-glass-border bg-background p-2">
          <ActivityRow
            animated={false}
            type="milestone"
            title="Grant packet used by neighborhood group"
            subtitle="Outcome claim added, source still missing"
            timestamp="2h"
            icon={<FileWarning aria-hidden className="size-4" />}
          />
          <ActivityRow
            animated={false}
            type="commit"
            title="Repository connected"
            subtitle="26 commits, README and live URL detected"
            timestamp="1d"
            icon={<GitBranch aria-hidden className="size-4" />}
          />
          <ActivityRow
            animated={false}
            type="vouch"
            title="Mentor vouch received"
            subtitle="Private until Maya approves visibility"
            timestamp="3d"
            icon={<UserCheck aria-hidden className="size-4" />}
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

function WorkspacePreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="grid min-h-[420px] lg:grid-cols-[220px_1fr]">
        <aside className="border-b border-glass-border bg-glass-fill-elevated p-4 lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-foreground text-background">
              <Command aria-hidden className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Buffalo</p>
              <p className="text-xs text-foreground-secondary">Workspace</p>
            </div>
          </div>
          <div className="mt-6 space-y-1">
            {navItems.slice(0, 4).map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2 rounded-control px-3 py-2 text-sm ${
                    item.active
                      ? "bg-foreground text-background"
                      : "text-foreground-secondary"
                  }`}
                >
                  <Icon aria-hidden className="size-4" />
                  {item.label}
                </div>
              );
            })}
          </div>
        </aside>
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Badge variant="info" appearance="light">
                Capture loop
              </Badge>
              <h3 className="mt-3 text-2xl font-semibold text-foreground">
                What should become sendable today?
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
                The authenticated first screen centers the composer, the current
                project object, and one trustworthy next action.
              </p>
            </div>
            <StatusPill status="building" label="Drafting" />
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_260px]">
            <ComposerPreview />
            <Surface variant="panel" radius="lg" padding="md">
              <p className="text-sm font-medium text-foreground">Next action</p>
              <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                Attach the organizer note before sending this proof page.
              </p>
              <Button className="mt-4" size="sm">
                Add source
              </Button>
            </Surface>
          </div>
        </div>
      </div>
    </div>
  );
}

function PublicProjectPreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="flex items-center justify-between border-b border-glass-border bg-glass-fill-elevated px-4 py-3">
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
      <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5 p-5 sm:p-7">
          <Badge variant="success" appearance="light">
            Reviewer ready
          </Badge>
          <div>
            <h3 className="text-3xl font-semibold leading-tight tracking-normal text-foreground">
              Civic signal map
            </h3>
            <p className="mt-3 max-w-xl text-sm leading-6 text-foreground-secondary">
              A concise proof page with role, artifacts, evidence, outcomes, and
              the remaining gaps a reviewer should know about.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricTile value="6" label="artifacts" />
            <MetricTile value="4" label="sources" />
            <MetricTile value="1" label="open gap" />
          </div>
        </div>
        <div className="border-t border-glass-border bg-glass-fill p-5 sm:p-7 lg:border-l lg:border-t-0">
          <p className="text-sm font-medium text-foreground">
            Evidence timeline
          </p>
          <div className="mt-4 space-y-4">
            {["Prototype shipped", "Organizer tested", "Grant packet used"].map(
              (item, index) => (
                <div key={item} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="flex size-7 items-center justify-center rounded-full border border-glass-border bg-background text-xs font-medium text-foreground">
                      {index + 1}
                    </span>
                    {index < 2 && <span className="h-8 w-px bg-glass-border" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {item}
                    </p>
                    <p className="text-xs text-foreground-secondary">
                      Source attached, provenance visible.
                    </p>
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PublicProfilePreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="grid gap-0 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="border-b border-glass-border bg-glass-fill-elevated p-5 sm:p-7 lg:border-b-0 lg:border-r">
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
          <div className="mt-4 rounded-panel border border-glass-border bg-glass-fill-elevated p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-lg font-semibold text-foreground">
                  Civic signal map
                </h4>
                <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                  Reviewer sees the strongest artifact, evidence density, and
                  trust gap before profile decoration.
                </p>
              </div>
              <ChevronRight
                aria-hidden
                className="mt-1 size-5 text-foreground-secondary"
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <MetricTile value="84" label="ready" />
              <MetricTile value="7" label="links" />
              <MetricTile value="2" label="gaps" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OperatorPreview() {
  return (
    <div className="overflow-hidden rounded-shell border border-glass-border bg-background shadow-2xl shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-border bg-glass-fill-elevated px-5 py-4">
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
      <div className="overflow-x-auto p-3">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-xs text-foreground-secondary">
              <th className="px-3 py-2 font-medium">Student</th>
              <th className="px-3 py-2 font-medium">Project</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Trust gap</th>
              <th className="px-3 py-2 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody>
            {reviewQueue.map((row) => (
              <tr key={row.project} className="text-sm">
                <td className="border-t border-glass-border px-3 py-3 text-foreground">
                  {row.student}
                </td>
                <td className="border-t border-glass-border px-3 py-3 text-foreground-secondary">
                  {row.project}
                </td>
                <td className="border-t border-glass-border px-3 py-3">
                  <Badge
                    variant={
                      row.status === "Ready"
                        ? "success"
                        : row.status === "Private"
                          ? "secondary"
                          : "warning"
                    }
                    appearance="light"
                  >
                    {row.status}
                  </Badge>
                </td>
                <td className="border-t border-glass-border px-3 py-3 text-foreground-secondary">
                  {row.gap}
                </td>
                <td className="border-t border-glass-border px-3 py-3 text-right font-medium tabular-nums text-foreground">
                  {row.score}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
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
                  <code className="rounded-md bg-glass-fill px-2 py-1 text-[11px] text-foreground-secondary">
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
            <PublicProfilePreview />
            <PublicProjectPreview />
            <OperatorPreview />
            <div className="grid gap-4 lg:grid-cols-3">
              <EmptyState
                title="No evidence attached yet"
                description="Add a repo, screenshot, source note, or reviewer vouch so the project can be inspected."
                icon={<CircleDot aria-hidden className="size-5" />}
                action={{ label: "Add first source", href: "/app/sources" }}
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
            <div className="grid gap-3 md:grid-cols-6">
              {migrationSteps.map((step, index) => (
                <div
                  key={step}
                  className="rounded-panel border border-glass-border bg-background p-3"
                >
                  <p className="text-xs font-medium text-foreground-secondary">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <p className="mt-2 text-sm font-medium text-foreground">
                    {step}
                  </p>
                  <div className="mt-4">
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
