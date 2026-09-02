"use client";

import { useState } from "react";
import type { ComponentType } from "react";

import styles from "./ComposedPatternLibrary.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Display } from "@/components/ui/Display";
import { Input } from "@/components/ui/Input";
import { MaterialLayer } from "@/components/ui/MaterialLayer";
import { StatusGlyph } from "@/components/ui/StatusBadge";
import {
  ArrowRight,
  ArrowUpRight,
  BookmarkSimple,
  Briefcase,
  CalendarDots,
  Check,
  ChevronRight,
  Compass,
  FileText,
  LockKeyhole,
  RotateCcw,
  Search,
  ShieldCheck,
} from "@/icons";
import { cn } from "@/lib/utils";

type PatternId = "handoff" | "discovery" | "evidence" | "recovery";

const PATTERNS = [
  {
    id: "handoff",
    label: "Focused handoff",
    detail: "Identity, entry, trust, and a safe return path.",
  },
  {
    id: "discovery",
    label: "Discovery + inspection",
    detail: "Compact comparison with attached source context.",
  },
  {
    id: "evidence",
    label: "Evidence + action",
    detail: "A useful result leads; proof qualifies the action.",
  },
  {
    id: "recovery",
    label: "Boundary + recovery",
    detail: "Keep context, authority, and the next safe move visible.",
  },
] as const;

const DISCOVERY_RECORDS = [
  {
    id: "job",
    kind: "Job",
    title: "Published opening",
    detail: "Official employer source · Buffalo, NY",
    icon: Briefcase,
  },
  {
    id: "event",
    kind: "Event",
    title: "Public working session",
    detail: "Independent host · tomorrow evening",
    icon: CalendarDots,
  },
  {
    id: "saved",
    kind: "Saved",
    title: "Result kept on this device",
    detail: "Local possession · no account required",
    icon: BookmarkSimple,
  },
] as const;

function FocusedHandoff() {
  return (
    <article className={styles["handoff"]} data-pattern="handoff">
      <div className={styles["handoffMain"]}>
        <header className={styles["handoffIdentity"]}>
          <BuffaloProjectsMark className={styles["mark"]} />
          <span>Buffalo Projects</span>
        </header>
        <div className={styles["handoffCopy"]}>
          <p>Your work</p>
          <Display as="h3" size="lg">
            Return to the work that is yours.
          </Display>
          <span>
            Sign in only when private Project context or owner actions require
            identity.
          </span>
        </div>
        <form
          className={styles["handoffForm"]}
          onSubmit={(event) => event.preventDefault()}
        >
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
          />
          <div className={styles["handoffActions"]}>
            <Button type="submit" rightIcon={<ArrowRight aria-hidden="true" />}>
              Continue to Your work
            </Button>
            <Button type="button" variant="link" size="sm">
              Recover access
            </Button>
          </div>
        </form>
      </div>
      <aside className={styles["handoffTrust"]}>
        <ShieldCheck aria-hidden="true" />
        <div>
          <strong>Public discovery stays public.</strong>
          <p>
            The Map, Jobs, Events, and local saving remain available without an
            account.
          </p>
        </div>
        <span>Identity appears only at the private boundary.</span>
      </aside>
    </article>
  );
}

function DiscoveryInspector() {
  const [selected, setSelected] =
    useState<(typeof DISCOVERY_RECORDS)[number]["id"]>("job");
  const record =
    DISCOVERY_RECORDS.find((candidate) => candidate.id === selected) ??
    DISCOVERY_RECORDS[0];

  return (
    <article className={styles["discovery"]} data-pattern="discovery">
      <header className={styles["discoveryTools"]}>
        <Input
          aria-label="Search the local field"
          placeholder="Search Jobs and Events"
          leftIcon={<Search aria-hidden="true" />}
          containerClassName={styles["searchField"]}
        />
        <div className={styles["filterRow"]} aria-label="Visible layers">
          <Chip selected interactive>
            Jobs
          </Chip>
          <Chip interactive>Events</Chip>
          <Chip interactive>Saved</Chip>
        </div>
      </header>
      <div className={styles["discoveryBody"]}>
        <section
          className={styles["resultList"]}
          aria-label="Published results"
        >
          <div className={styles["resultListHeader"]}>
            <span>Visible field</span>
            <strong>3 source-backed results</strong>
          </div>
          {DISCOVERY_RECORDS.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                className={styles["resultRow"]}
                data-selected={selected === item.id}
                aria-pressed={selected === item.id}
                onClick={() => setSelected(item.id)}
              >
                <span className={styles["resultIcon"]}>
                  <Icon aria-hidden="true" />
                </span>
                <span className={styles["resultCopy"]}>
                  <small>{item.kind}</small>
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </span>
                <ChevronRight aria-hidden="true" />
              </Button>
            );
          })}
        </section>
        <aside className={styles["recordInspector"]} aria-live="polite">
          <div className={styles["inspectorEyebrow"]}>
            <Compass aria-hidden="true" /> Selected result
          </div>
          <div className={styles["inspectorTitle"]}>
            <Badge variant="secondary" appearance="light" size="sm">
              {record.kind}
            </Badge>
            <h3>{record.title}</h3>
            <p>{record.detail}</p>
          </div>
          <dl className={styles["inspectorFacts"]}>
            <div>
              <dt>Source</dt>
              <dd>Official owner</dd>
            </div>
            <div>
              <dt>Precision</dt>
              <dd>City-level</dd>
            </div>
            <div>
              <dt>Freshness</dt>
              <dd>Checked in publication run</dd>
            </div>
          </dl>
          <div className={styles["inspectorActions"]}>
            <Button size="sm" rightIcon={<ArrowUpRight aria-hidden="true" />}>
              Open official source
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<BookmarkSimple aria-hidden="true" />}
            >
              Save
            </Button>
          </div>
        </aside>
      </div>
    </article>
  );
}

function EvidenceAction() {
  return (
    <article className={styles["evidence"]} data-pattern="evidence">
      <section className={styles["evidenceResult"]}>
        <div className={styles["resultStatus"]}>
          <StatusGlyph status="building" />
          Prepared result · waiting for owner decision
        </div>
        <Display as="h3" size="lg">
          A useful result leads. Its evidence remains attached.
        </Display>
        <p>
          The interface distinguishes what Buffalo Projects observed, inferred,
          prepared, and verified before presenting the next action.
        </p>
        <MaterialLayer tone="quiet" className={styles["workProduct"]}>
          <span>
            <FileText aria-hidden="true" /> Prepared work product
          </span>
          <strong>Application materials are ready for final review.</strong>
          <p>No application has been submitted.</p>
        </MaterialLayer>
        <div className={styles["evidenceActions"]}>
          <Button>Review the prepared result</Button>
          <Button variant="ghost">Return to the source</Button>
        </div>
      </section>
      <aside className={styles["evidenceLedger"]}>
        <p>Attached evidence</p>
        <ol>
          <li>
            <Check aria-hidden="true" />
            <span>
              <strong>Observed</strong>
              Source fields and official destination
            </span>
          </li>
          <li>
            <Check aria-hidden="true" />
            <span>
              <strong>Prepared</strong>
              Draft material from owner-provided context
            </span>
          </li>
          <li data-pending="true">
            <StatusGlyph status="queued" />
            <span>
              <strong>Not verified</strong>
              Submission and outside outcome remain unknown
            </span>
          </li>
        </ol>
        <small>Authority stays with the applicant and official source.</small>
      </aside>
    </article>
  );
}

function BoundaryRecovery() {
  return (
    <article className={styles["recovery"]} data-pattern="recovery">
      <div className={styles["recoverySignal"]}>
        <span>
          <LockKeyhole aria-hidden="true" /> Permission boundary
        </span>
        <Display as="h3" size="lg">
          This Project is private.
        </Display>
        <p>
          The useful public context remains visible, but private work and owner
          actions stay unavailable.
        </p>
      </div>
      <div className={styles["recoveryPath"]}>
        <Alert title="What remains available">
          Source-backed public records and the official outside action remain
          usable without exposing private Project context.
        </Alert>
        <ol>
          <li>
            <span>1</span>
            <div>
              <strong>Keep the current context</strong>
              <p>The selected public result does not disappear.</p>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <strong>Explain who controls access</strong>
              <p>The Project owner controls publication and collaboration.</p>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <strong>Offer one safe recovery</strong>
              <p>
                Return to public discovery or sign in through an owner route.
              </p>
            </div>
          </li>
        </ol>
        <div className={styles["recoveryActions"]}>
          <Button leftIcon={<RotateCcw aria-hidden="true" />}>
            Return to the Map
          </Button>
          <Button variant="outline">Sign in as an owner</Button>
        </div>
      </div>
    </article>
  );
}

const PATTERN_COMPONENTS: Record<PatternId, ComponentType> = {
  handoff: FocusedHandoff,
  discovery: DiscoveryInspector,
  evidence: EvidenceAction,
  recovery: BoundaryRecovery,
};

export function ComposedPatternLibrary({ className }: { className?: string }) {
  const [pattern, setPattern] = useState<PatternId>("handoff");
  const Pattern = PATTERN_COMPONENTS[pattern];

  return (
    <section
      className={cn(styles["library"], className)}
      aria-labelledby="composed-pattern-heading"
      data-composed-patterns
    >
      <header className={styles["header"]}>
        <div>
          <p>Authored product components</p>
          <h2 id="composed-pattern-heading">
            Complete interactions, shaped by the work.
          </h2>
        </div>
        <span>Context7-informed · Buffalo-authored</span>
      </header>
      <div className={styles["body"]}>
        <nav className={styles["index"]} aria-label="Composed patterns">
          {PATTERNS.map((item, index) => (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              className={styles["indexItem"]}
              data-selected={pattern === item.id}
              aria-pressed={pattern === item.id}
              onClick={() => setPattern(item.id)}
            >
              <span>{index + 1}</span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              <ChevronRight aria-hidden="true" />
            </Button>
          ))}
        </nav>
        <div className={styles["stage"]}>
          <Pattern />
        </div>
      </div>
      <footer className={styles["anatomy"]}>
        <span>Identity</span>
        <span>Useful object</span>
        <span>Attached action</span>
        <span>Evidence</span>
        <span>Recovery</span>
      </footer>
    </section>
  );
}
