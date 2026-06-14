"use client";

/**
 * /design — Kbd + CommandMenu demos.
 *
 * The Kbd chip is rendered in every shape it ships (single combo, sequence,
 * inside a button). The CommandMenu is a *working* example: a preset of
 * jump/act rows wired to a navigator that just reports where it would have
 * gone — no app routes are hardcoded in the primitive. Open it with the
 * button, or press ⌘K / Ctrl+K anywhere on this page.
 */

import {
  ArrowRight,
  FolderGit2,
  Plug,
  Send,
  Settings,
  SquarePen,
  User,
} from "lucide-react";
import { useState } from "react";

import {
  Button,
  CommandMenu,
  Kbd,
  type CommandMenuGroup,
} from "@/components/ui-next";

// A small preset — illustrative jump/act rows, NOT real product routes.
// A host would pass its own groups and an onJump that calls the router.
function demoGroups(report: (msg: string) => void): CommandMenuGroup[] {
  return [
    {
      id: "jump",
      heading: "Jump to",
      items: [
        {
          id: "jump-record",
          kind: "jump",
          label: "Your record",
          icon: <User />,
          href: "/b/you",
          kbd: ["G", "R"],
        },
        {
          id: "jump-projects",
          kind: "jump",
          label: "Projects",
          icon: <FolderGit2 />,
          href: "/app/projects",
          kbd: ["G", "P"],
        },
        {
          id: "jump-settings",
          kind: "jump",
          label: "Settings",
          icon: <Settings />,
          href: "/app/settings",
        },
      ],
    },
    {
      id: "act",
      heading: "Actions",
      items: [
        {
          id: "act-log",
          kind: "act",
          label: "Log work",
          icon: <SquarePen />,
          kbd: ["N", "W"],
          onSelect: () => report("Action: log work"),
        },
        {
          id: "act-send",
          kind: "act",
          label: "Send the record",
          icon: <Send />,
          kbd: "⌘↵",
          onSelect: () => report("Action: send the record"),
        },
        {
          id: "act-connect",
          kind: "act",
          label: "Connect a source",
          icon: <Plug />,
          onSelect: () => report("Action: connect a source"),
        },
      ],
    },
  ];
}

export function CommandDemos() {
  const [open, setOpen] = useState(false);
  const [lastFired, setLastFired] = useState<string | null>(null);

  const report = (msg: string) => setLastFired(msg);
  const onJump = (href: string) => setLastFired(`Jump → ${href}`);

  return (
    <div className="space-y-8">
      {/* Kbd primitive */}
      <div className="space-y-3">
        <p className="eyebrow-strong">Kbd</p>
        <div className="flex flex-wrap items-center gap-4">
          <Kbd keys="⌘K" />
          <Kbd keys="Esc" />
          <Kbd keys={["N", "W"]} />
          <Kbd keys={["G", "R"]} />
          <Button size="sm" variant="secondary">
            Search
            <Kbd keys="⌘K" className="ml-1.5" />
          </Button>
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          A static mono micro-chip for keyboard hints — hairline, 11px,
          tabular-nums, tertiary ink. A single string is one chip (a combo like
          ⌘K); an array becomes a sequence joined by a quiet connector (&ldquo;N
          then W&rdquo;). It never receives focus and never animates; it only
          labels the shortcut that fires the same action elsewhere.
        </p>
      </div>

      {/* CommandMenu primitive */}
      <div className="space-y-3">
        <p className="eyebrow-strong">Command menu</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Open command menu
            <Kbd keys="⌘K" className="ml-1.5" />
          </Button>
          {lastFired ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-foreground-secondary">
              <ArrowRight className="size-3.5 text-foreground-tertiary" />
              {lastFired}
            </span>
          ) : null}
        </div>

        <CommandMenu
          open={open}
          onOpenChange={setOpen}
          groups={demoGroups(report)}
          onJump={onJump}
          placeholder="Type a command or search…"
        />

        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          A ⌘K palette built on cmdk: dark, hairline, fully keyboard-navigable,
          calm fade-and-settle motion (no scale bounce). It carries two row
          kinds — <span className="text-foreground">jump</span> (go to X, via an{" "}
          <code className="font-mono text-[12px]">onJump</code> navigator the
          host supplies) and <span className="text-foreground">act</span> (run
          an action) — and renders a Kbd hint per row. The rows above are a
          preset for this page; the primitive hardcodes no routes. Press ⌘K /
          Ctrl+K to open it, type to filter (try &ldquo;send&rdquo; or a
          non-match to see the empty state), and ↑↓ + Enter to run a row.
        </p>
      </div>
    </div>
  );
}
