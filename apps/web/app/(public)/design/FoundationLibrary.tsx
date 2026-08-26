"use client";

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleDashed,
  FileWarning,
  Info,
  Layers3,
  LayoutPanelLeft,
  LoaderCircle,
  LockKeyhole,
  Monitor,
  Moon,
  MousePointer2,
  PanelRightOpen,
  Search,
  Smartphone,
  Sun,
  Tablet,
  XCircle,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useMemo, useState } from "react";

import styles from "./DesignLibrary.module.css";

import {
  Field,
  Frame,
  Inspector,
  Rail,
  Signal,
  Viewport,
} from "@/components/composition/SystemComposition";
import { Button } from "@/components/ui/Button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { RegistryButton } from "@/components/ui/registry-button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/Switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ViewId = "specimen" | "tokens" | "composition" | "states" | "sources";
type DemoState =
  | "default"
  | "loading"
  | "empty"
  | "error"
  | "degraded"
  | "disabled"
  | "limited";
type Density = "compact" | "comfortable";
type PreviewSize = "desktop" | "tablet" | "mobile";
type Material = "public" | "workspace";
type NodeId = "field" | "proof" | "continuity";

const VIEWS = [
  { id: "specimen", label: "Specimen", icon: MousePointer2 },
  { id: "tokens", label: "Tokens", icon: Layers3 },
  { id: "composition", label: "Composition", icon: LayoutPanelLeft },
  { id: "states", label: "States", icon: Activity },
  { id: "sources", label: "References", icon: BookOpen },
] as const;

const STATE_DETAILS = {
  default: {
    label: "Default",
    title: "System ready for inspection",
    detail:
      "The specimen uses current repository product truth and labeled demonstration structure.",
    recovery:
      "Select a project fact or change the viewport to inspect its rules.",
    icon: Check,
    tone: "neutral",
  },
  loading: {
    label: "Loading",
    title: "Checking the current public facts",
    detail:
      "The structure remains stable while source-backed details are being resolved.",
    recovery: "No action is required. Existing context remains readable.",
    icon: LoaderCircle,
    tone: "active",
  },
  empty: {
    label: "Empty",
    title: "No Open Cohort session is scheduled",
    detail:
      "The first room is planned for late September, but the exact evening is not confirmed and no cohort is active. Empty is the honest current state.",
    recovery:
      "The public invitation may collect interest without implying a confirmed seat.",
    icon: CircleDashed,
    tone: "neutral",
  },
  error: {
    label: "Error",
    title: "Current details could not be checked",
    detail: "The interface cannot confirm whether repository facts changed.",
    recovery:
      "Try the check again; do not substitute invented activity or stale claims.",
    icon: XCircle,
    tone: "danger",
  },
  degraded: {
    label: "Degraded",
    title: "Showing last verified product truth",
    detail:
      "Live verification is unavailable, but the source and its checked state stay visible.",
    recovery:
      "Treat the details as provisional until the repository source responds.",
    icon: FileWarning,
    tone: "warning",
  },
  disabled: {
    label: "Disabled",
    title: "This action is unavailable in the specimen",
    detail:
      "The workbench demonstrates behavior but does not submit public registrations.",
    recovery:
      "Use the live Open Cohort surface for an actual interest registration.",
    icon: AlertTriangle,
    tone: "neutral",
  },
  limited: {
    label: "Permission limited",
    title: "Private project context stays private",
    detail:
      "Public inspection excludes builder identity, private project data, tokens, and raw work events.",
    recovery:
      "Sign in through an authorized owner route to inspect private context.",
    icon: LockKeyhole,
    tone: "warning",
  },
} as const;

const PROJECT_NODES = [
  {
    id: "field",
    label: "What is visible now",
    title: "Useful local signals",
    detail:
      "Jobs routes people to source-owned openings. Events is attributed context. Open Cohort is planned, free, in person, and has no announced dates.",
    status: "Current facts · mixed readiness",
  },
  {
    id: "proof",
    label: "The next proof",
    title: "One useful room",
    detail:
      "People attend, beginners participate, unfinished work moves forward, promised follow-through happens, and someone chooses to continue.",
    status: "Evidence target · not yet achieved",
  },
  {
    id: "continuity",
    label: "Long-term direction",
    title: "Projects keep moving",
    detail:
      "Software understands unfinished work, prepares support, coordinates people and tools, preserves continuity, completes safe follow-through, and shows whether a Project advanced.",
    status: "Direction · not a current product claim",
  },
] as const;

const TOKENS = [
  ["Field", "--bp-field", "Dominant winter-lit canvas"],
  ["Raised surface", "--bp-surface-raised", "Bounded foreground object"],
  [
    "Translucent surface",
    "--bp-surface-translucent",
    "Temporary contextual layer",
  ],
  [
    "Floating surface",
    "--bp-surface-translucent-strong",
    "Map controls, search, and temporary trays",
  ],
  ["Primary text", "--bp-text", "Consequential content"],
  ["Muted text", "--bp-text-muted", "Supporting content"],
  ["Structural border", "--bp-border", "Alignment and region boundary"],
  ["Active signal", "--bp-signal-active", "Live, moving, focused"],
  ["Selected signal", "--bp-signal-selected", "Current object or state"],
  ["Soft active fill", "--bp-signal-faint", "Quiet selected pill or row"],
  ["Focus", "--bp-focus", "Keyboard focus ring"],
  ["Warning", "--bp-warning", "Needs attention"],
  ["Destructive", "--bp-destructive", "Failure or consequence"],
] as const;

const PRIMITIVES = [
  ["Field", "The full operating canvas and primary alignment context."],
  ["Rail", "Persistent navigation, sequence, or status along an edge."],
  ["Frame", "The main bounded region where the object or result lives."],
  ["Viewport", "A responsive working window with container behavior."],
  ["Signal", "Selection, connection, progress, or live activity."],
  ["Inspector", "Context attached to the currently selected object."],
  ["Inset", "A readable local measure inside a larger field."],
] as const;

/**
 * The barrel is the public boundary for shared UI. This inventory is the
 * rendered documentation boundary for those exports: every row names the
 * actual export and identifies the family in which its behavior is used.
 *
 * Keep this list explicit. A newly exported primitive should make the
 * showcase gate fail until its documentation has a deliberate home here (or
 * a live specimen is added to the workbench).
 */
const COMPONENT_INVENTORY = [
  {
    category: "Controls and inputs",
    names: [
      "AnchoredPopover",
      "Alert",
      "Button",
      "Checkbox",
      "Input",
      "Select",
      "Textarea",
      "DropField",
      "Switch",
      "Kbd",
    ],
  },
  {
    category: "Surfaces and layout",
    names: [
      "Card",
      "CardButton",
      "CardLink",
      "CardHeader",
      "CardTitle",
      "CardDescription",
      "CardContent",
      "CardFooter",
      "CardMeta",
      "ChoiceCard",
      "CardChip",
      "ProofCard",
      "StatCard",
      "ProofLedgerCard",
      "Section",
      "Display",
      "MaterialLayer",
      "MobileActionDock",
      "SourceStatusDock",
      "MetricTile",
      "PageHeader",
      "PageShell",
      "Surface",
      "Bento",
      "BentoTile",
      "RecordHero",
      "RecordCard",
      "AddNextSlot",
      "Rail",
      "RailItem",
      "RailSection",
    ],
  },
  {
    category: "Status, filters, and rows",
    names: [
      "Badge",
      "Chip",
      "SkillChip",
      "TagChip",
      "AvatarChip",
      "Icon",
      "Filter",
      "FilterGroup",
      "Row",
      "OpportunityRow",
      "ActivityRow",
      "ActionItemRow",
      "MilestoneRow",
      "ProjectRow",
      "EvidenceRow",
      "SourceHealthRow",
      "SignalNextAction",
      "RowGroup",
      "StatusDot",
      "StatusGlyph",
      "StatBadge",
      "StatusTag",
      "VelocityGraph",
    ],
  },
  {
    category: "Drawers, dialogs, and menus",
    names: [
      "Drawer",
      "ConfirmDialog",
      "DropdownMenu",
      "CommandMenu",
      "CommandRoot",
    ],
  },
  {
    category: "Structured data and trust",
    names: [
      "JsonTwin",
      "DefaultSendKitActions",
      "ReadinessGate",
      "SendKit",
      "TrustGapCard",
    ],
  },
  {
    category: "Public proof surfaces",
    names: [
      "FeaturedProjectProof",
      "PublicProjectHero",
      "PublicProofTimeline",
      "VouchBlock",
    ],
  },
  {
    category: "Routing and owner state",
    names: ["MatchCard", "ProvenanceSummary", "OwnerVouchPanel"],
  },
  {
    category: "Loading and notifications",
    names: ["EmptyState", "Skeleton", "Toaster"],
  },
] as const;

const REFERENCES = [
  [
    "Glide",
    "Live preview between library and inspector",
    "https://mobbin.com/screens/438c338c-e7b8-484f-a8bc-e244e46e1770",
  ],
  [
    "Claude",
    "Compact design-system disclosure",
    "https://mobbin.com/screens/f4221e3c-92ce-4e02-bf02-033ffe51aba4",
  ],
  [
    "Ditto",
    "Selection attached to component metadata",
    "https://mobbin.com/screens/7bbbfb41-9d4a-4ca3-8ee6-17b799ffb7bc",
  ],
  [
    "Relume",
    "Quiet library rail and neutral field",
    "https://mobbin.com/screens/377c10e0-3c14-41b3-99ed-71b1e3d57671",
  ],
  [
    "Obvious",
    "Work items related through time",
    "https://mobbin.com/screens/cbd48fc3-9b4f-4a91-9030-0e06a391e281",
  ],
  [
    "Airtable",
    "Collection retained behind contextual detail",
    "https://mobbin.com/screens/f65719b7-eafe-4246-be7e-e3afd0b8da07",
  ],
  [
    "komoot",
    "Dominant route object with edge controls",
    "https://mobbin.com/screens/0bea83ef-0d4b-416a-acae-a73f781b1bbf",
  ],
  [
    "Felt",
    "Processing layer with visible context beneath",
    "https://mobbin.com/screens/e8baf25c-eacf-4a3a-810b-52b1b0ff8510",
  ],
  [
    "Hex",
    "Dense configuration subordinate to output",
    "https://mobbin.com/screens/5e27c6bd-6e41-443a-91e3-095be9dc512c",
  ],
  [
    "Craft",
    "Mobile context becomes a focused sheet",
    "https://mobbin.com/flows/563d20b4-2dd6-4114-8b4c-9eb10709b792",
  ],
  [
    "Gemini",
    "Mobile contents without persistent sidebar",
    "https://mobbin.com/flows/05cc5680-8b6e-4373-b0e6-7e4979509e42",
  ],
  [
    "ChatGPT",
    "Long result keeps evidence available",
    "https://mobbin.com/flows/97b10dff-0fdb-4b5d-b59b-e6cdbb4e4357",
  ],
] as const;

function ToolTipButton({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className={styles["tooltip"]}>{label}</TooltipContent>
    </Tooltip>
  );
}

function ContextInspector({
  selectedNode,
  demoState,
  density,
  material,
}: {
  selectedNode: NodeId;
  demoState: DemoState;
  density: Density;
  material: Material;
}) {
  const node =
    PROJECT_NODES.find((item) => item.id === selectedNode) ?? PROJECT_NODES[0];
  const state = STATE_DETAILS[demoState];
  return (
    <div className={styles["inspectorContent"]}>
      <div className={styles["inspectorHeader"]}>
        <p>Selected object</p>
        <h2>{node.title}</h2>
        <span>{node.status}</span>
      </div>
      <dl className={styles["inspectorFacts"]}>
        <div>
          <dt>Purpose</dt>
          <dd>{node.detail}</dd>
        </div>
        <div>
          <dt>State</dt>
          <dd>
            {state.label}: {state.title}
          </dd>
        </div>
        <div>
          <dt>Material</dt>
          <dd>
            {material === "public"
              ? "Public winter field"
              : "Inherited workspace register"}
          </dd>
        </div>
        <div>
          <dt>Density</dt>
          <dd>
            {density === "compact"
              ? "Compact for scanning"
              : "Comfortable for reading"}
          </dd>
        </div>
      </dl>
      <div className={styles["inspectorRule"]}>
        <Info aria-hidden="true" />
        <p>
          Blue marks this selection because it is active. Written status keeps
          the meaning available without color.
        </p>
      </div>
      <div className={styles["inspectorSource"]}>
        <span>Source</span>
        <code>STATE.md · Company truth</code>
      </div>
    </div>
  );
}

function ProjectSpecimen({
  demoState,
  selectedNode,
  onSelectNode,
}: {
  demoState: DemoState;
  selectedNode: NodeId;
  onSelectNode: (node: NodeId) => void;
}) {
  const state = STATE_DETAILS[demoState];
  const StateIcon = state.icon;
  return (
    <div className={styles["specimen"]} data-demo-state={demoState}>
      <header className={styles["specimenHeader"]}>
        <div>
          <p>Product direction · current facts separated from future claims</p>
          <h2>Local capacity, visibly connected.</h2>
        </div>
        <span className={styles["fixtureLabel"]}>
          Direction study · not a public claim
        </span>
      </header>
      <ol
        className={styles["projectPath"]}
        aria-label="Open Cohort progress model"
      >
        <div className={styles["pathLine"]} aria-hidden="true">
          <span data-node={selectedNode} />
        </div>
        {PROJECT_NODES.map((node, index) => (
          <li key={node.id}>
            <RegistryButton
              type="button"
              variant="ghost"
              className={styles["projectNode"]}
              data-selected={selectedNode === node.id}
              onClick={() => onSelectNode(node.id)}
              aria-pressed={selectedNode === node.id}
            >
              <span className={styles["nodeIndex"]}>{index + 1}</span>
              <span className={styles["nodeCopy"]}>
                <span>{node.label}</span>
                <strong>{node.title}</strong>
                <small>{node.detail}</small>
                <em>{node.status}</em>
              </span>
              <ChevronRight aria-hidden="true" />
            </RegistryButton>
          </li>
        ))}
      </ol>
      <div
        className={styles["stateReadout"]}
        data-tone={state.tone}
        aria-live="polite"
      >
        <StateIcon
          className={demoState === "loading" ? styles["spin"] : undefined}
          aria-hidden="true"
        />
        <div>
          <span>{state.label}</span>
          <strong>{state.title}</strong>
          <p>{state.detail}</p>
          <small>{state.recovery}</small>
        </div>
        {demoState === "error" ? (
          <Button type="button" variant="outline" size="sm">
            Try the check again
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function FoundationLibrary() {
  const [view, setView] = useState<ViewId>("specimen");
  const [density, setDensity] = useState<Density>("compact");
  const [previewSize, setPreviewSize] = useState<PreviewSize>("desktop");
  const [material, setMaterial] = useState<Material>("public");
  const [demoState, setDemoState] = useState<DemoState>("default");
  const [selectedNode, setSelectedNode] = useState<NodeId>("field");
  const [query, setQuery] = useState("");
  const [glassEnabled, setGlassEnabled] = useState(true);
  const currentViewIndex = VIEWS.findIndex((item) => item.id === view);
  const filteredReferences = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? REFERENCES.filter(([product, principle]) =>
          `${product} ${principle}`.toLowerCase().includes(normalized),
        )
      : REFERENCES;
  }, [query]);
  const handleViewChange = (value: string) => {
    if (VIEWS.some((item) => item.id === value)) {
      setView(value as ViewId);
    }
  };

  return (
    <TooltipProvider delayDuration={250}>
      <a className={styles["skipLink"]} href="#design-workbench">
        Skip to system workbench
      </a>
      <Field
        className={`bp-system ${styles["library"]}`}
        data-ui-foundation="buffalo-workbench"
        data-density={density}
        data-material={material}
        data-glass={glassEnabled ? "on" : "off"}
      >
        <Rail
          className={styles["systemRail"]}
          aria-label="Design system sections"
        >
          <div className={styles["identity"]}>
            <span aria-hidden="true">BP</span>
            <div>
              <strong>Buffalo Projects</strong>
              <small>System workbench</small>
            </div>
          </div>
          <Signal
            className={styles["railSignal"]}
            style={{ "--signal-index": currentViewIndex } as CSSProperties}
            aria-hidden="true"
          >
            <span />
          </Signal>
          <div className={styles["railItems"]}>
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <RegistryButton
                key={id}
                type="button"
                variant="ghost"
                className={styles["railItem"]}
                data-selected={view === id}
                aria-pressed={view === id}
                onClick={() => setView(id)}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </RegistryButton>
            ))}
          </div>
          <div className={styles["railStatus"]}>
            <span>
              <i /> Foundation active
            </span>
            <small>Accessible controls · Buffalo composition</small>
          </div>
        </Rail>

        <Frame
          className={styles["workFrame"]}
          id="design-workbench"
          aria-labelledby="workbench-title"
        >
          <Tabs
            value={view}
            onValueChange={handleViewChange}
            className={styles["workbenchTabs"]}
          >
            <header className={styles["instrumentBar"]}>
              <div className={styles["routeTitle"]}>
                <p>UI foundation</p>
                <h1 id="workbench-title">Inspect the system while it works.</h1>
              </div>
              <TabsList
                className={styles["viewTabs"]}
                aria-label="Workbench view"
              >
                {VIEWS.map(({ id, label }) => (
                  <TabsTrigger
                    key={id}
                    value={id}
                    className={styles["viewTab"]}
                  >
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
              <div className={styles["instrumentControls"]}>
                <ToggleGroup
                  type="single"
                  value={density}
                  onValueChange={(value) =>
                    value && setDensity(value as Density)
                  }
                  className={styles["segmented"]}
                  aria-label="Specimen density"
                >
                  <ToggleGroupItem
                    value="compact"
                    className={styles["segmentItem"]}
                  >
                    Compact
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="comfortable"
                    className={styles["segmentItem"]}
                  >
                    Comfortable
                  </ToggleGroupItem>
                </ToggleGroup>
                <ToggleGroup
                  type="single"
                  value={previewSize}
                  onValueChange={(value) =>
                    value && setPreviewSize(value as PreviewSize)
                  }
                  className={styles["iconSegments"]}
                  aria-label="Specimen viewport"
                >
                  {(
                    [
                      ["desktop", Monitor, "Desktop preview"],
                      ["tablet", Tablet, "Tablet preview"],
                      ["mobile", Smartphone, "Mobile preview"],
                    ] as const
                  ).map(([value, Icon, label]) => (
                    <ToolTipButton key={value} label={label}>
                      <ToggleGroupItem
                        value={value}
                        className={styles["iconSegment"]}
                        aria-label={label}
                      >
                        <Icon aria-hidden="true" />
                      </ToggleGroupItem>
                    </ToolTipButton>
                  ))}
                </ToggleGroup>
                <ToggleGroup
                  type="single"
                  value={material}
                  onValueChange={(value) =>
                    value && setMaterial(value as Material)
                  }
                  className={styles["iconSegments"]}
                  aria-label="Specimen material"
                >
                  <ToolTipButton label="Public winter field">
                    <ToggleGroupItem
                      value="public"
                      className={styles["iconSegment"]}
                      aria-label="Public winter field"
                    >
                      <Sun aria-hidden="true" />
                    </ToggleGroupItem>
                  </ToolTipButton>
                  <ToolTipButton label="Workspace register">
                    <ToggleGroupItem
                      value="workspace"
                      className={styles["iconSegment"]}
                      aria-label="Workspace register"
                    >
                      <Moon aria-hidden="true" />
                    </ToggleGroupItem>
                  </ToolTipButton>
                </ToggleGroup>
                <Sheet>
                  <SheetTrigger asChild>
                    <RegistryButton
                      variant="outline"
                      size="icon"
                      className={styles["inspectTrigger"]}
                      aria-label="Inspect selected object"
                    >
                      <PanelRightOpen aria-hidden="true" />
                    </RegistryButton>
                  </SheetTrigger>
                  <SheetContent
                    side="right"
                    className={styles["mobileInspector"]}
                  >
                    <SheetHeader className={styles["sheetHeader"]}>
                      <SheetTitle>Object inspector</SheetTitle>
                      <SheetDescription>
                        Context remains attached to the selected project fact.
                      </SheetDescription>
                    </SheetHeader>
                    <ContextInspector
                      selectedNode={selectedNode}
                      demoState={demoState}
                      density={density}
                      material={material}
                    />
                  </SheetContent>
                </Sheet>
              </div>
            </header>

            <Viewport
              className={styles["viewport"]}
              data-preview-size={previewSize}
            >
              <TabsContent value="specimen" className={styles["tabContent"]}>
                <ProjectSpecimen
                  demoState={demoState}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                />
                <section
                  aria-labelledby="component-inventory-title"
                  data-component-inventory
                >
                  <div className={styles["catalogHeader"]}>
                    <div>
                      <p>Shared UI exports</p>
                      <h2 id="component-inventory-title">
                        Every exported primitive has a documented home.
                      </h2>
                    </div>
                    <code>
                      {COMPONENT_INVENTORY.reduce(
                        (count, group) => count + group.names.length,
                        0,
                      )}{" "}
                      exports
                    </code>
                  </div>
                  <div className={styles["primitiveLedger"]}>
                    {COMPONENT_INVENTORY.flatMap(({ category, names }) =>
                      names.map((name) => (
                        <div key={name} data-component-name={name}>
                          <strong>{name}</strong>
                          <p>{category} · shared UI export</p>
                        </div>
                      )),
                    )}
                  </div>
                </section>
              </TabsContent>
              <TabsContent value="tokens" className={styles["tabContent"]}>
                <div className={styles["catalogHeader"]}>
                  <div>
                    <p>Semantic roles</p>
                    <h2>Color describes meaning, not paint.</h2>
                  </div>
                  <code>{TOKENS.length} active roles</code>
                </div>
                <div className={styles["tokenLedger"]}>
                  {TOKENS.map(([name, token, purpose]) => (
                    <div className={styles["tokenRow"]} key={token}>
                      <span
                        className={styles["tokenSwatch"]}
                        style={{ background: `var(${token})` }}
                      />
                      <strong>{name}</strong>
                      <code>{token}</code>
                      <small>{purpose}</small>
                    </div>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="composition" className={styles["tabContent"]}>
                <div className={styles["catalogHeader"]}>
                  <div>
                    <p>Buffalo composition</p>
                    <h2>Structure belongs to the product.</h2>
                  </div>
                  <code>7 stable primitives</code>
                </div>
                <div className={styles["compositionProof"]}>
                  <div
                    className={styles["miniField"]}
                    aria-label="Composition topology diagram"
                  >
                    <span>Rail</span>
                    <strong>Viewport</strong>
                    <span>Inspector</span>
                    <i aria-hidden="true" />
                  </div>
                  <div className={styles["primitiveLedger"]}>
                    {PRIMITIVES.map(([name, purpose]) => (
                      <div key={name}>
                        <strong>{name}</strong>
                        <p>{purpose}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="states" className={styles["tabContent"]}>
                <div className={styles["catalogHeader"]}>
                  <div>
                    <p>Consequential states</p>
                    <h2>Uncertainty and recovery stay visible.</h2>
                  </div>
                  <code>
                    {Object.keys(STATE_DETAILS).length} modeled states
                  </code>
                </div>
                <div className={styles["stateWorkbench"]}>
                  <div
                    className={styles["stateIndex"]}
                    role="toolbar"
                    aria-label="Specimen states"
                  >
                    {(
                      Object.entries(STATE_DETAILS) as Array<
                        [DemoState, (typeof STATE_DETAILS)[DemoState]]
                      >
                    ).map(([id, state]) => {
                      const Icon = state.icon;
                      return (
                        <RegistryButton
                          key={id}
                          variant="ghost"
                          className={styles["stateIndexItem"]}
                          data-selected={demoState === id}
                          aria-pressed={demoState === id}
                          onClick={() => setDemoState(id)}
                        >
                          <Icon aria-hidden="true" />
                          <span>{state.label}</span>
                          <ChevronRight aria-hidden="true" />
                        </RegistryButton>
                      );
                    })}
                  </div>
                  <ProjectSpecimen
                    demoState={demoState}
                    selectedNode={selectedNode}
                    onSelectNode={setSelectedNode}
                  />
                </div>
              </TabsContent>
              <TabsContent value="sources" className={styles["tabContent"]}>
                <div className={styles["catalogHeader"]}>
                  <div>
                    <p>Reference grammar</p>
                    <h2>Shipped behavior, selectively translated.</h2>
                  </div>
                  <InputGroup className={styles["referenceSearch"]}>
                    <InputGroupAddon>
                      <Search aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Filter references"
                      aria-label="Filter references"
                    />
                  </InputGroup>
                </div>
                <div className={styles["referenceLedger"]} aria-live="polite">
                  {filteredReferences.length ? (
                    filteredReferences.map(([product, principle, href]) => (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className={styles["referenceRow"]}
                        key={href}
                      >
                        <strong>{product}</strong>
                        <span>{principle}</span>
                        <small>Mobbin</small>
                        <ArrowUpRight aria-hidden="true" />
                      </a>
                    ))
                  ) : (
                    <div className={styles["noResults"]}>
                      <Search aria-hidden="true" />
                      <strong>No reference matches “{query}”</strong>
                      <span>Clear the filter to inspect the full grammar.</span>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Viewport>

            <footer className={styles["stateDock"]}>
              <div
                className={styles["stateChoices"]}
                aria-label="Specimen state"
              >
                {(Object.keys(STATE_DETAILS) as DemoState[]).map((id) => (
                  <RegistryButton
                    key={id}
                    variant="ghost"
                    size="sm"
                    className={styles["stateChoice"]}
                    data-selected={demoState === id}
                    aria-pressed={demoState === id}
                    onClick={() => setDemoState(id)}
                  >
                    {STATE_DETAILS[id].label}
                  </RegistryButton>
                ))}
              </div>
              <label className={styles["glassToggle"]}>
                <Switch
                  checked={glassEnabled}
                  onChange={setGlassEnabled}
                  label="Allow contextual transparency"
                />
                <span>Context transparency</span>
              </label>
            </footer>
          </Tabs>
        </Frame>

        <Inspector
          className={styles["desktopInspector"]}
          aria-label="Selected object inspector"
        >
          <ContextInspector
            selectedNode={selectedNode}
            demoState={demoState}
            density={density}
            material={material}
          />
        </Inspector>
      </Field>
    </TooltipProvider>
  );
}
