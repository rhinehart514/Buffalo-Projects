"use client";

/**
 * /design — the authenticated app-shell navigation contract, rendered live.
 *
 * This is the screenshot proof for the private-shell rework
 * (PRIVATE-SHELL-REWORK-SPEC.md §1): the nav model is the global persistent
 * left `SidebarDock` (workspace/console feel), NOT a framed-page/top-bar
 * model. The two stories below prove the shared decisions:
 *
 *   Desktop rail — a FLAT `Surface`-family panel (hairline `border-border`,
 *     content background, elevation by border step, NO glass). Items are real
 *     links sitting on the control-height line; active state is neutral-ink +
 *     rationed blue (the `success` token, #2F73F0 → blue[400]) as a STATE
 *     signal, never success-green and never a filled tab. Focus is the one
 *     blue ring. Motion is calm — 150ms color/border/background only.
 *
 *   Mobile dock — the live `MobileActionDock`, the ONLY glass here: floating
 *     chrome (`MaterialLayer tone="strong"`), `md:hidden`, thumb-zone, ≥44px
 *     targets, stacked at `bottom-20` so it floats 12px ABOVE the `z-50`
 *     command bar instead of colliding behind it.
 *
 * The desktop `SidebarDock` and `MobileCommandBar` are live shell components
 * bound to auth/route state, so the rail here renders their cell vocabulary
 * statically (every nav state visible at once) rather than mounting the
 * route-driven shell. The mobile dock is the real primitive.
 */

import { FolderOpen, Home, Send, Settings, Terminal } from "lucide-react";
import type { ReactNode } from "react";

import { MaterialLayer, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

// The rail nav-cell vocabulary, one state per cell so the whole rubric is
// visible at once. This mirrors the `NavLink` treatment in sidebar-dock.tsx
// without mounting the route-driven shell.
function RailNavCell({
  icon,
  label,
  state,
}: {
  icon: ReactNode;
  label: string;
  state: "rest" | "hover" | "active" | "focus";
}) {
  return (
    <div
      aria-current={state === "active" ? "page" : undefined}
      className={cn(
        "flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors duration-150",
        state === "rest" && "text-foreground-secondary",
        state === "hover" && "bg-muted text-foreground",
        // Active = neutral-ink text with a rationed-blue state signal (the
        // success token), never success-green and never a filled tab.
        state === "active" && "bg-muted text-foreground",
        // The one blue ring, exactly as the focus-visible rule prescribes.
        state === "focus" &&
          "text-foreground ring-2 ring-success/35 ring-offset-2 ring-offset-background",
      )}
    >
      <span
        className={cn(
          "shrink-0",
          state === "active" ? "text-success" : undefined,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {state === "active" ? (
        <span
          aria-hidden
          className="h-4 w-0.5 shrink-0 rounded-full bg-success"
        />
      ) : null}
      <span className="text-[10px] uppercase tracking-[0.08em] text-foreground-secondary/70">
        {state}
      </span>
    </div>
  );
}

export function ShellNavDemos() {
  return (
    <div className="space-y-10">
      {/* ── Desktop rail — flat Surface, link items, the state rubric ──── */}
      <div className="space-y-3">
        <DemoLabel>
          Desktop rail · flat Surface, persistent, neutral-ink + rationed-blue
          active
        </DemoLabel>
        <Surface
          variant="panel"
          radius="lg"
          padding="md"
          className="max-w-[272px]"
        >
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            Workspace
          </p>
          <div className="flex flex-col gap-1">
            <RailNavCell
              icon={<Home size={16} strokeWidth={1.8} />}
              label="Home"
              state="active"
            />
            <RailNavCell
              icon={<FolderOpen size={16} strokeWidth={1.8} />}
              label="Buffalo Projects MCP"
              state="rest"
            />
            <RailNavCell
              icon={<FolderOpen size={16} strokeWidth={1.8} />}
              label="The self-filling record"
              state="hover"
            />
            <RailNavCell
              icon={<Settings size={16} strokeWidth={1.8} />}
              label="Settings"
              state="focus"
            />
          </div>
        </Surface>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The persistent left rail is a flat <code>Surface</code> — a hairline{" "}
          <code>border-border</code> on the content background, never glass and
          never a shadow. Each item is a real <code>Link</code> with{" "}
          <code>aria-current=&quot;page&quot;</code> on the active route. Active
          reads as neutral ink plus a single blue mark (the <code>success</code>{" "}
          token), not a green readiness ring and not a filled tab. Focus is the
          one blue ring; motion is a 150ms color settle, no hover scale or
          pulse.
        </p>
      </div>

      {/* ── Mobile dock — the live floating glass, stacked above the bar ── */}
      <div className="space-y-3">
        <DemoLabel>
          Mobile dock · floating glass Material, md:hidden, thumb zone,
          bottom-20
        </DemoLabel>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The per-screen action dock is the only glass in the shell:{" "}
          <code>MaterialLayer tone=&quot;strong&quot;</code>, floating chrome,{" "}
          <code>md:hidden</code>, ≥44px targets in the thumb zone. The real dock
          is <code>fixed</code> at <code>bottom-20</code> (5rem) so it floats
          12px ABOVE the <code>z-50</code> command bar instead of colliding
          behind it; the command bar below owns the home-indicator safe-area
          inset. Here the composition renders inline so it is visible on
          desktop.
        </p>
        <div className="max-w-sm">
          <MaterialLayer tone="strong" className="flex gap-2 rounded-shell p-2">
            <button
              type="button"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button bg-foreground px-3 py-2.5 text-[12px] font-medium text-background"
            >
              <Send size={14} />
              <span className="truncate">Send record</span>
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button bg-background/50 px-3 py-2.5 text-[12px] font-medium text-foreground-secondary"
            >
              <Terminal size={14} />
              <span className="truncate">Log work</span>
            </button>
          </MaterialLayer>
        </div>
        {/* The single live fixed MobileActionDock for /design is mounted once
            by ShellDemos.tsx (the surfaces-shell section). A second fixed dock
            here would stack at identical coordinates (z-40, bottom-20,
            inset-x-3) and collide on mobile, so this section proves the dock
            vocabulary via the inline MaterialLayer composition above only. */}
      </div>
    </div>
  );
}
