"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  Folder,
  Layers3,
  Link2,
  LoaderCircle,
  Menu,
  MessageSquareText,
  Paperclip,
  Search,
  Send,
  Settings2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";

import styles from "./DesignLibrary.module.css";

import type * as Ui from "@/components/ui";
import { Button, Chip, Filter, Input, Switch } from "@/components/ui";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { RegistryButton } from "@/components/ui/registry-button";

type WorkspaceState = "ready" | "working" | "result";
type UiExport = keyof typeof Ui;

const SHADCN_COMPONENTS = [
  "InputGroup",
  "InputGroupAddon",
  "InputGroupButton",
  "InputGroupInput",
  "RegistryButton",
  "RegistryInput",
  "RegistryTextarea",
] as const;
type InventoryName = UiExport | (typeof SHADCN_COMPONENTS)[number];

const NAVIGATION = [
  ["foundation", "Foundation"],
  ["references", "References"],
  ["controls", "Controls"],
  ["workspace", "Workspace"],
  ["states", "States"],
  ["inventory", "Inventory"],
] as const;

const REFERENCES = [
  {
    source: "Mobbin · GitBook",
    title: "Compact navigation and document hierarchy",
    use: "11–13px navigation, quiet borders, one obvious content column",
    href: "https://mobbin.com/screens/4c948d4c-b8d9-426f-ae16-3ac5430cb4a5",
  },
  {
    source: "Mobbin · Railway",
    title: "A dark canvas reserved for live technical work",
    use: "Dense tools at the edge; the active system owns the center",
    href: "https://mobbin.com/screens/5d97ddda-d7ed-4834-8b22-e51d737ffb8a",
  },
  {
    source: "Mobbin · Fibery",
    title: "Small controls supporting a flexible work surface",
    use: "Compact rails, inline tools, restrained selected states",
    href: "https://mobbin.com/screens/de252a6d-4fcf-4d6d-b056-48a3a21d698a",
  },
  {
    source: "Mobbin · Adaline",
    title: "Dense evidence without dashboard theater",
    use: "Status, history, and configuration stay readable at small scale",
    href: "https://mobbin.com/screens/8bb4110e-6821-4f92-8017-2cd3abe06033",
  },
  {
    source: "shadcn · Input Group",
    title: "Composer anatomy and attached actions",
    use: "Registry behavior; Buffalo supplies tokens and product meaning",
    href: "https://ui.shadcn.com/docs/components/input-group",
  },
  {
    source: "shadcn · Sidebar + Item",
    title: "Dependable navigation and compact object rows",
    use: "Use the primitives; keep the information architecture ours",
    href: "https://ui.shadcn.com/docs/components/sidebar",
  },
] as const;

const INVENTORY: ReadonlyArray<{
  group: string;
  exports: ReadonlyArray<InventoryName>;
}> = [
  {
    group: "shadcn registry",
    exports: SHADCN_COMPONENTS,
  },
  {
    group: "Actions and input",
    exports: [
      "AnchoredPopover",
      "Alert",
      "Button",
      "Checkbox",
      "DropField",
      "Input",
      "Kbd",
      "Select",
      "Switch",
      "Textarea",
    ],
  },
  {
    group: "Surfaces and composition",
    exports: [
      "AddNextSlot",
      "Bento",
      "BentoTile",
      "Card",
      "CardButton",
      "CardChip",
      "CardContent",
      "CardDescription",
      "CardFooter",
      "CardHeader",
      "CardLink",
      "CardMeta",
      "CardTitle",
      "ChoiceCard",
      "Display",
      "MaterialLayer",
      "MetricTile",
      "MobileActionDock",
      "PageHeader",
      "PageShell",
      "ProofCard",
      "ProofLedgerCard",
      "Rail",
      "RailItem",
      "RailSection",
      "RecordCard",
      "RecordHero",
      "Section",
      "SourceStatusDock",
      "StatCard",
      "Surface",
    ],
  },
  {
    group: "Selection, status, and rows",
    exports: [
      "ActionItemRow",
      "ActivityRow",
      "AvatarChip",
      "Badge",
      "Chip",
      "EvidenceRow",
      "Filter",
      "FilterGroup",
      "Icon",
      "MilestoneRow",
      "OpportunityRow",
      "ProjectRow",
      "Row",
      "RowGroup",
      "SignalNextAction",
      "SkillChip",
      "SourceHealthRow",
      "StatBadge",
      "StatusDot",
      "StatusGlyph",
      "StatusTag",
      "TagChip",
      "VelocityGraph",
    ],
  },
  {
    group: "Overlays, commands, and trust",
    exports: [
      "CommandMenu",
      "CommandRoot",
      "ConfirmDialog",
      "DefaultSendKitActions",
      "Drawer",
      "DropdownMenu",
      "EmptyState",
      "FeaturedProjectProof",
      "JsonTwin",
      "MatchCard",
      "OwnerVouchPanel",
      "ProvenanceSummary",
      "PublicProjectHero",
      "PublicProofTimeline",
      "ReadinessGate",
      "SendKit",
      "Skeleton",
      "Toaster",
      "TrustGapCard",
      "VouchBlock",
    ],
  },
];

const WORKSPACE_STATES: Array<{ id: WorkspaceState; label: string }> = [
  { id: "ready", label: "Ready" },
  { id: "working", label: "Working" },
  { id: "result", label: "Result" },
];

const PALETTE = [
  ["Eggshell", "Canvas", "var(--foundation-paper)"],
  ["Ink", "Structure", "var(--foundation-ink)"],
  ["Cobalt", "Interaction", "var(--foundation-blue)"],
  ["White", "Glass light", "var(--foundation-white)"],
] as const;

function SectionHeading({
  number,
  eyebrow,
  title,
  body,
}: {
  number: string;
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <header className={styles["sectionHeading"]}>
      <span>{number}</span>
      <div>
        <p>{eyebrow}</p>
        <h2>{title}</h2>
        <p>{body}</p>
      </div>
    </header>
  );
}

function FoundationNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className={styles["navWrap"]}>
      <a className={styles["skipLink"]} href="#foundation-content">
        Skip to design library
      </a>
      <nav className={styles["topNav"]} aria-label="Design library sections">
        <a
          className={styles["wordmark"]}
          href="#top"
          aria-label="Buffalo Projects UI foundation"
        >
          <span>BP</span>
          <strong>UI Foundation</strong>
        </a>
        <div className={styles["navLinks"]} data-open={open || undefined}>
          {NAVIGATION.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
        </div>
        <div className={styles["navMeta"]}>
          <span>v0.1</span>
          <button
            type="button"
            className={styles["menuButton"]}
            data-pill-control
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </nav>
    </header>
  );
}

function Composer({ compact = false, id }: { compact?: boolean; id: string }) {
  return (
    <InputGroup
      className={compact ? styles["composerCompact"] : styles["composer"]}
      data-pill-control
    >
      <label className="sr-only" htmlFor={id}>
        What do you want to move forward?
      </label>
      <InputGroupInput
        id={id}
        placeholder="What do you want to move forward?"
      />
      <InputGroupAddon align="block-end" className={styles["composerActions"]}>
        <InputGroupButton data-pill-control aria-label="Attach material">
          <Paperclip aria-hidden />
        </InputGroupButton>
        <InputGroupButton data-pill-control>
          <Sparkles aria-hidden />
          Use what is here
        </InputGroupButton>
        <InputGroupButton data-pill-control aria-label="Send">
          <ArrowRight aria-hidden />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

function WorkspaceCanvas({ state }: { state: WorkspaceState }) {
  if (state === "working") {
    return (
      <div className={styles["workingState"]} data-workspace-view="working">
        <div className={styles["liveMark"]}>
          <LoaderCircle aria-hidden />
        </div>
        <p className={styles["stateEyebrow"]}>Working now</p>
        <h3>Finding the useful path through this.</h3>
        <p className={styles["stateBody"]}>
          Buffalo Projects is reading the supplied material, checking the
          relevant local sources, and keeping the result grounded.
        </p>
        <ol className={styles["progressList"]}>
          <li data-complete="true">
            <Check aria-hidden />
            Understood the request
          </li>
          <li data-active="true">
            <LoaderCircle aria-hidden />
            Reviewing six useful sources
          </li>
          <li>
            <span />
            Preparing the result
          </li>
        </ol>
        <button
          type="button"
          className={styles["stopButton"]}
          data-pill-control
        >
          Stop
        </button>
      </div>
    );
  }

  if (state === "result") {
    return (
      <article className={styles["resultState"]} data-workspace-view="result">
        <div className={styles["resultMeta"]}>
          <span>Result</span>
          <span>Updated just now</span>
        </div>
        <h3>A clearer first room for people learning and building with AI.</h3>
        <p>
          Start with one working session built around unfinished work. Keep the
          room beginner-safe, let people make something real, and measure
          whether they leave materially further along.
        </p>
        <div className={styles["resultActions"]}>
          <button type="button" data-pill-control>
            Continue this work <ArrowRight aria-hidden />
          </button>
          <button type="button" data-pill-control>
            <Link2 aria-hidden /> Copy link
          </button>
        </div>
        <div className={styles["evidenceStrip"]}>
          <span>
            <Check aria-hidden /> 6 sources checked
          </span>
          <span>
            <Clock3 aria-hidden /> 2 minutes
          </span>
          <span>
            <Users aria-hidden /> Buffalo + WNY
          </span>
        </div>
        <Composer compact id="result-follow-up" />
      </article>
    );
  }

  return (
    <div className={styles["readyState"]} data-workspace-view="ready">
      <div className={styles["readyMark"]}>BP</div>
      <p className={styles["stateEyebrow"]}>Start with what is unfinished</p>
      <h3>What are you trying to make happen?</h3>
      <Composer id="workspace-prompt" />
      <div className={styles["suggestions"]} aria-label="Suggested actions">
        <button type="button" data-pill-control>
          Understand a local process
        </button>
        <button type="button" data-pill-control>
          Move a project forward
        </button>
        <button type="button" data-pill-control>
          Find useful people or resources
        </button>
      </div>
    </div>
  );
}

function WorkspaceSpecimen() {
  const [state, setState] = useState<WorkspaceState>("ready");
  const [contextOpen, setContextOpen] = useState(true);

  return (
    <div className={styles["workspaceDemo"]}>
      <div className={styles["workspaceToolbar"]}>
        <div
          className={styles["stateSwitcher"]}
          aria-label="Workspace preview state"
        >
          {WORKSPACE_STATES.map((item) => (
            <RegistryButton
              key={item.id}
              type="button"
              variant="ghost"
              size="sm"
              data-pill-control
              aria-pressed={state === item.id}
              onClick={() => setState(item.id)}
            >
              {item.label}
            </RegistryButton>
          ))}
        </div>
        <button
          type="button"
          className={styles["contextToggle"]}
          data-pill-control
          aria-pressed={contextOpen}
          onClick={() => setContextOpen((value) => !value)}
        >
          <Layers3 aria-hidden /> Context
        </button>
      </div>

      <div
        className={styles["appShell"]}
        data-context-open={contextOpen || undefined}
      >
        <aside className={styles["appRail"]} aria-label="Preview navigation">
          <div className={styles["railBrand"]}>BP</div>
          <nav aria-label="Workspace preview">
            <button type="button" data-pill-control aria-current="page">
              <Sparkles aria-hidden /> <span>Start</span>
            </button>
            <button type="button" data-pill-control>
              <Folder aria-hidden /> <span>Projects</span>
            </button>
            <button type="button" data-pill-control>
              <Search aria-hidden /> <span>Find</span>
            </button>
            <button type="button" data-pill-control>
              <MessageSquareText aria-hidden /> <span>Updates</span>
            </button>
          </nav>
          <button
            type="button"
            data-pill-control
            className={styles["railSettings"]}
          >
            <Settings2 aria-hidden /> <span>Settings</span>
          </button>
        </aside>

        <main className={styles["appCanvas"]}>
          <div className={styles["canvasHeader"]}>
            <span>Buffalo Projects</span>
            <div>
              <button type="button" data-pill-control aria-label="Search">
                <Search aria-hidden />
              </button>
              <button type="button" data-pill-control>
                JR
              </button>
            </div>
          </div>
          <WorkspaceCanvas state={state} />
        </main>

        {contextOpen ? (
          <aside
            className={styles["contextPanel"]}
            aria-label="Relevant context"
          >
            <div className={styles["contextHeader"]}>
              <div>
                <span>Context</span>
                <strong>Useful right now</strong>
              </div>
              <button
                type="button"
                data-pill-control
                aria-label="Close context"
                onClick={() => setContextOpen(false)}
              >
                <X aria-hidden />
              </button>
            </div>
            <div className={styles["contextStack"]}>
              <button type="button" className={styles["contextItem"]}>
                <span>
                  <FileText aria-hidden />
                </span>
                <span>
                  <strong>Open Cohort notes</strong>
                  <small>Updated today</small>
                </span>
                <ChevronRight aria-hidden />
              </button>
              <button type="button" className={styles["contextItem"]}>
                <span>
                  <Link2 aria-hidden />
                </span>
                <span>
                  <strong>Buffalo AI resources</strong>
                  <small>6 verified sources</small>
                </span>
                <ChevronRight aria-hidden />
              </button>
              <button type="button" className={styles["contextItem"]}>
                <span>
                  <Users aria-hidden />
                </span>
                <span>
                  <strong>People who can help</strong>
                  <small>3 nearby</small>
                </span>
                <ChevronRight aria-hidden />
              </button>
            </div>
            <p className={styles["contextNote"]}>
              Context appears because it can change the result—not because the
              layout has an empty column.
            </p>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export function FoundationLibrary() {
  const [filter, setFilter] = useState("All");
  const [glassEnabled, setGlassEnabled] = useState(true);

  return (
    <div
      id="top"
      className={styles["library"]}
      data-ui-foundation="pill-glass"
      data-glass={glassEnabled ? "on" : "off"}
    >
      <FoundationNav />

      <main id="foundation-content">
        <section className={styles["hero"]} aria-labelledby="foundation-title">
          <div className={styles["ambientOne"]} aria-hidden />
          <div className={styles["ambientTwo"]} aria-hidden />
          <div className={styles["heroContent"]}>
            <div className={styles["heroStatus"]}>
              <span>Buffalo Projects</span>
              <span>UI foundation · 2026</span>
            </div>
            <h1 id="foundation-title">
              Pill controls. Glass layers. Work in motion.
            </h1>
            <p>
              A technical interface system for turning unfinished local work
              into visible progress. Familiar controls stay immediate; the
              product expands only when the work earns more interface.
            </p>
            <div className={styles["heroActions"]}>
              <a href="#workspace" data-pill-control>
                Inspect the workspace <ArrowRight aria-hidden />
              </a>
              <a href="#controls" data-pill-control>
                View controls
              </a>
            </div>
          </div>
          <div className={styles["heroSpec"]} aria-label="Foundation summary">
            <span>Interaction</span>
            <strong>shadcn patterns</strong>
            <span>Behavior</span>
            <strong>Base UI</strong>
            <span>Geometry</span>
            <strong>Full pills</strong>
            <span>Material</span>
            <strong>Restrained glass</strong>
            <span>Structure</span>
            <strong>Action first</strong>
          </div>
        </section>

        <section id="foundation" className={styles["section"]}>
          <SectionHeading
            number="01"
            eyebrow="Foundation"
            title="One warm field. One live signal."
            body="Eggshell makes the system public and approachable. Ink supplies precision. Cobalt identifies what can move or what changed. Glass belongs only to interface layers that sit above the work."
          />
          <div className={styles["foundationGrid"]}>
            <div className={styles["palettePanel"]}>
              {PALETTE.map(([name, role, color]) => (
                <div key={name} className={styles["swatchRow"]}>
                  <span style={{ background: color }} />
                  <div>
                    <strong>{name}</strong>
                    <small>{role}</small>
                  </div>
                  <code>
                    {color.replace("var(--foundation-", "").replace(")", "")}
                  </code>
                </div>
              ))}
            </div>
            <div className={styles["materialPanel"]}>
              <div className={styles["materialField"]}>
                <span className={styles["materialOrb"]} />
                <div className={styles["glassSample"]}>
                  <span>Glass / elevated</span>
                  <strong>Useful layers stay legible.</strong>
                  <small>68% white · 22px blur · 1px inner edge</small>
                </div>
              </div>
              <div className={styles["materialToggle"]}>
                <div>
                  <strong>Glass material</strong>
                  <small>Compare the layer without changing structure.</small>
                </div>
                <Switch
                  checked={glassEnabled}
                  onChange={setGlassEnabled}
                  label="Toggle glass material"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="references" className={styles["section"]}>
          <SectionHeading
            number="02"
            eyebrow="References"
            title="Build from decisions that already work."
            body="References are evidence, not styling targets. Each one contributes a specific behavior, density rule, or dependable primitive to the Buffalo system."
          />
          <div className={styles["referenceLedger"]}>
            {REFERENCES.map((reference) => (
              <a
                key={reference.href}
                href={reference.href}
                target="_blank"
                rel="noreferrer"
                className={styles["referenceRow"]}
              >
                <span>{reference.source}</span>
                <strong>{reference.title}</strong>
                <small>{reference.use}</small>
                <ArrowUpRight aria-hidden />
              </a>
            ))}
          </div>
        </section>

        <section id="controls" className={styles["section"]}>
          <SectionHeading
            number="03"
            eyebrow="Controls"
            title="The boring parts are excellent pills."
            body="Shadcn composition keeps controls recognizable. Base UI keeps behavior dependable. Buffalo tokens make every state feel like one product."
          />
          <div className={styles["controlsGrid"]}>
            <div className={styles["controlPlate"]}>
              <div className={styles["plateLabel"]}>
                <span>Actions</span>
                <small>Default · secondary · outline · icon</small>
              </div>
              <div className={styles["buttonRow"]}>
                <Button data-pill-control>Move this forward</Button>
                <Button data-pill-control variant="secondary">
                  Add context
                </Button>
                <Button data-pill-control variant="outline">
                  Preview
                </Button>
                <Button data-pill-control size="icon" aria-label="Send">
                  <Send aria-hidden />
                </Button>
              </div>
            </div>
            <div className={styles["controlPlate"]}>
              <div className={styles["plateLabel"]}>
                <span>Input group</span>
                <small>Search · prefix · result count</small>
              </div>
              <div className={styles["searchGroup"]}>
                <Search aria-hidden />
                <Input
                  data-pill-control
                  aria-label="Search the design library"
                  placeholder="Search the system"
                />
                <span>⌘ K</span>
              </div>
            </div>
            <div className={styles["controlPlate"]}>
              <div className={styles["plateLabel"]}>
                <span>Selection</span>
                <small>Filter · chip · switch</small>
              </div>
              <div className={styles["filterRow"]}>
                {["All", "People", "Projects", "Sources"].map((item) => (
                  <Filter
                    key={item}
                    data-pill-control
                    active={filter === item}
                    onClick={() => setFilter(item)}
                  >
                    {item}
                  </Filter>
                ))}
              </div>
              <div className={styles["chipRow"]}>
                <Chip data-pill-control interactive selected>
                  Buffalo
                </Chip>
                <Chip data-pill-control interactive>
                  AI
                </Chip>
                <Chip
                  data-pill-control
                  interactive
                  dismissible
                  onDismiss={() => undefined}
                >
                  Beginner-safe
                </Chip>
              </div>
            </div>
            <div className={styles["controlPlate"]}>
              <div className={styles["plateLabel"]}>
                <span>Command composer</span>
                <small>Attachment · capability · send</small>
              </div>
              <Composer compact id="library-command-prompt" />
            </div>
          </div>
        </section>

        <section id="workspace" className={styles["workspaceSection"]}>
          <SectionHeading
            number="04"
            eyebrow="Workspace"
            title="Not a dashboard. The work owns the screen."
            body="The interface begins with one useful action, then reveals navigation and context as the work develops. Switch states to inspect the same surface before, during, and after useful work."
          />
          <WorkspaceSpecimen />
        </section>

        <section id="states" className={styles["section"]}>
          <SectionHeading
            number="05"
            eyebrow="States"
            title="Every state says what happened."
            body="Color supports the message; it never replaces it. Loading is tied to real work, success reports the result, and interruption explains recovery."
          />
          <div className={styles["statesGrid"]}>
            <article className={styles["stateCard"]}>
              <span className={styles["stateIcon"]}>
                <LoaderCircle aria-hidden />
              </span>
              <div>
                <small>Working</small>
                <h3>Checking four local sources</h3>
                <p>
                  You can leave this screen. The result will stay with the
                  Project.
                </p>
              </div>
              <button type="button" data-pill-control>
                Stop
              </button>
            </article>
            <article className={styles["stateCard"]} data-tone="success">
              <span className={styles["stateIcon"]}>
                <Check aria-hidden />
              </span>
              <div>
                <small>Complete</small>
                <h3>The useful contacts are ready</h3>
                <p>
                  Six verified organizations were added with their original
                  sources.
                </p>
              </div>
              <button type="button" data-pill-control>
                Open result
              </button>
            </article>
            <article className={styles["stateCard"]} data-tone="attention">
              <span className={styles["stateIcon"]}>
                <CircleAlert aria-hidden />
              </span>
              <div>
                <small>Needs you</small>
                <h3>One source could not be verified</h3>
                <p>
                  Keep the other five results or review the uncertain listing
                  first.
                </p>
              </div>
              <button type="button" data-pill-control>
                Review source
              </button>
            </article>
          </div>
        </section>

        <section id="inventory" className={styles["inventorySection"]}>
          <SectionHeading
            number="06"
            eyebrow="Inventory"
            title="One source. A visible migration."
            body="Every exported UI primitive remains visible while the system moves to the new foundation. Presence here is inventory, not automatic approval: each component must earn the pill-and-glass behavior before it becomes canonical."
          />
          <div className={styles["inventoryGrid"]}>
            {INVENTORY.map((group) => (
              <article key={group.group}>
                <header>
                  <h3>{group.group}</h3>
                  <span>{group.exports.length}</span>
                </header>
                <div>
                  {group.exports.map((name) => (
                    <code key={name}>{name}</code>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles["libraryFooter"]}>
        <div>
          <span>BP/UI</span>
          <strong>
            Built to make useful work easier to start, understand, and continue.
          </strong>
        </div>
        <a href="#top" data-pill-control>
          Back to top <ArrowUpRight aria-hidden />
        </a>
      </footer>
    </div>
  );
}
