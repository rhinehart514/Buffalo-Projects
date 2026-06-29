import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import {
  Badge,
  Button,
  Card,
  CardChip,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Chip,
  Input,
  ProofCard,
  ProofLedgerCard,
  StatCard,
  Textarea,
} from "@/components/ui-next";
import { COLOR_PRIMITIVES } from "@/tokens/primitives/colors";

export const metadata: Metadata = {
  title: "Design System",
  robots: { index: false, follow: false },
};

/**
 * /design/system — the working design system, built on the REAL shadcn-pattern
 * primitives (src/components/ui-next: cva variants on Base UI, themed by semantic
 * tokens). This page renders the actual Button/Badge/Input/Card/Chip we ship —
 * not mockups. The locked "AI lab in glass" POV (dark, neumorphic, blue-as-light,
 * no dots, no mono, Geist-only) is what we now EVOLVE these primitives toward,
 * variant by variant, keeping their API/states/tests intact.
 */

const GLASS =
  "rounded-2xl border border-white/[0.08] bg-white/[0.035] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_22px_60px_-28px_rgba(0,0,0,0.92)]";

const CANVAS = COLOR_PRIMITIVES.neutral[0];

export default function DesignSystemPage() {
  return (
    <div
      className="dark relative min-h-screen overflow-hidden text-white"
      style={{ backgroundColor: CANVAS }}
    >
      <Backdrop />

      <div className="relative z-10 mx-auto max-w-[1080px] px-6 py-24 md:px-10">
        <header className={`${GLASS} p-8 md:p-10`}>
          <Eyebrow>Buffalo Projects · Design System</Eyebrow>
          <h1 className="mt-4 text-balance text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[0.95] tracking-[-0.03em]">
            AI lab, in glass.
          </h1>
          <p className="mt-5 max-w-[60ch] text-[16px] leading-relaxed text-white/65">
            Built on our real shadcn-pattern primitives (`ui-next` — cva
            variants on Base UI, themed by tokens). The actual Button, Badge,
            Input, Chip, and Card we ship — now carrying the AI-lab-glass
            register: frosted surfaces, blue-as-light, a soft glass focus,
            badges-as-logos, and real researched card layouts. The live
            primitives, not mockups.
          </p>
        </header>

        {/* ── COLOR ── */}
        <Section
          n="01"
          title="Color"
          caption="A cool-paper near-black ramp (OKLCH, APCA-tuned), one rationed blue accent, status quarantined to real meaning."
        >
          <div className="space-y-6">
            <Ramp
              label="Neutral · cool-paper (canvas → ink)"
              entries={neutralScale}
            />
            <Ramp
              label="Blue · the one accent (live / active / focus)"
              entries={blueScale}
            />
            <div className="flex flex-wrap gap-6">
              <Ramp
                label="Amber · warning only"
                entries={[
                  ["400", COLOR_PRIMITIVES.amber[400]],
                  ["500", COLOR_PRIMITIVES.amber[500]],
                ]}
                small
              />
              <Ramp
                label="Red · error only"
                entries={[
                  ["400", COLOR_PRIMITIVES.red[400]],
                  ["500", COLOR_PRIMITIVES.red[500]],
                ]}
                small
              />
            </div>
          </div>
        </Section>

        {/* ── TYPE (one family: Geist) ── */}
        <Section
          n="02"
          title="Type"
          caption="One family — Geist. Large and tight for display, quiet for body. No Clash, no monospace."
        >
          <div className={`${GLASS} p-7`}>
            <p className="text-[56px] font-semibold leading-[0.95] tracking-[-0.035em]">
              Building in Buffalo
            </p>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-white/65">
              Hierarchy from weight and size, not a second face. The body voice
              is the clean grotesque that reads like a tool, not a poster.
            </p>
          </div>
        </Section>

        {/* ── COMPONENTS — the real ui-next primitives ── */}
        <Section
          n="03"
          title="Components · shadcn (ui-next)"
          caption="The REAL owned primitives — class-variance-authority variants on Base UI, themed by semantic tokens. Rendered here as they ship today; this is what the AI-lab-glass POV gets applied to."
        >
          <div className={`${GLASS} space-y-8 p-7`}>
            <Primitive label="Button · variants">
              <Button variant="primary">Join the cohort</Button>
              <Button variant="secondary">See a record</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Delete</Button>
              <Button variant="link">Link</Button>
            </Primitive>

            <Primitive label="Button · sizes & states">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button isLoading>Saving</Button>
              <Button disabled>Disabled</Button>
              <Button rightIcon={<ArrowRight />}>With icon</Button>
            </Primitive>

            <Primitive label="Badge — status, real meaning only">
              <Badge variant="primary">Primary</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="success">Live</Badge>
              <Badge variant="warning">Needs repair</Badge>
              <Badge variant="info">On the record</Badge>
              <Badge variant="outline">Draft</Badge>
            </Primitive>

            <Primitive label="Badge · logo mode — engraved source marks (inherit currentColor, not brand hex)">
              <Badge variant="outline" appearance="light" logo="github">
                GitHub
              </Badge>
              <Badge variant="outline" appearance="light" logo="npm">
                npm
              </Badge>
              <Badge variant="outline" appearance="light" logo="linkedin">
                LinkedIn
              </Badge>
              <Badge variant="outline" appearance="light" logo="devpost">
                Devpost
              </Badge>
              <Badge variant="outline" appearance="light" logo="mcp">
                MCP
              </Badge>
              <Badge variant="outline" appearance="light" logo="terminal">
                Terminal
              </Badge>
            </Primitive>

            <Primitive label="Badge · logo-only (no label) — quiet source row">
              <Badge
                variant="info"
                appearance="light"
                shape="circle"
                logo="github"
                aria-label="GitHub"
              />
              <Badge
                variant="info"
                appearance="light"
                shape="circle"
                logo="npm"
                aria-label="npm"
              />
              <Badge
                variant="info"
                appearance="light"
                shape="circle"
                logo="mcp"
                aria-label="MCP"
              />
              <Badge
                variant="info"
                appearance="light"
                shape="circle"
                logo="terminal"
                aria-label="Terminal"
              />
              <Badge
                variant="success"
                appearance="light"
                shape="circle"
                logo="linkedin"
                aria-label="LinkedIn"
              />
              <Badge
                variant="info"
                appearance="light"
                shape="circle"
                logo="devpost"
                aria-label="Devpost"
              />
            </Primitive>

            <Primitive label="Chip">
              <Chip>buffalo-projects-mcp</Chip>
              <Chip>Agent-readable</Chip>
              <Chip>Self-filling</Chip>
            </Primitive>

            <Primitive label="Input · Textarea">
              <Input placeholder="you@email.com" className="max-w-[320px]" />
              <Textarea
                placeholder="What are you building?"
                className="max-w-[320px]"
              />
            </Primitive>

            <Primitive label="Card">
              <Card className="max-w-[440px]">
                <CardHeader>
                  <CardTitle>jacobrhinehart</CardTitle>
                  <CardDescription>
                    Buffalo, NY · Agent-readable · Self-filling
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  {[
                    "buffalo-projects-mcp",
                    "Agent-readable JSON twin",
                    "buffalo CLI",
                  ].map((t) => (
                    <Chip key={t}>{t}</Chip>
                  ))}
                </CardContent>
              </Card>
            </Primitive>
          </div>
        </Section>

        {/* ── CARD LAYOUTS — the new composable glass shapes ── */}
        <Section
          n="04"
          title="Card layouts · researched glass shapes"
          caption="Composable card shapes built from the Card parts on the glass register — faint frosted fill, hairline white border, NO status dots, blue only as glow. Surfaces compose these instead of hand-coding cards."
        >
          <div className="space-y-8">
            {/* StatCard — CHOSEN design: "glass panel" = split × glass (now the default) */}
            <Primitive label="StatCard — glass panel (split × glass) · the chosen default">
              <div className="grid w-full gap-4 sm:grid-cols-2">
                <StatCard
                  label="Milestones shipped"
                  value="128"
                  delta="+2 this week"
                  deltaTone="up"
                />
                <StatCard
                  label="Vouches on record"
                  value="14"
                  delta="+3 this month"
                  deltaTone="up"
                />
                <StatCard label="Projects public" value="9" />
                <StatCard label="Sources connected" value="3" />
              </div>
            </Primitive>

            <Primitive label="StatCard — ratio data keeps the meter / ring layouts (on the same glass)">
              <div className="grid w-full gap-4 sm:grid-cols-2">
                <StatCard
                  layout="meter"
                  surface="glass"
                  label="Cohort fill"
                  value="4"
                  suffix="/6"
                  progress={4 / 6}
                  delta="2 seats left"
                />
                <StatCard
                  layout="ring"
                  surface="glass"
                  label="Record completeness"
                  value="39"
                  suffix="%"
                  progress={0.39}
                  delta="+6% this month"
                  deltaTone="up"
                />
              </div>
            </Primitive>

            {/* ProofCard — one inspectable piece of evidence */}
            <Primitive label="ProofCard — source tile · path · facts">
              <div className="grid w-full gap-4 sm:grid-cols-2">
                <ProofCard
                  sourceIcon={
                    <Badge
                      appearance="ghost"
                      logo="github"
                      aria-label="GitHub"
                    />
                  }
                  owner="jacobrhinehart"
                  title="buffalo-projects-mcp"
                  verified
                  description="Self-filling work record — connect once, shipped work aggregates as milestones, idempotent, no duplicates."
                  facts={<span>TypeScript · 24 commits</span>}
                  timestamp="Updated 6h ago"
                />
                <ProofCard
                  sourceIcon={
                    <Badge
                      appearance="ghost"
                      logo="terminal"
                      aria-label="Terminal"
                    />
                  }
                  owner="jacobrhinehart"
                  title="buffalo CLI"
                  description="Terminal companion that logs shipped work to the record from where the work actually happens."
                  facts={<span>Go · 11 commits</span>}
                  timestamp="Updated 2d ago"
                />
              </div>
            </Primitive>

            {/* ProofLedgerCard — grouped, hairline-divided proof rows */}
            <Primitive label="ProofLedgerCard — vouch / evidence ledger">
              <div className="w-full max-w-[440px]">
                <ProofLedgerCard
                  groups={[
                    {
                      key: "vouches",
                      label: "Vouches",
                      rows: [
                        {
                          key: "v1",
                          glyph: <span aria-hidden>AS</span>,
                          primary: "Alan Soto",
                          secondary: "Vouched — MakeOpenSource president",
                          verified: true,
                          trailing: (
                            <CardChip tone="secondary">On the record</CardChip>
                          ),
                        },
                        {
                          key: "v2",
                          glyph: <span aria-hidden>MH</span>,
                          primary: "Matthew Hertz",
                          secondary: "Awaiting confirmation",
                        },
                      ],
                    },
                    {
                      key: "milestones",
                      label: "Milestones",
                      rows: [
                        {
                          key: "m1",
                          glyph: (
                            <Badge
                              appearance="ghost"
                              logo="github"
                              aria-label="GitHub"
                            />
                          ),
                          primary: "Shipped the JSON twin endpoint",
                          secondary: "buffalo-projects-mcp · 2d ago",
                          verified: true,
                        },
                      ],
                    },
                  ]}
                />
              </div>
            </Primitive>
          </div>
        </Section>

        {/* ── MOTION ── */}
        <Section
          n="05"
          title="Motion · Settle"
          caption="Motion decelerates and arrives — ease-out, ~180–320ms, no bounce. It marks a real state change, then rests."
        >
          <div className={`${GLASS} p-7`}>
            <p className="text-[15px] leading-relaxed text-white/70">
              The authored “Settle” language is unchanged and on-DNA: blue
              settles once on a real write, content arrives and comes to rest.
              Glass + Settle = calm intelligence.
            </p>
          </div>
        </Section>

        <footer className="mt-20 border-t border-white/10 pt-6 text-[12px] text-white/35">
          Buffalo Projects · Design System · built on the real ui-next (shadcn)
          primitives · docs/design/DESIGN.md will document it.
        </footer>
      </div>
    </div>
  );
}

const neutralScale: [string, string][] = [
  ["0", COLOR_PRIMITIVES.neutral[0]],
  ["50", COLOR_PRIMITIVES.neutral[50]],
  ["100", COLOR_PRIMITIVES.neutral[100]],
  ["200", COLOR_PRIMITIVES.neutral[200]],
  ["300", COLOR_PRIMITIVES.neutral[300]],
  ["500", COLOR_PRIMITIVES.neutral[500]],
  ["600", COLOR_PRIMITIVES.neutral[600]],
  ["700", COLOR_PRIMITIVES.neutral[700]],
  ["900", COLOR_PRIMITIVES.neutral[900]],
];
const blueScale: [string, string][] = [
  ["300", COLOR_PRIMITIVES.blue[300]],
  ["400", COLOR_PRIMITIVES.blue[400]],
  ["500", COLOR_PRIMITIVES.blue[500]],
  ["600", COLOR_PRIMITIVES.blue[600]],
  ["700", COLOR_PRIMITIVES.blue[700]],
];

function Backdrop() {
  const grain =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_78%_8%,hsl(var(--success)/0.16),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_4%_100%,hsl(var(--foreground)/0.04),transparent_70%)]" />
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-soft-light"
        style={{ backgroundImage: grain, backgroundSize: "150px 150px" }}
      />
    </div>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
      {children}
    </p>
  );
}

function Section({
  n,
  title,
  caption,
  children,
}: {
  n: string;
  title: string;
  caption: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-16">
      <div className="flex items-baseline gap-4">
        <span className="text-[12px] text-white/35">{n}</span>
        <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
          {title}
        </h2>
      </div>
      <p className="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-white/45">
        {caption}
      </p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Primitive({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-6 first:border-t-0 first:pt-0">
      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/40">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Ramp({
  label,
  entries,
  small,
}: {
  label: string;
  entries: [string, string][];
  small?: boolean;
}) {
  return (
    <div>
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-3 flex flex-wrap gap-2">
        {entries.map(([step, value]) => (
          <div key={step} className="flex flex-col gap-1.5">
            <div
              className={`${small ? "size-12" : "size-16"} rounded-[10px] border border-white/10`}
              style={{ background: value }}
            />
            <span className="text-[10px] text-white/40">{step}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
