"use client";

import { Link } from "next-view-transitions";
import { type ReactNode, useEffect, useState } from "react";

import { Button, Surface } from "@/components/ui-next";

const CLI_INSTALL = `# Install the CLI
npm i -g buffalo-projects

# Connect your account (or set BUFFALO_TOKEN for CI/MCP)
buffalo login

# Log one private work-record update from the current repo
buffalo init
buffalo log "Shipped the first private work-record update"`;

const MCP_CONFIG = `// ~/.claude/mcp.json
{
  "mcpServers": {
    "buffalo": {
      "command": "npx",
      "args": ["-y", "buffalo-projects-mcp@latest"],
      "env": {
        "BUFFALO_TOKEN": "bp_your_api_key",
        "BUFFALO_BASE_URL": "https://buffaloprojects.com"
      }
    }
  }
}`;

const JSON_TWIN = `GET /b/{handle}
<link rel="alternate" type="application/json"
      href="/b/{handle}/json" />`;

type Ref = { name: string; desc: string };
type Group = { group: string; items: Ref[] };

// Mirrors apps/cli usage(). Keep in sync when commands change.
const CLI_COMMANDS: Group[] = [
  {
    group: "Setup",
    items: [
      {
        name: "buffalo init [--template <type>]",
        desc: "Create a project.md in the current repo from a track template.",
      },
      {
        name: "buffalo new --from <example-id>",
        desc: "Start a new project.md from a worked example.",
      },
      {
        name: "buffalo login",
        desc: "Connect your Buffalo Projects account and store a token locally.",
      },
      {
        name: "buffalo auth",
        desc: "Show the connected account, or whether BUFFALO_TOKEN is set.",
      },
      {
        name: "buffalo config [get | set <key> <value>]",
        desc: "Read or write local CLI configuration.",
      },
    ],
  },
  {
    group: "Author work",
    items: [
      {
        name: "buffalo log <what you shipped> [--note] [--project]",
        desc: "Append a work entry to your log straight from the terminal.",
      },
      {
        name: "buffalo add milestone <title> [--note]",
        desc: "Record a dated milestone on the current project.",
      },
      {
        name: "buffalo add evidence <file-or-url> [--caption] [--milestone]",
        desc: "Attach an inspectable source — repo, link, doc, or screenshot.",
      },
      {
        name: "buffalo capture [--days <n>] [--accept <id,id|all>]",
        desc: "Turn recent local activity into proposed work entries.",
      },
    ],
  },
  {
    group: "Discover & lint",
    items: [
      {
        name: "buffalo scan [--days <n>] [--dry-run] [--yes]",
        desc: "Detect distinct projects in the codebase worth adding.",
      },
      {
        name: "buffalo examples <type>",
        desc: "Print high-density worked examples for a track.",
      },
      {
        name: "buffalo lint [project.md]",
        desc: "Run the density rubric and list addressable gaps.",
      },
    ],
  },
  {
    group: "Sync",
    items: [
      {
        name: "buffalo status",
        desc: "Show local vs. hosted state for the current project.",
      },
      {
        name: "buffalo diff [--remote <path>]",
        desc: "Show what a push would change on the hosted record.",
      },
      {
        name: "buffalo preview",
        desc: "Render the project.md as it will appear once pushed.",
      },
      {
        name: "buffalo push [--remote <path>] [--force]",
        desc: "Write the local project.md to your hosted record.",
      },
      {
        name: "buffalo pull [--remote <path>] [--force]",
        desc: "Pull the hosted record back into local project.md.",
      },
      {
        name: "buffalo ci [--push]",
        desc: "Lint, then optionally push — built for CI pipelines.",
      },
    ],
  },
];

// Mirrors buffaloTools in apps/mcp. Keep in sync when tools change.
const MCP_TOOLS: Group[] = [
  {
    group: "Account",
    items: [
      {
        name: "buffalo.auth_status",
        desc: "Check whether the server has a connected builder account and return setup instructions.",
      },
    ],
  },
  {
    group: "Draft & density",
    items: [
      {
        name: "buffalo.draft_project",
        desc: "Create a structured project draft from a conversational description.",
      },
      {
        name: "buffalo.check_density",
        desc: "Return density dimensions and addressable gaps for a project or project.md body.",
      },
      {
        name: "buffalo.lint_section",
        desc: "Run density feedback against one project.md section.",
      },
      {
        name: "buffalo.suggest_evidence",
        desc: "Suggest inspectable evidence from context without attaching anything.",
      },
      {
        name: "buffalo.compare_to_examples",
        desc: "Compare a draft to high-density examples for its track.",
      },
    ],
  },
  {
    group: "Work log",
    items: [
      {
        name: "buffalo.log_work",
        desc: "Persist a work entry to the authenticated log. Retry-safe, with optional source URL. (buffalo.save_work is a deprecated alias.)",
      },
      {
        name: "buffalo.list_work",
        desc: "Read recent work entries before summarizing or updating.",
      },
      {
        name: "buffalo.get_work_summary",
        desc: "Summarize recent work by source, active day, and latest entries.",
      },
      {
        name: "buffalo.preview_work_entry",
        desc: "Preview project.md with a dated work entry appended. Nothing is saved.",
      },
    ],
  },
  {
    group: "Projects",
    items: [
      {
        name: "buffalo.list_projects",
        desc: "Read the authenticated builder's projects from the hosted API.",
      },
      {
        name: "buffalo.get_project",
        desc: "Read one project by ID.",
      },
      {
        name: "buffalo.add_projects",
        desc: "Persist chosen scan candidates as link-only projects (publishing stays explicit).",
      },
      {
        name: "buffalo.update_project",
        desc: "Add detail to a project — description, skills, current ask, proof, evidence, repo.",
      },
    ],
  },
  {
    group: "Scan & discovery",
    items: [
      {
        name: "buffalo.scan_repo",
        desc: "Scan one local codebase and propose distinct projects. Read-only.",
      },
      {
        name: "buffalo.find_projects",
        desc: "Scan approved roots, dedupe against the account, and return a redacted preview.",
      },
      {
        name: "buffalo.preview_project_writes",
        desc: "Show exactly what fields would be sent before add_projects. Redacts local paths.",
      },
      {
        name: "buffalo.refresh_projects",
        desc: "Rescan approved roots and propose project updates or private work entries.",
      },
      {
        name: "buffalo.ignore_projects",
        desc: "Add candidates to the remote never-list so they stop reappearing in scans.",
      },
    ],
  },
  {
    group: "Briefs, graph & validation",
    items: [
      {
        name: "buffalo.build_resume_brief",
        desc: "Build a resume-quality builder brief from approved local metadata.",
      },
      {
        name: "buffalo.build_evidence_graph",
        desc: "Build the evidence graph: projects, skills, claims, evidence, confidence, proof gaps.",
      },
      {
        name: "buffalo.suggest_next_proof",
        desc: "Suggest the next proof moves that make a builder profile more credible.",
      },
      {
        name: "buffalo.request_vouch",
        desc: "Create a vouch request link after meaningful work is logged.",
      },
    ],
  },
  {
    group: "Routing",
    items: [
      {
        name: "buffalo.match_opportunities",
        desc: "Match a builder's record against the aggregated public Buffalo opportunity corpus (events, grants, programs) — the one opportunity-listing verb. Public supply only — no seeded marketplace or placement guarantees. (buffalo.match_targets is a deprecated alias.)",
      },
    ],
  },
];

// Mirrors buffaloPrompts in apps/mcp.
const MCP_PROMPTS: Ref[] = [
  {
    name: "buffalo:onboarding",
    desc: "Check auth, explain local-first discovery, and guide token setup.",
  },
  {
    name: "buffalo:first-run-inventory",
    desc: "Ask which local roots are approved, scan them, and create only approved projects.",
  },
  {
    name: "buffalo:intake",
    desc: "Guide a builder from rough notes to a project draft. Ask for evidence first.",
  },
  {
    name: "buffalo:resume-brief",
    desc: "Build a resume-quality brief from approved local project metadata.",
  },
  {
    name: "buffalo:evidence-graph",
    desc: "Connect projects, skills, claims, evidence, and proof gaps.",
  },
  {
    name: "buffalo:proof-gaps",
    desc: "Find the next proof moves: missing evidence, unclear outcomes, stale activity.",
  },
  {
    name: "buffalo:post-hackathon",
    desc: "Capture the minimum durable record after an event: what shipped, who, what proof.",
  },
  {
    name: "buffalo:prep-for-recruiter",
    desc: "Strengthen a project for external review: clarity, evidence, outcomes, current ask.",
  },
  {
    name: "buffalo:weekly-update",
    desc: "Ask what shipped, what changed, what evidence appeared, what milestone to log.",
  },
];

const RESOURCES: Ref[] = [
  {
    name: "buffalo://schema/project",
    desc: "Zod-derived JSON schema for a project record.",
  },
  {
    name: "buffalo://templates/{type}",
    desc: "Starter project.md templates by track.",
  },
  {
    name: "buffalo://examples/{type}",
    desc: "Worked examples of shipped projects by track.",
  },
  {
    name: "buffalo://rubric",
    desc: "Density-scoring rubric used to grade builder pages.",
  },
];

const SECTIONS = [
  { id: "install", label: "Install" },
  { id: "auth", label: "Authentication" },
  { id: "boundary", label: "Read & write" },
  { id: "cli", label: "CLI reference" },
  { id: "mcp-tools", label: "MCP tools" },
  { id: "mcp-prompts", label: "MCP prompts" },
  { id: "resources", label: "MCP resources" },
  { id: "json", label: "JSON twin" },
];

function RailLink({
  href,
  active = false,
  children,
}: {
  href: string;
  active?: boolean;
  children: string;
}) {
  return (
    <a
      href={href}
      aria-current={active ? "location" : undefined}
      className={`block rounded-control px-2.5 py-1.5 text-[13px] transition-colors hover:bg-muted hover:text-foreground ${
        active
          ? "bg-muted font-medium text-foreground"
          : "text-foreground-secondary"
      }`}
    >
      {children}
    </a>
  );
}

/**
 * Scroll-spy: marks which reference section is currently in view so the rail
 * shows a real "where am I" state. Tracks each section's intersection ratio and
 * activates the one nearest the top of the viewport. Falls back to the first
 * section before any has scrolled into range.
 */
function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState(ids[0] ?? "");

  useEffect(() => {
    const ratios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(
            entry.target.id,
            entry.isIntersecting ? entry.intersectionRatio : 0,
          );
        }
        let best = "";
        let bestRatio = 0;
        for (const id of ids) {
          const r = ratios.get(id) ?? 0;
          if (r > bestRatio) {
            bestRatio = r;
            best = id;
          }
        }
        if (best) {
          setActive(best);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.25, 0.5, 1] },
    );

    const nodes = ids
      .map((id) => document.getElementById(id))
      .filter((n): n is HTMLElement => n != null);
    nodes.forEach((n) => observer.observe(n));

    return () => observer.disconnect();
  }, [ids]);

  return active;
}

const SECTION_IDS = SECTIONS.map((s) => s.id);

function SectionHead({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-5 max-w-[28ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
        {title}
      </h2>
      {children ? (
        <p className="mt-5 max-w-[62ch] text-[15px] leading-[1.6] text-foreground-secondary">
          {children}
        </p>
      ) : null}
    </div>
  );
}

/** Grouped reference list — one mono signature per row, prose on the right. */
function RefTable({ groups }: { groups: Group[] }) {
  return (
    <div className="mt-8 flex flex-col gap-8">
      {groups.map((group) => (
        <div key={group.group}>
          <p className="eyebrow-mono mb-3">{group.group}</p>
          <Surface
            variant="panel"
            radius="lg"
            padding="md"
            className="divide-y divide-border"
          >
            {group.items.map((item) => (
              <div
                key={item.name}
                className="grid grid-cols-1 gap-1.5 py-3.5 first:pt-2 last:pb-2 md:grid-cols-[minmax(0,300px)_1fr] md:gap-8"
              >
                <code className="break-words font-mono text-[12.5px] leading-[1.5] text-foreground">
                  {item.name}
                </code>
                <p className="text-[13.5px] leading-[1.55] text-foreground-secondary">
                  {item.desc}
                </p>
              </div>
            ))}
          </Surface>
        </div>
      ))}
    </div>
  );
}

function FlatTable({ items }: { items: Ref[] }) {
  return (
    <Surface
      variant="panel"
      radius="lg"
      padding="md"
      className="mt-8 divide-y divide-border"
    >
      {items.map((item) => (
        <div
          key={item.name}
          className="grid grid-cols-1 gap-1.5 py-3.5 first:pt-2 last:pb-2 md:grid-cols-[minmax(0,300px)_1fr] md:gap-8"
        >
          <code className="break-words font-mono text-[12.5px] leading-[1.5] text-foreground">
            {item.name}
          </code>
          <p className="text-[13.5px] leading-[1.55] text-foreground-secondary">
            {item.desc}
          </p>
        </div>
      ))}
    </Surface>
  );
}

export function DevelopersScreen() {
  const active = useActiveSection(SECTION_IDS);
  return (
    <div className="bg-background text-foreground">
      {/* HERO */}
      <section>
        <div className="mx-auto max-w-[1100px] px-6 pb-12 pt-20 md:px-10 md:pb-14 md:pt-28">
          <p className="eyebrow">Developer reference</p>
          <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.02] tracking-normal text-foreground sm:text-[64px] md:text-[80px]">
            Tools for existing accounts.
          </h1>
          <p className="mt-7 max-w-[60ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            This legacy reference documents the CLI and the{" "}
            <span className="font-mono text-foreground">
              buffalo-projects-mcp
            </span>{" "}
            package for existing Buffalo Projects accounts. These tools remain
            available for account-owned project data and are not the public
            entry point for the planned first room. Existing public builder
            pages expose structured data at{" "}
            <span className="font-mono text-foreground">
              /b/{"{handle}"}/json
            </span>
            .
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/#interest">Register interest</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#mcp-tools">For AI agents</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* DOCS BODY — sticky side rail + reference sections */}
      <section className="border-t border-border">
        <div className="mx-auto grid max-w-[1100px] gap-x-12 gap-y-10 px-6 py-16 md:px-10 md:py-20 lg:grid-cols-[210px_1fr]">
          {/* Side rail */}
          <div className="hidden self-start lg:sticky lg:top-24 lg:block">
            <p className="eyebrow mb-3">On this page</p>
            <nav className="flex flex-col gap-0.5">
              {SECTIONS.map((s) => (
                <RailLink key={s.id} href={`#${s.id}`} active={active === s.id}>
                  {s.label}
                </RailLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-0.5 border-t border-border pt-4">
              <a
                href="https://github.com/rhinehart514/buffalo-projects-tools"
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-control px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
              >
                Source on GitHub
              </a>
              <a
                href="/llms.txt"
                className="block rounded-control px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
              >
                /llms.txt
              </a>
            </div>
          </div>

          {/* Content */}
          <div className="flex min-w-0 flex-col gap-20">
            {/* Install */}
            <section id="install" className="scroll-mt-24">
              <SectionHead eyebrow="Install" title="Two ways in, one record.">
                Use the CLI for the terminal and CI. Use the MCP package to let
                Claude, Cursor, or any MCP-compatible host write into the same
                record. Both authenticate the same way.
              </SectionHead>
              <div className="mt-8 grid gap-4 lg:grid-cols-2">
                <div>
                  <p className="eyebrow-mono mb-3">CLI</p>
                  <Surface
                    as="pre"
                    variant="panel"
                    radius="lg"
                    padding="lg"
                    className="overflow-x-auto font-mono text-[12.5px] leading-[1.65] text-foreground-secondary"
                  >
                    {CLI_INSTALL}
                  </Surface>
                </div>
                <div>
                  <p className="eyebrow-mono mb-3">MCP client config</p>
                  <Surface
                    as="pre"
                    variant="panel"
                    radius="lg"
                    padding="lg"
                    className="overflow-x-auto font-mono text-[12.5px] leading-[1.65] text-foreground-secondary"
                  >
                    {MCP_CONFIG}
                  </Surface>
                </div>
              </div>
              <p className="mt-5 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Both packages are open source — read the source before you
                install at{" "}
                <a
                  href="https://github.com/rhinehart514/buffalo-projects-tools"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                >
                  github.com/rhinehart514/buffalo-projects-tools
                </a>
                .
              </p>
            </section>

            {/* Auth */}
            <section id="auth" className="scroll-mt-24">
              <SectionHead
                eyebrow="Authentication"
                title="One token, every surface."
              >
                Public reads need nothing. Owner writes need a builder API key.
                Run{" "}
                <span className="font-mono text-foreground">buffalo login</span>{" "}
                for interactive use, or set{" "}
                <span className="font-mono text-foreground">BUFFALO_TOKEN</span>{" "}
                (and optionally{" "}
                <span className="font-mono text-foreground">
                  BUFFALO_BASE_URL
                </span>
                ) for CI and MCP. The same token authorizes both the CLI and the
                MCP server.
              </SectionHead>
            </section>

            {/* Read & write boundary — explicit */}
            <section id="boundary" className="scroll-mt-24">
              <SectionHead
                eyebrow="Read & write"
                title="Reads are open. Writes are the builder’s."
              >
                The boundary is the same everywhere — the JSON twin, the CLI,
                and the MCP server. Anyone can read a public record without a
                token. Anything that changes a record needs the builder’s own
                key, and nothing publishes without explicit approval.
              </SectionHead>
              <div className="mt-8 grid gap-3 md:grid-cols-2">
                <Surface variant="panel" radius="lg" padding="xl">
                  <p className="eyebrow-mono">Read · no auth</p>
                  <h3 className="mt-3 text-[18px] font-semibold leading-[1.2] text-foreground">
                    Anyone, straight away
                  </h3>
                  <p className="mt-3 text-[14px] leading-[1.6] text-foreground-secondary">
                    Fetch any public page’s JSON twin at{" "}
                    <code className="font-mono text-[0.92em] text-foreground">
                      /b/&#123;handle&#125;/json
                    </code>
                    , or start from the corpus-level{" "}
                    <code className="font-mono text-[0.92em] text-foreground">
                      /llms.txt
                    </code>
                    . No token, no scrape, no login. A page that returns 404
                    without a token is intentionally private — treat it as
                    not-public.
                  </p>
                </Surface>
                <Surface variant="panel" radius="lg" padding="xl">
                  <p className="eyebrow-mono">Write · builder token</p>
                  <h3 className="mt-3 text-[18px] font-semibold leading-[1.2] text-foreground">
                    The builder’s own tools
                  </h3>
                  <p className="mt-3 text-[14px] leading-[1.6] text-foreground-secondary">
                    The CLI and the{" "}
                    <code className="font-mono text-[0.92em] text-foreground">
                      buffalo-projects-mcp
                    </code>{" "}
                    server use the same{" "}
                    <code className="font-mono text-[0.92em] text-foreground">
                      BUFFALO_TOKEN
                    </code>{" "}
                    to scan, draft, and write work back. Scan and discovery
                    never publish on their own — the builder approves specific
                    candidates before anything is created.
                  </p>
                </Surface>
              </div>
            </section>

            {/* CLI reference */}
            <section id="cli" className="scroll-mt-24">
              <SectionHead
                eyebrow="CLI reference"
                title="Drive your record from the terminal."
              >
                Run <span className="font-mono text-foreground">buffalo</span>{" "}
                with no arguments for inline help. Add{" "}
                <span className="font-mono text-foreground">--json</span> to any
                command for machine-readable output.
              </SectionHead>
              <RefTable groups={CLI_COMMANDS} />
            </section>

            {/* MCP tools */}
            <section id="mcp-tools" className="scroll-mt-24">
              <SectionHead
                eyebrow="MCP tools"
                title="What your agent can call."
              >
                Read-only tools work from local context. Writes require a token.
                Scan and discovery tools never publish on their own — the
                builder approves specific candidates before anything is created.
              </SectionHead>
              <RefTable groups={MCP_TOOLS} />
            </section>

            {/* MCP prompts */}
            <section id="mcp-prompts" className="scroll-mt-24">
              <SectionHead
                eyebrow="MCP prompts"
                title="Guided flows the server ships."
              >
                Prompts orchestrate the tools above into a complete task, from
                first-run inventory to a weekly update.
              </SectionHead>
              <FlatTable items={MCP_PROMPTS} />
            </section>

            {/* Resources */}
            <section id="resources" className="scroll-mt-24">
              <SectionHead
                eyebrow="MCP resources"
                title="What the server exposes."
              >
                Resources are read-only context the host can load directly.
              </SectionHead>
              <FlatTable items={RESOURCES} />
            </section>

            {/* JSON twin */}
            <section id="json" className="scroll-mt-24">
              <SectionHead
                eyebrow="JSON twin"
                title="Every page has a structured twin."
              >
                Each public page links an alternate JSON document agents can
                consume directly — agent brief, trust graph, project evidence,
                public work log, and the interfaces available for deeper
                authenticated writes.
              </SectionHead>
              <Surface
                as="pre"
                variant="panel"
                radius="lg"
                padding="lg"
                className="mt-8 overflow-x-auto font-mono text-[12.5px] leading-[1.65] text-foreground-secondary"
              >
                {JSON_TWIN}
              </Surface>
            </section>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <h2 className="max-w-[22ch] text-[36px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[52px]">
            Looking for Buffalo Projects today?
          </h2>
          <p className="mt-5 max-w-[50ch] text-[16px] leading-[1.6] text-foreground-secondary">
            Register interest in the planned first room or browse the Buffalo
            builder calendar.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/#interest">Register interest</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/events">Browse events</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
