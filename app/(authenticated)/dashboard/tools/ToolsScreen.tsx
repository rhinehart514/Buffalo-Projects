"use client";

import {
  IconWand,
  IconCode,
  IconCurrencyDollar,
  IconBrain,
  IconSparkles,
  IconApi,
  IconLayoutBoard,
  IconFileText,
  IconTarget,
  IconUsers,
  IconBolt,
  IconCopy,
  IconTerminal2,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, type ComponentType } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";

/* ── Tool definitions ── */

type ToolStatus = "live" | "building" | "next" | "planned";

interface Tool {
  id: string;
  title: string;
  tagline: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  color: string;
  bgColor: string;
  borderGlow: string;
  status: ToolStatus;
}

const statusConfig: Record<ToolStatus, { label: string; dot: string }> = {
  live: { label: "Live", dot: "bg-emerald-400" },
  building: { label: "Building now", dot: "bg-emerald-400 animate-pulse" },
  next: { label: "Up next", dot: "bg-amber-400" },
  planned: { label: "Planned", dot: "bg-muted-foreground/40" },
};

const MCP_INSTALL_CMD =
  "claude mcp add --env BUFFALO_PROJECTS_API_KEY=YOUR_KEY buffalo-projects -- npx -y @buffalo-projects/mcp-server";

const tools: Tool[] = [
  {
    id: "mcp-claude",
    title: "Claude Code MCP",
    tagline:
      "Connect Claude Code to your project page. Log work, check projects, and build in public — all from your terminal.",
    icon: IconTerminal2,
    color: "text-primary",
    bgColor: "bg-primary/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-primary/20",
    status: "live",
  },
  {
    id: "bmc",
    title: "Business Model Canvas",
    tagline:
      "Map your entire business on one page. Nine blocks — value prop, channels, revenue, costs — all connected.",
    icon: IconLayoutBoard,
    color: "text-primary",
    bgColor: "bg-primary/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-primary/20",
    status: "building",
  },
  {
    id: "stack-advisor",
    title: "AI Stack Advisor",
    tagline:
      "Tell us what you're building. Get the right AI stack — models, APIs, frameworks — matched to your use case and budget.",
    icon: IconBrain,
    color: "text-violet-400",
    bgColor: "bg-violet-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-violet-400/20",
    status: "building",
  },
  {
    id: "pitch-builder",
    title: "Pitch Builder",
    tagline:
      "Structure your story for investors, customers, or partners. Guided prompts that pull from your project data.",
    icon: IconTarget,
    color: "text-rose-400",
    bgColor: "bg-rose-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-rose-400/20",
    status: "building",
  },
  {
    id: "prompt-workshop",
    title: "Prompt Workshop",
    tagline:
      "Craft and refine prompts for your product. Test across models, save what works, iterate on what doesn't.",
    icon: IconWand,
    color: "text-amber-400",
    bgColor: "bg-amber-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-amber-400/20",
    status: "next",
  },
  {
    id: "customer-discovery",
    title: "Customer Discovery Kit",
    tagline:
      "Interview scripts, survey templates, and analysis frameworks. Know who you're building for before you build.",
    icon: IconUsers,
    color: "text-cyan-400",
    bgColor: "bg-cyan-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-cyan-400/20",
    status: "next",
  },
  {
    id: "doc-templates",
    title: "Document Templates",
    tagline:
      "One-pagers, project briefs, competitive analyses, grant applications — pre-structured and ready to fill.",
    icon: IconFileText,
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-blue-400/20",
    status: "next",
  },
  {
    id: "api-explorer",
    title: "API Explorer",
    tagline:
      "Compare AI APIs side-by-side — pricing, capabilities, rate limits. Make informed decisions before you commit.",
    icon: IconApi,
    color: "text-indigo-400",
    bgColor: "bg-indigo-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-indigo-400/20",
    status: "planned",
  },
  {
    id: "templates",
    title: "Integration Templates",
    tagline:
      "Production-ready code for common AI patterns — chatbots, RAG, image generation, document processing.",
    icon: IconCode,
    color: "text-emerald-400",
    bgColor: "bg-emerald-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-emerald-400/20",
    status: "planned",
  },
  {
    id: "cost-estimator",
    title: "Cost Estimator",
    tagline:
      "Estimate AI infrastructure costs before you scale. Token pricing, call volumes, monthly projections.",
    icon: IconCurrencyDollar,
    color: "text-orange-400",
    bgColor: "bg-orange-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-orange-400/20",
    status: "planned",
  },
];

/* ── Component ── */

export function ToolsScreen() {
  const [copied, setCopied] = useState(false);
  const live = tools.filter((t) => t.status === "live");
  const building = tools.filter((t) => t.status === "building");
  const next = tools.filter((t) => t.status === "next");
  const planned = tools.filter((t) => t.status === "planned");

  return (
    <PageShell
      title="Tools"
      subtitle="Everything you need to go from idea to product"
      maxWidth="6xl"
    >
      {/* ── Hero ── */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/8 via-card to-violet-500/3 p-8 md:p-10 mb-10">
        {/* Glow orbs */}
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/8 blur-3xl" />
        <div className="absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-violet-500/5 blur-3xl" />
        <div className="absolute right-1/3 top-1/2 h-32 w-32 rounded-full bg-amber-400/5 blur-2xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-[11px] font-semibold text-primary">
              <IconBolt size={12} stroke={2} />
              Launching with Cohort
            </div>
            <h2 className="text-xl md:text-2xl font-bold text-foreground tracking-tight">
              Builder toolkit — powered by AI
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Business model canvases, pitch builders, AI stack advisors, and
              more. Tools that help you think clearly about what you&apos;re
              building and ship it faster.
            </p>
          </div>

          {/* Status counters */}
          <div className="flex gap-4 md:gap-6 shrink-0">
            {(
              [
                {
                  count: live.length,
                  label: "Live",
                  status: "live" as ToolStatus,
                },
                {
                  count: building.length,
                  label: "Building",
                  status: "building" as ToolStatus,
                },
                {
                  count: next.length,
                  label: "Up next",
                  status: "next" as ToolStatus,
                },
                {
                  count: planned.length,
                  label: "Planned",
                  status: "planned" as ToolStatus,
                },
              ] as const
            ).map((s) => (
              <div key={s.label} className="text-center">
                <div className="text-2xl font-bold text-foreground">
                  {s.count}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5">
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${statusConfig[s.status].dot}`}
                  />
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Live ── */}
      {live.length > 0 && (
        <Section title="Live" status="live" tools={live} featured />
      )}

      {/* ── MCP Install Instructions ── */}
      <div className="mb-10 rounded-xl border border-primary/15 bg-gradient-to-br from-primary/[0.03] to-transparent p-6 md:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <IconTerminal2 size={18} className="text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Set up in 3 steps
            </h3>
            <p className="text-xs text-muted-foreground">
              Connect Claude Code to your project page
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {/* Step 1 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                1
              </span>
              <p className="text-xs font-semibold text-foreground">
                Get your API key
              </p>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              Go to{" "}
              <Link
                href="/dashboard/settings"
                className="text-primary hover:text-primary/80 transition-colors"
              >
                Settings
              </Link>{" "}
              and generate an API key.
            </p>
          </div>

          {/* Step 2 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                2
              </span>
              <p className="text-xs font-semibold text-foreground">Install</p>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              Run the command below in your terminal.
            </p>
          </div>

          {/* Step 3 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                3
              </span>
              <p className="text-xs font-semibold text-foreground">Verify</p>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              Ask Claude:{" "}
              <span className="text-foreground font-medium">
                &ldquo;get my Buffalo Projects profile&rdquo;
              </span>
            </p>
          </div>
        </div>

        {/* Install command */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <code className="flex-1 font-mono text-xs text-foreground/70 break-all select-all leading-relaxed">
              {MCP_INSTALL_CMD}
            </code>
            <button
              onClick={() => {
                void navigator.clipboard.writeText(MCP_INSTALL_CMD);
                setCopied(true);
                toast.success("Command copied");
                setTimeout(() => setCopied(false), 2000);
              }}
              className="shrink-0 rounded-lg bg-primary/10 border border-primary/20 p-2 text-primary hover:bg-primary/20 transition-colors"
              title="Copy command"
            >
              <IconCopy
                size={14}
                className={copied ? "text-emerald-400" : ""}
              />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            Replace <code className="text-foreground/50">YOUR_KEY</code> with
            the API key from your{" "}
            <Link
              href="/dashboard/settings"
              className="text-primary hover:text-primary/80 transition-colors"
            >
              settings
            </Link>
            .
          </p>
        </div>
      </div>

      {/* ── Building Now ── */}
      <Section
        title="Building now"
        status="building"
        tools={building}
        featured
      />

      {/* ── Up Next ── */}
      <Section title="Up next" status="next" tools={next} />

      {/* ── Planned ── */}
      <Section title="On the roadmap" status="planned" tools={planned} />

      {/* ── Bottom CTA ── */}
      <div className="mt-12 rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
        <div className="flex justify-center mb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <IconSparkles size={18} stroke={1.5} className="text-primary" />
          </div>
        </div>
        <p className="text-sm font-medium text-foreground">
          What tool would actually help you build?
        </p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          We&apos;re building these for the cohort. If there&apos;s something
          missing that would save you time, we want to know.
        </p>
        <a
          href="mailto:laney@buffaloprojects.com?subject=Tool idea"
          className="inline-block mt-2 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
        >
          Share an idea &rarr;
        </a>
      </div>
    </PageShell>
  );
}

/* ── Section component ── */

function Section({
  title,
  status,
  tools: sectionTools,
  featured = false,
}: {
  title: string;
  status: ToolStatus;
  tools: Tool[];
  featured?: boolean;
}) {
  const { dot } = statusConfig[status];

  return (
    <div className="mb-10">
      <div className="flex items-center gap-2.5 mb-5">
        <span className={`inline-block h-2 w-2 rounded-full ${dot}`} />
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          {title}
        </h3>
        <div className="flex-1 h-px bg-border" />
      </div>

      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className={`grid gap-4 ${featured ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-3"}`}
      >
        {sectionTools.map((tool) => (
          <m.div
            key={tool.id}
            variants={staggerItem}
            className={`group relative rounded-xl border bg-card p-6 transition-all duration-300 ${tool.borderGlow} ${
              featured
                ? "border-primary/15 hover:border-primary/30"
                : "border-border hover:border-border/80"
            }`}
          >
            {/* Icon + status */}
            <div className="flex items-start justify-between mb-4">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${tool.bgColor} transition-transform duration-300 group-hover:scale-110`}
              >
                <tool.icon size={22} stroke={1.5} className={tool.color} />
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-medium ${
                  status === "live"
                    ? "bg-emerald-400/10 text-emerald-400"
                    : status === "building"
                      ? "bg-emerald-400/10 text-emerald-400"
                      : status === "next"
                        ? "bg-amber-400/10 text-amber-400"
                        : "bg-muted text-muted-foreground"
                }`}
              >
                <span className={`inline-block h-1 w-1 rounded-full ${dot}`} />
                {statusConfig[status].label}
              </span>
            </div>

            {/* Content */}
            <h4 className="text-sm font-semibold text-foreground mb-1.5">
              {tool.title}
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {tool.tagline}
            </p>

            {/* Subtle hover glow line at bottom */}
            <div
              className={`absolute bottom-0 left-4 right-4 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r from-transparent ${
                featured ? "via-primary/30" : "via-border"
              } to-transparent`}
            />
          </m.div>
        ))}
      </m.div>
    </div>
  );
}
