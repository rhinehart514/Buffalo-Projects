"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";

import { ComposedPatternLibrary } from "./ComposedPatternLibrary";
import styles from "./DesignLibrary.module.css";

import {
  Field,
  Frame,
  Inset,
  Inspector,
  Rail,
  Viewport,
} from "@/components/composition/SystemComposition";
import { Switch } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { Display } from "@/components/ui/Display";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { MaterialLayer } from "@/components/ui/MaterialLayer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
} from "@/icons";

type ViewId =
  | "journeys"
  | "patterns"
  | "tokens"
  | "composition"
  | "states"
  | "sources";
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
type NodeId = "find" | "inspect" | "return" | "recover";

const VIEWS = [
  { id: "journeys", label: "Journeys", icon: MousePointer2 },
  { id: "patterns", label: "Patterns", icon: LayoutPanelLeft },
  { id: "tokens", label: "Tokens", icon: Layers3 },
  { id: "composition", label: "Composition", icon: LayoutPanelLeft },
  { id: "states", label: "States", icon: Activity },
  { id: "sources", label: "References", icon: BookOpen },
] as const;

const STATE_DETAILS = {
  default: {
    label: "Default",
    title: "Published results are ready",
    detail:
      "Jobs, Events, and Places retain their source and geographic limits.",
    recovery: "Search, inspect, save, or continue to the official source.",
    icon: Check,
    tone: "neutral",
  },
  loading: {
    label: "Loading",
    title: "Opening the local field",
    detail: "The list structure stays stable while the Map prepares.",
    recovery: "Published results remain readable while geography loads.",
    icon: LoaderCircle,
    tone: "active",
  },
  empty: {
    label: "Empty",
    title: "No published result matches",
    detail:
      "The current phrase and visible layers return no source-backed records.",
    recovery: "Shorten the phrase, clear Saved, or turn on another layer.",
    icon: CircleDashed,
    tone: "neutral",
  },
  error: {
    label: "Error",
    title: "Published results could not be checked",
    detail: "The interface cannot confirm the current source-backed records.",
    recovery: "Try again without substituting stale or invented results.",
    icon: XCircle,
    tone: "danger",
  },
  degraded: {
    label: "Degraded",
    title: "The Map is unavailable",
    detail:
      "Every published result remains available in the synchronized list.",
    recovery: "Inspect the list and continue to the official source.",
    icon: FileWarning,
    tone: "warning",
  },
  disabled: {
    label: "Disabled",
    title: "The official action is unavailable",
    detail:
      "The source did not publish a usable application or registration path.",
    recovery: "Keep the source visible and do not invent a replacement action.",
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

const JOURNEY_NODES = [
  {
    id: "find",
    label: "Find",
    title: "Focus the local field",
    detail:
      "Search Jobs, Events, and Places without losing the visible layer or geographic context.",
    status: "Query · layers · result count",
  },
  {
    id: "inspect",
    label: "Inspect",
    title: "Check what is known",
    detail:
      "Keep source, freshness, location precision, and official ownership beside the selected result.",
    status: "Source · precision · freshness",
  },
  {
    id: "return",
    label: "Return",
    title: "Keep a useful result",
    detail:
      "Save locally without an account, reopen the Saved view, and remove the record when it is no longer useful.",
    status: "Local possession · visible retrieval",
  },
  {
    id: "recover",
    label: "Recover",
    title: "Continue when a layer fails",
    detail:
      "Keep the list usable when the Map cannot load and give empty or error states one clear recovery.",
    status: "Failure · recovery · retained context",
  },
] as const;

const TOKENS = [
  ["Field", "--bp-field", "Dominant winter-lit canvas"],
  ["Winter ice", "--bp-field-secondary", "Map context and quiet support"],
  ["Primary surface", "--bp-surface", "Resting interactive object"],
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
  ["Signal ink", "--bp-signal-ink", "Links and signal text"],
  ["On signal", "--bp-on-signal", "Text carried by clear Buffalo blue"],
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
  ["Inspector", "Context attached to the currently selected object."],
  ["Inset", "A readable local measure inside a larger field."],
] as const;

/** A deliberately secondary index of the runtime barrel's value exports. */
const COMPONENT_INVENTORY = [
  {
    category: "Controls and inputs",
    names: [
      "Alert",
      "Button",
      "Checkbox",
      "Input",
      "Select",
      "Textarea",
      "Switch",
    ],
  },
  {
    category: "Surfaces and layout",
    names: [
      "Card",
      "CardHeader",
      "CardTitle",
      "CardDescription",
      "CardContent",
      "CardFooter",
      "CardMeta",
      "ChoiceCard",
      "StatCard",
      "ProofLedgerCard",
      "Display",
      "MaterialLayer",
      "PageHeader",
      "PageShell",
      "Surface",
      "Bento",
      "BentoTile",
      "RecordCard",
    ],
  },
  {
    category: "Status and filters",
    names: ["Badge", "Chip", "TagChip", "Filter", "StatusGlyph"],
  },
  {
    category: "Dialogs and menus",
    names: [
      "ConfirmDialog",
      "Dialog",
      "DropdownMenu",
      "DropdownMenuContent",
      "DropdownMenuItem",
      "DropdownMenuTrigger",
    ],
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
    JOURNEY_NODES.find((item) => item.id === selectedNode) ?? JOURNEY_NODES[0];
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

function JourneySpecimen({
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
          <h2>Find, inspect, act, and return.</h2>
          <p>
            The public system is coherent when source, precision, action, and
            recovery stay visible through the whole path.
          </p>
        </div>
        <span className={styles["fixtureLabel"]}>Live behavior contract</span>
      </header>
      <ol
        className={styles["projectPath"]}
        aria-label="Public product journeys"
      >
        <div className={styles["pathLine"]} aria-hidden="true">
          <span data-node={selectedNode} />
        </div>
        {JOURNEY_NODES.map((node, index) => (
          <li key={node.id}>
            <Button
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
            </Button>
          </li>
        ))}
      </ol>
      <div
        className={styles["stateReadout"]}
        data-tone={state.tone}
        aria-live="polite"
      >
        <StateIcon aria-hidden="true" />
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

function ComponentInventoryReference() {
  return (
    <details className={styles["inventoryDisclosure"]} data-component-inventory>
      <summary>
        <span>
          <strong>Runtime component exports</strong>
          <small>
            Maintainer reference only. An export is not proof of a complete
            designed pattern.
          </small>
        </span>
      </summary>
      <div className={styles["primitiveLedger"]}>
        {COMPONENT_INVENTORY.flatMap(({ category, names }) =>
          names.map((name) => (
            <div key={name} data-component-name={name}>
              <strong>{name}</strong>
              <p>{category}</p>
            </div>
          )),
        )}
      </div>
    </details>
  );
}

function PrimitiveStateReference() {
  return (
    <section
      className={styles["primitiveStateReference"]}
      aria-labelledby="primitive-state-heading"
      data-primitive-state-reference
    >
      <div className={styles["catalogHeader"]}>
        <div>
          <p>Rendered contracts</p>
          <h2 id="primitive-state-heading">
            Shared primitives keep meaning without decoration.
          </h2>
        </div>
        <code>default · permission · error</code>
      </div>
      <div className={styles["primitiveStateGrid"]}>
        <MaterialLayer tone="quiet" className={styles["primitiveStateSample"]}>
          <Display as="h3" size="md">
            Make the useful thing clear.
          </Display>
          <p>
            Display type carries one authored argument. The supporting text
            remains ordinary interface prose.
          </p>
        </MaterialLayer>
        <MaterialLayer tone="strong" className={styles["primitiveStateSample"]}>
          <EmptyState
            headingAs="h3"
            title="No saved results yet"
            description="Save a Job or Event from the Map and it will remain available on this device."
            action={<Button size="sm">Open the Map</Button>}
          />
        </MaterialLayer>
        <MaterialLayer tone="quiet" className={styles["primitiveStateSample"]}>
          <EmptyState
            headingAs="h3"
            variant="permission"
            title="Only the owner can publish this"
            description="You can keep editing private work. Ask the Project owner to publish it."
          />
        </MaterialLayer>
        <MaterialLayer tone="quiet" className={styles["primitiveStateSample"]}>
          <EmptyState
            headingAs="h3"
            variant="error"
            title="The current source could not be checked"
            description="The existing result remains visible while you try the source again."
            action={
              <Button size="sm" variant="secondary">
                Try again
              </Button>
            }
          />
        </MaterialLayer>
      </div>
    </section>
  );
}

function EditorialFoundationSpecimen() {
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  return (
    <section
      className={styles["editorialSpecimen"]}
      data-editorial-specimen
      data-topology="editorial"
      aria-labelledby="editorial-specimen-heading"
    >
      <div className={styles["editorialLayout"]} data-editorial-layout>
        <Inset
          className={styles["editorialStatement"]}
          data-editorial-statement
        >
          <p>Editorial rhythm</p>
          <Display as="h3" size="xl" id="editorial-specimen-heading">
            More capability. Less interface.
          </Display>
          <span>
            The useful result leads. Evidence and controls arrive where they
            become relevant.
          </span>
        </Inset>

        <div className={styles["editorialObject"]} data-editorial-object>
          <div className={styles["editorialObjectCopy"]}>
            <p>Useful object</p>
            <h4>A clear next move, with its source attached.</h4>
            <span>Source-backed · observed now · public</span>
          </div>
          <div className={styles["editorialActions"]}>
            <Button size="sm">Continue</Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-expanded={evidenceOpen}
              aria-controls="editorial-evidence"
              onClick={() => setEvidenceOpen((open) => !open)}
            >
              {evidenceOpen ? "Hide evidence" : "Why this result"}
            </Button>
          </div>
          {evidenceOpen ? (
            <aside
              id="editorial-evidence"
              className={styles["editorialEvidence"]}
              data-editorial-evidence
            >
              <strong>Evidence remains attached.</strong>
              <p>
                Source, freshness, uncertainty, and outside authority stay
                beside the claim they qualify.
              </p>
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function FoundationLibrary() {
  const [view, setView] = useState<ViewId>("journeys");
  const [density, setDensity] = useState<Density>("compact");
  const [previewSize, setPreviewSize] = useState<PreviewSize>("desktop");
  const [material, setMaterial] = useState<Material>("public");
  const [demoState, setDemoState] = useState<DemoState>("default");
  const [selectedNode, setSelectedNode] = useState<NodeId>("find");
  const [query, setQuery] = useState("");
  const [glassEnabled, setGlassEnabled] = useState(true);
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
          <div className={styles["railGrammar"]}>
            <strong>Shared behavior</strong>
            <span>Source</span>
            <span>Precision</span>
            <span>Action</span>
            <span>Recovery</span>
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
                <h1 id="workbench-title">
                  Run the journeys that define the system.
                </h1>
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
                    <Button
                      variant="outline"
                      size="icon"
                      className={styles["inspectTrigger"]}
                      aria-label="Inspect selected object"
                    >
                      <PanelRightOpen aria-hidden="true" />
                    </Button>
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
              <TabsContent value="journeys" className={styles["tabContent"]}>
                <JourneySpecimen
                  demoState={demoState}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                />
                <ComponentInventoryReference />
              </TabsContent>
              <TabsContent value="patterns" className={styles["tabContent"]}>
                <ComposedPatternLibrary className={styles["specimen"]} />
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
                  <code>6 stable primitives</code>
                </div>
                <EditorialFoundationSpecimen />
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
                        <Button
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
                        </Button>
                      );
                    })}
                  </div>
                  <JourneySpecimen
                    demoState={demoState}
                    selectedNode={selectedNode}
                    onSelectNode={setSelectedNode}
                  />
                </div>
                <PrimitiveStateReference />
              </TabsContent>
              <TabsContent value="sources" className={styles["tabContent"]}>
                <div className={styles["catalogHeader"]}>
                  <div>
                    <p>Reference grammar</p>
                    <h2>Shipped behavior, selectively translated.</h2>
                  </div>
                  <div className={styles["referenceSearch"]}>
                    <Search aria-hidden="true" />
                    <Input
                      containerClassName={styles["referenceSearchInput"]}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Filter references"
                      aria-label="Filter references"
                    />
                  </div>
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
                  <Button
                    key={id}
                    variant="ghost"
                    size="sm"
                    className={styles["stateChoice"]}
                    data-selected={demoState === id}
                    aria-pressed={demoState === id}
                    onClick={() => setDemoState(id)}
                  >
                    {STATE_DETAILS[id].label}
                  </Button>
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
