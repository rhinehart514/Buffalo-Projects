"use client";

import {
  IconBolt,
  IconBrain,
  IconCopy,
  IconFlask,
  IconLayoutBoard,
  IconSparkles,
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
  features: string[];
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
    features: [
      "Log work entries from your terminal",
      "Check project status and activity",
      "View your builder profile in context",
      "Every action updates your project page",
    ],
    icon: IconTerminal2,
    color: "text-primary",
    bgColor: "bg-primary/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-primary/20",
    status: "live",
  },
  {
    id: "project-studio",
    title: "Project Studio",
    tagline:
      "Think clearly about what you're building and communicate it. Business model canvas, pitch builder, and document templates — all connected to your project data.",
    features: [
      "Business Model Canvas — nine blocks, one page",
      "Pitch Builder — guided prompts from your project data",
      "Document Templates — one-pagers, briefs, grant apps",
      "Everything auto-links to your project page",
    ],
    icon: IconLayoutBoard,
    color: "text-primary",
    bgColor: "bg-primary/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-primary/20",
    status: "building",
  },
  {
    id: "ai-builder-kit",
    title: "AI Builder Kit",
    tagline:
      "Pick the right AI stack, estimate costs, and start building. Stack advisor, API comparisons, cost projections, and production-ready templates.",
    features: [
      "AI Stack Advisor — matched to your use case and budget",
      "API Explorer — side-by-side pricing and capabilities",
      "Cost Estimator — token pricing and monthly projections",
      "Integration Templates — chatbots, RAG, image gen, docs",
    ],
    icon: IconBrain,
    color: "text-violet-400",
    bgColor: "bg-violet-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-violet-400/20",
    status: "next",
  },
  {
    id: "validation-lab",
    title: "Validation Lab",
    tagline:
      "Test whether your idea is worth building. Customer discovery frameworks, interview scripts, prompt testing, and survey tools — all designed to get you signal fast.",
    features: [
      "Customer Discovery Kit — scripts, surveys, analysis",
      "Prompt Workshop — test and refine across models",
      "Assumption Mapper — track what you know vs guess",
      "Signal Dashboard — evidence for go/kill decisions",
    ],
    icon: IconFlask,
    color: "text-cyan-400",
    bgColor: "bg-cyan-400/10",
    borderGlow: "hover:shadow-[0_0_30px_-8px] hover:shadow-cyan-400/20",
    status: "planned",
  },
];

/* ── Component ── */

export function ToolsScreen() {
  const [copied, setCopied] = useState(false);

  return (
    <PageShell
      title="Tools"
      subtitle="Everything you need to go from idea to product"
      maxWidth="5xl"
    >
      {/* ── Hero ── */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/8 via-card to-violet-500/3 p-8 md:p-10 mb-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/8 blur-3xl" />
        <div className="absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-violet-500/5 blur-3xl" />

        <div className="relative z-10 space-y-3 max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-[11px] font-semibold text-primary">
            <IconBolt size={12} stroke={2} />
            Builder Toolkit
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-foreground tracking-tight">
            Four tools. Idea to product.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Each kit is a complete workflow — not a feature. Think clearly,
            build with AI, validate fast, and ship from your terminal.
          </p>
        </div>
      </div>

      {/* ── Tool Cards ── */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-5 mb-10"
      >
        {tools.map((tool) => {
          const { dot } = statusConfig[tool.status];
          return (
            <m.div
              key={tool.id}
              variants={staggerItem}
              className={`group relative rounded-xl border bg-card p-6 md:p-8 transition-all duration-300 ${tool.borderGlow} ${
                tool.status === "live"
                  ? "border-primary/20 hover:border-primary/40"
                  : "border-border hover:border-foreground/10"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start gap-5">
                {/* Icon + meta */}
                <div className="flex items-start gap-4 md:w-[45%] shrink-0">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${tool.bgColor} transition-transform duration-300 group-hover:scale-110 shrink-0`}
                  >
                    <tool.icon
                      size={24}
                      stroke={1.5}
                      className={tool.color}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-semibold text-foreground">
                        {tool.title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-medium ${
                          tool.status === "live"
                            ? "bg-emerald-400/10 text-emerald-400"
                            : tool.status === "building"
                              ? "bg-emerald-400/10 text-emerald-400"
                              : tool.status === "next"
                                ? "bg-amber-400/10 text-amber-400"
                                : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <span
                          className={`inline-block h-1 w-1 rounded-full ${dot}`}
                        />
                        {statusConfig[tool.status].label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {tool.tagline}
                    </p>
                  </div>
                </div>

                {/* Feature list */}
                <div className="md:border-l md:border-border/50 md:pl-5 flex-1">
                  <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                    What&apos;s inside
                  </p>
                  <ul className="space-y-1.5">
                    {tool.features.map((f) => (
                      <li
                        key={f}
                        className="flex items-start gap-2 text-xs text-foreground/70"
                      >
                        <span
                          className={`mt-1.5 inline-block h-1 w-1 rounded-full shrink-0 ${
                            tool.status === "live"
                              ? "bg-emerald-400"
                              : "bg-muted-foreground/30"
                          }`}
                        />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Glow line */}
              <div
                className={`absolute bottom-0 left-6 right-6 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r from-transparent via-primary/20 to-transparent`}
              />
            </m.div>
          );
        })}
      </m.div>

      {/* ── MCP Install Instructions ── */}
      <div className="mb-10 rounded-xl border border-primary/15 bg-gradient-to-br from-primary/[0.03] to-transparent p-6 md:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <IconTerminal2 size={18} className="text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Set up Claude Code MCP in 3 steps
            </h3>
            <p className="text-xs text-muted-foreground">
              Connect Claude Code to your project page
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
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

      {/* ── Bottom CTA ── */}
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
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
