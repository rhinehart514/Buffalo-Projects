"use client";

/**
 * /design — the surface + page-shell primitive cluster, rendered live.
 *
 * This is the screenshot proof for the flat-base / inspectable-object /
 * floating-chrome boundary (PRIMITIVES.md §2 "Surfaces" + "The app frame"):
 *
 *   Surface   — flat base panel; elevation is a hairline border, not a shadow.
 *   Card      — a Surface preset for one inspectable object, with its parts.
 *   StatCard / MetricTile / PageHeader / PageShell — composed on Surface.
 *   Material / MobileActionDock / SourceStatusDock — solid floating chrome.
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
  Row,
  SourceStatusDock,
  StatCard,
  Surface,
} from "@/components/ui";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

export function ShellDemos() {
  return (
    <div className="space-y-10">
      {/* ── Surface — an earned structural boundary ──────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Surface · only when the region has a boundary</DemoLabel>
        <div className="grid gap-6 sm:grid-cols-2">
          <Surface as="aside" variant="panel" radius="sm" padding="md">
            <p className="eyebrow-strong">Bounded context</p>
            <p className="mt-2 text-sm font-medium text-foreground">
              Source permissions
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground-secondary">
              This aside owns a separate decision, so its hairline boundary is
              useful.
            </p>
          </Surface>
          <div>
            <p className="eyebrow-strong px-3 pb-2">Repeated work</p>
            <div className="border-y border-border">
              <Row
                title="Published the project record"
                description="A comparable activity item stays in the register."
                meta="Today"
              />
              <Row
                title="Connected the source"
                description="No wrapper is needed around each row."
                meta="Yesterday"
              />
            </div>
          </div>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Surface is structural, not a default wrapper. Repeated comparable work
          remains a register of rows; a bounded aside earns one opaque panel and
          no decorative elevation.
        </p>
      </div>

      {/* ── Card — a Surface preset for one inspectable object ─────────── */}
      <div className="space-y-3">
        <DemoLabel>Card · the inspectable object + its parts</DemoLabel>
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
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Card is reserved for one object that must travel or be inspected as a
          whole. It is not the default treatment for activity, settings,
          statistics, or page sections.
        </p>
      </div>

      {/* ── Statistics — values in the reading flow ────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>
          StatCard · numbers do not automatically become cards
        </DemoLabel>
        <div className="grid max-w-2xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
          <StatCard value={12} label="Projects" />
          <StatCard value={184} label="Work entries" delta="+14 this month" />
          <StatCard
            value={9}
            suffix="/ 12"
            label="Active weeks"
            layout="meter"
            progress={0.75}
          />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Flat and typographic by default. A meter appears only when the ratio
          is meaningful; the old ornamental ring now resolves to this same
          quieter line for compatibility.
        </p>
        <div className="pt-2">
          <DemoLabel>
            MetricTile · bounded summary when the tile is the object
          </DemoLabel>
          <div className="mt-3 max-w-[12rem]">
            <MetricTile value="3" label="Vouches" />
          </div>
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
            <div className="border-y border-border">
              <Row
                title="A project arrives in the workspace"
                description="The shell provides orientation; the content keeps its own grammar."
                meta="Now"
              />
              <Row
                title="One source needs attention"
                description="Related work remains comparable instead of becoming nested cards."
                meta="Review"
              />
            </div>
          </PageShell>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          One canonical frame. Pass <code>nav</code> and the rail shows on{" "}
          <code>md+</code> with the content beside it; omit it and PageShell
          keeps its legacy centered gutter for a layout-owned sidebar.
        </p>
      </div>

      {/* ── Material — solid floating chrome ─────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Material · solid floating chrome</DemoLabel>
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
          Floating chrome uses an opaque surface step and stronger border so it
          stays legible over content without blur or decorative shadow.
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
          <MobileActionDock
            className="!static inset-auto bottom-auto flex md:flex"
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
    </div>
  );
}
