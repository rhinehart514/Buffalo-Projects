"use client";

/**
 * /design — the surface + page-shell primitive cluster, rendered live.
 *
 * This is the screenshot proof for the flat-base / inspectable-object /
 * floating-chrome boundary (PRIMITIVES.md §2 "Surfaces" + "The app frame"):
 *
 *   Surface   — flat base panel; elevation is a hairline border, not a shadow.
 *   Card      — a Surface preset for one inspectable object, with its parts.
 *   MetricTile / PageHeader / PageShell — composed on Surface.
 *   Material / MobileActionDock / SourceStatusDock — the ONLY glass, reserved
 *               for floating chrome, never on content.
 *
 * Each block renders its real component so what this section *does* is the
 * spec. No static swatches pretending to be surfaces.
 */

import { GitBranch, Plug, Send, Settings, Terminal } from "lucide-react";
import type { ReactNode } from "react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  MaterialLayer,
  MetricTile,
  MobileActionDock,
  PageHeader,
  PageShell,
  Rail,
  RailItem,
  SourceStatusDock,
  Surface,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

export function ShellDemos() {
  return (
    <div className="space-y-10">
      {/* ── Surface — the flat base panel, every variant ──────────────── */}
      <div className="space-y-3">
        <DemoLabel>Surface · flat base, border-stepped elevation</DemoLabel>
        <div className="grid gap-3 sm:grid-cols-3">
          <Surface variant="panel" radius="lg" padding="lg">
            <p className="text-sm font-medium text-foreground">panel</p>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              The default hairline panel.
            </p>
          </Surface>
          <Surface variant="raised" radius="lg" padding="lg">
            <p className="text-sm font-medium text-foreground">raised</p>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              One step up — a stronger border, no shadow.
            </p>
          </Surface>
          <Surface variant="accent" radius="lg" padding="lg">
            <p className="text-sm font-medium text-foreground">accent</p>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              A quiet fill tint for grouping.
            </p>
          </Surface>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Surfaces separate by hairline, never by box-shadow, and never by
          glass. Elevation is a border step. Glass is reserved for floating
          chrome (below).
        </p>
      </div>

      {/* ── Card — a Surface preset for one inspectable object ─────────── */}
      <div className="space-y-3">
        <DemoLabel>Card · the inspectable object + its parts</DemoLabel>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card variant="default" className="max-w-md">
            <CardHeader>
              <CardMeta>Project</CardMeta>
              <CardTitle>Buffalo Projects MCP</CardTitle>
              <CardDescription>
                The self-filling record — agents read and write a builder&apos;s
                shipped work over the Model Context Protocol.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Badge variant="success" appearance="light" size="sm">
                  live
                </Badge>
                <Badge variant="secondary" appearance="ghost" size="sm">
                  typescript
                </Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Button size="sm" variant="secondary">
                Open
              </Button>
              <Button size="sm" variant="ghost">
                Share
              </Button>
            </CardFooter>
          </Card>

          <div className="space-y-3">
            <Card variant="proof" padding="md">
              <CardMeta>Proof</CardMeta>
              <p className="mt-1 text-sm text-foreground">
                Strongest hairline — the verified, vouched-for object reads as
                the most authoritative in a list by border weight, not shadow.
              </p>
            </Card>
            <Card variant="interactive" padding="md" tabIndex={0}>
              <p className="text-sm text-foreground">
                interactive — hover/focus darkens the background, no lift, no
                press-scale.
              </p>
            </Card>
            <Card variant="note" padding="md">
              <p className="text-sm">note — borderless, muted, an aside.</p>
            </Card>
          </div>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Card is a Surface preset for a single object (project, work entry,
          vouch). No glass, no card-in-card. Motion stays calm — color, border,
          opacity only.
        </p>
      </div>

      {/* ── MetricTile — a value that lands ────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>MetricTile · true-value stat, tabular</DemoLabel>
        <div className="grid max-w-xl grid-cols-3 gap-3">
          <MetricTile value={12} label="Projects" />
          <MetricTile value={184} label="Work entries" />
          <MetricTile value="3" label="Vouches" />
        </div>
      </div>

      {/* ── PageHeader — title + actions ──────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>PageHeader · eyebrow + title + actions</DemoLabel>
        <Surface variant="panel" radius="xl" padding="lg">
          <PageHeader
            eyebrow="Buffalo Projects"
            title="Your record"
            description="The page you send — it fills itself as you ship."
            className="mb-0"
            actions={
              <>
                <Button variant="ghost" leftIcon={<Settings size={16} />}>
                  Settings
                </Button>
                <Button leftIcon={<Send size={16} />}>Send record</Button>
              </>
            }
          />
        </Surface>
      </div>

      {/* ── PageShell — the canonical composing frame ─────────────────── */}
      <div className="space-y-3">
        <DemoLabel>
          PageShell · Rail + PageHeader + content, responsive switch built in
        </DemoLabel>
        <div className="overflow-hidden rounded-card border border-border">
          <PageShell
            ambient="none"
            className="min-h-0"
            contentClassName="py-6 sm:py-6"
            nav={
              <Rail variant="solid" radius="lg" padding="md" className="w-52">
                <RailItem label="Record" active />
                <RailItem label="Opportunities" value="4" />
                <RailItem label="Sources" />
                <RailItem label="Settings" />
              </Rail>
            }
            header={
              <PageHeader
                eyebrow="Workspace"
                title="Composed in PageShell"
                description="Rail on md+, header above content, mobile dock below."
                className="mb-5"
              />
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Card variant="default" padding="md">
                <CardTitle as="h4">A project card in the slot</CardTitle>
                <CardDescription>
                  Routes drop content here; the shell owns the frame.
                </CardDescription>
              </Card>
              <Surface variant="raised" radius="lg" padding="md">
                <p className="text-sm text-foreground">A raised Surface.</p>
              </Surface>
            </div>
          </PageShell>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          One canonical frame. Pass <code>nav</code> and the rail shows on{" "}
          <code>md+</code> with the content beside it; omit it and PageShell
          keeps its legacy centered gutter for a layout-owned sidebar.
        </p>
      </div>

      {/* ── Material — the ONE place glass is allowed ─────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Material · floating chrome (the only glass)</DemoLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          <MaterialLayer
            tone="quiet"
            className="flex items-center gap-3 rounded-shell p-3"
          >
            <span className="text-sm text-foreground-secondary">
              quiet — borderline-flat chrome
            </span>
          </MaterialLayer>
          <MaterialLayer
            tone="strong"
            className="flex items-center gap-3 rounded-shell p-3"
          >
            <span className="text-sm text-foreground">
              strong — a floating/docked pill
            </span>
          </MaterialLayer>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Glass — backdrop-blur on a translucent fill — lives only here, on
          chrome that floats over content (the owner toolbar, the auth nav pill,
          the docks below). Never on a Card or a record surface.
        </p>
      </div>

      {/* ── SourceStatusDock — connected source chrome ────────────────── */}
      <div className="space-y-3">
        <DemoLabel>SourceStatusDock · honest source state</DemoLabel>
        <SourceStatusDock
          title="Sources"
          caption="Real inputs only — an unconnected source never reads as live."
          className="max-w-2xl"
          items={[
            {
              id: "mcp",
              label: "MCP",
              detail: "Your agent can read and write work.",
              state: "connected",
              icon: <Plug aria-hidden size={15} />,
              href: "/app/settings#sources",
            },
            {
              id: "github",
              label: "GitHub",
              detail: "Connect to feed commits as work.",
              state: "idle",
              icon: <GitBranch aria-hidden size={15} />,
            },
            {
              id: "cli",
              label: "CLI",
              detail: "Local pushes queue from the terminal.",
              state: "soon",
              icon: <Terminal aria-hidden size={15} />,
            },
          ]}
        />
      </div>

      {/* ── MobileActionDock — thumb-zone primary actions ─────────────── */}
      <div className="space-y-3">
        <DemoLabel>
          MobileActionDock · thumb zone, ≥44px, safe-area inset (mobile only)
        </DemoLabel>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The real dock is <code>fixed</code> + <code>md:hidden</code>; here it
          renders inline (non-fixed) at full width so its composition is visible
          on desktop. On a phone it sits in the thumb zone, lifted clear of the
          home indicator.
        </p>
        <div className="max-w-sm">
          <MaterialLayer tone="strong" className="flex gap-2 rounded-shell p-2">
            <button
              type="button"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button bg-foreground px-3 py-2.5 text-[12px] font-medium text-background"
            >
              <Send size={14} />
              <span className="truncate">Send</span>
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button bg-background/50 px-3 py-2.5 text-[12px] font-medium text-foreground-secondary"
            >
              <Settings size={14} />
              <span className="truncate">Settings</span>
            </button>
          </MaterialLayer>
        </div>
        {/* The real fixed dock — visible only at mobile width. */}
        <MobileActionDock
          actions={[
            {
              id: "send",
              label: "Send",
              icon: <Send size={14} />,
              primary: true,
            },
            {
              id: "log",
              label: "Log work",
              icon: <Terminal size={14} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
